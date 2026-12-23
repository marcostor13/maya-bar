import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { randomInt } from 'crypto';
import { Model, Types } from 'mongoose';
import { brandForTenant, MAYA_BRAND } from '../../agency/white-label';
import { CheckoutSession } from '../checkout-session.schema';
import { Coupon } from '../coupons/coupon.schema';
import { Tenant } from '../../tenants/tenant.schema';
import { addMonths } from '../plans.catalog';
import { Referral } from './referral.schema';

/** Descuento del recomendado en su primer pago del plan (HU132). */
export const REFERRAL_DISCOUNT_PCT = 15;
/** Meses gratis para quien recomienda, por cada referido que paga. */
export const REFERRAL_REWARD_MONTHS = 1;
/** Motivo de un premio que se empezó a sumar y no se confirmó. */
const NOT_ADDED = 'No se pudo sumar el mes';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export interface ReferralSessionLike {
  publicId: string;
  kind?: string;
  renewal?: boolean;
  plan?: string;
  coupon?: { code: string } | null;
}

/**
 * Programa de referidos (HU132). Cada empresa tiene un cupón propio con
 * `referrerTenantId`; cuando una empresa paga por primera vez con él, quien recomendó
 * gana un mes (o queda pendiente si su cobro es automático).
 */
@Injectable()
export class ReferralsService {
  private readonly logger = new Logger(ReferralsService.name);

  constructor(
    @InjectModel(Coupon.name) private coupons: Model<Coupon>,
    @InjectModel(Referral.name) private referrals: Model<Referral>,
    @InjectModel(Tenant.name) private tenants: Model<Tenant>,
    private config: ConfigService,
    @InjectModel(CheckoutSession.name)
    private sessions: Model<CheckoutSession>,
  ) {}

  private frontendUrl(): string {
    return (
      this.config.get<string>('FRONTEND_URL') || 'https://mayacrm.site'
    ).replace(/\/+$/, '');
  }

  static newCode(): string {
    let s = '';
    for (let i = 0; i < 6; i++) s += ALPHABET[randomInt(ALPHABET.length)];
    return `AMIGO${s}`;
  }

  /** Código de la empresa: lo crea una sola vez (índice único por empresa). */
  async ensureCode(tenantId: string): Promise<string> {
    const tid = new Types.ObjectId(tenantId);
    const found = await this.coupons
      .findOne({ referrerTenantId: tid })
      .lean()
      .exec();
    if (found) return found.code;
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const c = await this.coupons.create({
          code: ReferralsService.newCode(),
          type: 'percent',
          value: REFERRAL_DISCOUNT_PCT,
          appliesTo: 'plan',
          duration: 'once',
          active: true,
          label: `${REFERRAL_DISCOUNT_PCT} % de descuento en tu primer pago, por recomendación de un cliente`,
          referrerTenantId: tid,
        });
        return c.code;
      } catch (err) {
        if ((err as { code?: number }).code !== 11000) throw err;
        // Otra petición creó el de esta empresa a la vez, o chocó el código.
        const again = await this.coupons
          .findOne({ referrerTenantId: tid })
          .lean()
          .exec();
        if (again) return again.code;
      }
    }
    throw new Error('No se pudo crear el código de referido');
  }

  /**
   * La demo es pública (cualquiera se llevaría un descuento real) y los
   * clientes de una agencia con marca blanca no ven la marca Maya.
   */
  private async hasProgram(tenantId: string): Promise<boolean> {
    const t = await this.tenants
      .findById(tenantId)
      .select('demo parentTenantId')
      .lean()
      .exec();
    if (!t || t.demo) return false;
    return (
      !t.parentTenantId ||
      (await brandForTenant(this.tenants, tenantId)) === MAYA_BRAND
    );
  }

  async myProgram(tenantId: string) {
    if (!(await this.hasProgram(tenantId))) return { available: false };
    const code = await this.ensureCode(tenantId);
    await this.settleCredited({
      referrerTenantId: new Types.ObjectId(tenantId),
    });
    const list = await this.referrals
      .find({ referrerTenantId: new Types.ObjectId(tenantId) })
      .sort({ createdAt: -1 })
      .populate('referredTenantId', 'name')
      .lean()
      .exec();
    return {
      available: true,
      code,
      link: `${this.frontendUrl()}/checkout?cupon=${code}&utm_source=referido&utm_medium=referral`,
      discountPct: REFERRAL_DISCOUNT_PCT,
      rewardMonths: REFERRAL_REWARD_MONTHS,
      monthsEarned:
        list.filter((r) => r.status === 'credited').length *
        REFERRAL_REWARD_MONTHS,
      referrals: list.map((r) => ({
        company:
          (r.referredTenantId as unknown as { name?: string } | null)?.name ??
          'Empresa',
        plan: r.plan,
        status: r.status,
        createdAt: (r as unknown as { createdAt?: Date }).createdAt,
      })),
    };
  }

  /**
   * Primer cobro del plan en el alta mensual con implementación (HU98): pagar
   * solo la implementación no premia (R3). Se llama en cada cobro mensual: si
   * un aviso falla, el siguiente lo repara; el índice único evita repetir.
   */
  async onPlanCharged(
    tenantId: Types.ObjectId | string,
  ): Promise<'credited' | 'pending' | null> {
    const referredTenantId = new Types.ObjectId(String(tenantId));
    if (await this.referrals.exists({ referredTenantId })) return null;
    const s = await this.sessions
      .findOne({
        tenantId: referredTenantId,
        status: 'fulfilled',
        planStartsAt: { $exists: true },
        'coupon.code': { $exists: true },
      })
      .sort({ createdAt: 1 })
      .lean()
      .exec();
    return s ? this.onFulfilled(s, referredTenantId) : null;
  }

  /**
   * Plan pagado (HU132 R3–R6). Que sea el primer pago lo asegura el checkout
   * (R11); una sola vez por sesión y por empresa recomendada. Devuelve el estado o `null` si no aplica.
   */
  async onFulfilled(
    s: ReferralSessionLike,
    tenantId: Types.ObjectId | string,
  ): Promise<'credited' | 'pending' | null> {
    if (!s.coupon?.code || s.renewal || (s.kind && s.kind !== 'plan'))
      return null;
    const coupon = await this.coupons
      .findOne({ code: s.coupon.code, referrerTenantId: { $exists: true } })
      .lean()
      .exec();
    if (!coupon?.referrerTenantId) return null;
    const referrerId = new Types.ObjectId(String(coupon.referrerTenantId));
    if (String(referrerId) === String(tenantId)) return null;

    const referrer = await this.tenants.findById(referrerId).lean().exec();
    const sub = referrer?.subscription;
    const periodEnd = sub?.currentPeriodEnd;
    const pendingReason =
      sub?.status !== 'active' || !periodEnd
        ? 'Sin suscripción activa'
        : sub.mpPreapprovalId
          ? 'Cobro automático de Mercado Pago'
          : undefined;

    // El registro va primero y como pendiente: si el aviso se repite, el índice
    // único lo frena; si algo falla al sumar el mes, queda para hacerlo a mano.
    try {
      await this.referrals.create({
        referrerTenantId: referrerId,
        referredTenantId: new Types.ObjectId(String(tenantId)),
        sessionPublicId: s.publicId,
        couponCode: coupon.code,
        plan: s.plan,
        status: 'pending',
        pendingReason: pendingReason ?? NOT_ADDED,
      });
    } catch (err) {
      if ((err as { code?: number }).code === 11000) return null;
      throw err;
    }

    let status: 'credited' | 'pending' = 'pending';
    let end = pendingReason ? undefined : periodEnd;
    // Condicional al fin leído: si una renovación u otro premio lo mueve entre
    // medio, se vuelve a leer. La sesión queda anotada en la misma escritura
    // que suma el mes, así una caída posterior no lo deja como no sumado.
    for (let attempt = 0; end && attempt < 5; attempt++) {
      const creditedUntil = addMonths(new Date(end), REFERRAL_REWARD_MONTHS);
      const res = await this.tenants
        .updateOne(
          {
            _id: referrerId,
            'subscription.status': 'active',
            'subscription.currentPeriodEnd': end,
            'subscription.referralCredits': { $ne: s.publicId },
          },
          {
            $set: { 'subscription.currentPeriodEnd': creditedUntil },
            $push: { 'subscription.referralCredits': s.publicId },
          },
        )
        .exec();
      if (res.modifiedCount) {
        status = 'credited';
        await this.referrals
          .updateOne(
            { sessionPublicId: s.publicId },
            { $set: { status, creditedUntil }, $unset: { pendingReason: '' } },
          )
          .exec();
        // Una subida de plan ya cotizada sigue valiendo: se aplica solo si el
        // fin de periodo coincide con el de la empresa (HU52).
        await this.sessions
          .updateMany(
            {
              tenantId: referrerId,
              kind: 'upgrade',
              status: { $ne: 'fulfilled' },
              quotedPeriodEnd: end,
            },
            { $set: { quotedPeriodEnd: creditedUntil } },
          )
          .exec();
        break;
      }
      const fresh = await this.tenants.findById(referrerId).lean().exec();
      end = fresh?.subscription?.currentPeriodEnd;
    }
    this.logger.log(
      `Referido ${s.publicId}: ${status} para ${String(referrerId)}`,
    );
    return status;
  }

  /**
   * Premios cuyo mes ya se sumó pero quedaron como pendientes porque el proceso
   * cayó justo después: se cierran solos, para que nadie los compense otra vez.
   */
  private async settleCredited(
    filter: { _id?: string; referrerTenantId?: Types.ObjectId } = {},
  ): Promise<void> {
    const rows = await this.referrals
      .find({ ...filter, status: 'pending', pendingReason: NOT_ADDED })
      .lean()
      .exec();
    for (const r of rows) {
      const added = await this.tenants.exists({
        _id: r.referrerTenantId,
        'subscription.referralCredits': r.sessionPublicId,
      });
      if (added)
        await this.referrals
          .updateOne(
            { _id: r._id, status: 'pending' },
            { $set: { status: 'credited' }, $unset: { pendingReason: '' } },
          )
          .exec();
    }
  }

  /** Premio pendiente que el SUPERADMIN ya compensó por fuera: se cierra una vez. */
  async markApplied(id: string, userId: string) {
    const found =
      Types.ObjectId.isValid(id) && (await this.referrals.exists({ _id: id }));
    if (!found) throw new NotFoundException('Referido no encontrado');
    await this.settleCredited({ _id: id });
    const res = await this.referrals
      .updateOne(
        { _id: id, status: 'pending' },
        {
          $set: {
            status: 'credited',
            appliedAt: new Date(),
            appliedBy: userId,
          },
          $unset: { pendingReason: '' },
        },
      )
      .exec();
    if (!res.modifiedCount)
      throw new ConflictException('Este premio ya estaba aplicado');
    return { ok: true };
  }

  /** Todos los referidos, para el SUPERADMIN. */
  async listAll() {
    await this.settleCredited();
    const list = await this.referrals
      .find()
      .sort({ createdAt: -1 })
      .limit(500)
      .populate('referrerTenantId', 'name')
      .populate('referredTenantId', 'name')
      .lean()
      .exec();
    const name = (t: unknown) => (t as { name?: string } | null)?.name ?? '—';
    return list.map((r) => ({
      id: String(r._id),
      referrer: name(r.referrerTenantId),
      referred: name(r.referredTenantId),
      couponCode: r.couponCode,
      plan: r.plan,
      status: r.status,
      pendingReason: r.pendingReason,
      creditedUntil: r.creditedUntil,
      createdAt: (r as unknown as { createdAt?: Date }).createdAt,
    }));
  }
}
