import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Model, Types } from 'mongoose';
import { Coupon } from './coupon.schema';
import { CheckoutSession } from '../checkout-session.schema';
import { PERIOD_NAMES_ES } from './coupon-math';
import { Tenant } from '../../tenants/tenant.schema';
import { User } from '../../users/user.schema';
import { agreedPrice } from '../agreed-price';
import { isPlanId, withIgv } from '../plans.catalog';

/**
 * Programa fundador (HU54): −30 % de por vida en trimestral o anual, 30 cupos.
 * Retirado con los precios de HU153: nace inactivo. Quien ya lo tiene conserva
 * su descuento, que vive en su suscripción.
 */
export const FOUNDER_CODE = 'FUNDADOR';
const FOUNDER: Partial<Coupon> = {
  code: FOUNDER_CODE,
  type: 'percent',
  value: 30,
  plans: [],
  periods: ['quarterly', 'annual'],
  duration: 'forever',
  maxUses: 30,
  active: false,
  label: 'Precio fundador: −30 % de por vida',
};

/** Una reserva sin pago aprobado se libera a las 24 h. */
export const COUPON_HOLD_MS = 24 * 3600_000;
/** Un pago rechazado libera su cupo a la hora. */
export const REJECTED_HOLD_MS = 3600_000;

export const normalizeCode = (c: string) =>
  c.trim().toUpperCase().replace(/\s+/g, '');

export interface CouponInput {
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  currency?: 'PEN' | 'USD';
  plans?: string[];
  periods?: string[];
  appliesTo?: 'plan' | 'setup';
  setups?: string[];
  duration: 'once' | 'months' | 'forever';
  durationMonths?: number;
  maxUses?: number;
  validFrom?: Date;
  validUntil?: Date;
  active?: boolean;
  label?: string;
}

@Injectable()
export class CouponsService implements OnModuleInit {
  private readonly logger = new Logger(CouponsService.name);

  constructor(
    @InjectModel(Coupon.name) private coupons: Model<Coupon>,
    @InjectModel(CheckoutSession.name)
    private sessions: Model<CheckoutSession>,
    @InjectModel(Tenant.name) private tenants: Model<Tenant>,
    @InjectModel(User.name) private users: Model<User>,
  ) {}

  /**
   * Descuentos con fin (una vez, N meses) que ya terminaron: el precio pactado
   * vuelve al de lista (con sus add-ons) y, en mensual, se lleva a Mercado Pago
   * con el cron de montos de HU52.
   */
  @Cron(CronExpression.EVERY_10_MINUTES)
  async expireDiscounts(now = new Date()): Promise<number> {
    const list = await this.tenants
      .find({ 'subscription.discount.endsAt': { $lte: now } })
      .limit(500)
      .lean()
      .exec();
    let n = 0;
    for (const t of list) {
      const sub = t.subscription!;
      if (!sub.period || !sub.currency || !isPlanId(t.plan)) continue;
      const amount = agreedPrice(t, t.plan, sub.period, sub.currency, now);
      const monthly = sub.period === 'monthly' && !!sub.mpPreapprovalId;
      const res = await this.tenants
        .updateOne(
          { _id: t._id, 'subscription.discount.endsAt': { $lte: now } },
          {
            $set: {
              'subscription.amount': amount,
              ...(monthly
                ? {
                    'subscription.preapprovalAmountTarget':
                      sub.currency === 'PEN' ? withIgv(amount) : amount,
                  }
                : {}),
            },
            $unset: { 'subscription.discount': '' },
          },
        )
        .exec();
      n += res.modifiedCount;
    }
    return n;
  }

  /** Crea el cupón fundador si falta y lo retira una sola vez (HU153). */
  async onModuleInit() {
    try {
      await this.coupons
        .updateOne(
          { code: FOUNDER_CODE },
          { $setOnInsert: FOUNDER },
          { upsert: true },
        )
        .exec();
      await this.coupons
        .updateOne(
          { code: FOUNDER_CODE, retiredAt: { $exists: false } },
          { $set: { active: false, retiredAt: new Date() } },
        )
        .exec();
    } catch (err) {
      this.logger.warn(`Cupón fundador: ${String(err)}`);
    }
  }

  /** Motivo por el que el cupón no aplica, o null si aplica. */
  reason(
    c: Coupon | null,
    plan: string,
    period: string,
    currency: string,
    now = new Date(),
    setupId?: string,
  ): string | null {
    if (!c || !c.active) return 'Cupón no válido';
    if (c.validFrom && c.validFrom > now)
      return 'Este cupón aún no está vigente';
    if (c.validUntil && c.validUntil <= now) return 'Este cupón venció';
    if (c.periods?.length && !c.periods.includes(period))
      return `Este cupón es solo para pago ${c.periods.map((p) => PERIOD_NAMES_ES[p] ?? p).join(' o ')}`;
    if (c.plans?.length && !c.plans.includes(plan))
      return 'Este cupón no aplica a este plan';
    if (c.type === 'fixed' && c.currency && c.currency !== currency)
      return `Este cupón es para pagos en ${c.currency === 'USD' ? 'dólares' : 'soles'}`;
    if (c.appliesTo === 'setup') {
      // HU100: descuenta la implementación; sin ella no aplica.
      if (!setupId) return 'Este cupón es para la implementación';
      if (c.setups?.length && !c.setups.includes(setupId))
        return 'Este cupón no aplica a este paquete de implementación';
    }
    if (c.maxUses != null && c.used >= c.maxUses) return 'Cupos agotados';
    return null;
  }

  /** Valida sin reservar (cotización). */
  async check(
    code: string,
    plan: string,
    period: string,
    currency: string,
    setupId?: string,
  ) {
    const c = await this.coupons
      .findOne({ code: normalizeCode(code) })
      .lean()
      .exec();
    const why = this.reason(c, plan, period, currency, new Date(), setupId);
    if (why) throw new BadRequestException(why);
    return c!;
  }

  /**
   * HU132: el cupón de referido es solo para el primer pago de una empresa
   * recomendada; ni la dueña del código ni quien ya contrató pueden usarlo.
   */
  async assertReferralAllowed(code: string, tenantId: string) {
    const c = await this.coupons
      .findOne({ code: normalizeCode(code) })
      .lean()
      .exec();
    if (!c?.referrerTenantId) return;
    if (String(c.referrerTenantId) === tenantId)
      throw new BadRequestException('No puedes usar tu propio código');
    const t = await this.tenants.findById(tenantId).lean().exec();
    if (t?.legacy || t?.subscription?.period)
      throw new BadRequestException(
        'Este código es solo para el primer pago de empresas nuevas',
      );
  }

  /**
   * Checkout sin sesión (HU132 R11): si el correo es del administrador de una
   * empresa, el alta activará el plan ahí (rama `existing`), así que rige la
   * misma regla que desde su cuenta.
   */
  async assertReferralEmailAllowed(code: string, email: string) {
    const u = await this.users
      .findOne({ email: email.trim().toLowerCase() })
      .select('tenantId role emailVerified')
      .lean()
      .exec();
    if (u?.tenantId && u.role === 'TENANT_ADMIN' && u.emailVerified !== false)
      await this.assertReferralAllowed(code, String(u.tenantId));
  }

  /** Reserva un cupo de forma atómica (al crear el checkout). */
  async reserve(
    code: string,
    plan: string,
    period: string,
    currency: string,
    setupId?: string,
  ) {
    const c = await this.check(code, plan, period, currency, setupId);
    const res = await this.coupons
      .findOneAndUpdate(
        {
          _id: c._id,
          active: true,
          $or: [
            { maxUses: { $exists: false } },
            { maxUses: null },
            { $expr: { $lt: ['$used', '$maxUses'] } },
          ],
        },
        { $inc: { used: 1 } },
        { returnDocument: 'after' },
      )
      .lean()
      .exec();
    if (!res) throw new BadRequestException('Cupos agotados');
    return res;
  }

  async release(code: string) {
    await this.coupons
      .updateOne({ code, used: { $gt: 0 } }, { $inc: { used: -1 } })
      .exec();
  }

  /**
   * Libera el cupo de una compra una sola vez: si la sesión existe, se marca
   * `releasedAt` de forma condicional; si no llegó a guardarse, se libera directo.
   */
  async releaseSession(publicId: string, code: string, now = new Date()) {
    const s = await this.sessions
      .findOneAndUpdate(
        {
          publicId,
          'coupon.code': code,
          'coupon.releasedAt': { $exists: false },
        },
        { $set: { 'coupon.releasedAt': now } },
      )
      .lean()
      .exec();
    if (s) return this.release(code);
    if (!(await this.sessions.exists({ publicId }).exec()))
      await this.release(code);
  }

  /**
   * Pago aprobado de una reserva ya liberada: vuelve a contar una sola vez
   * (`reclaimedAt` condicional). Puede pasar el tope: el cliente ya pagó con el
   * descuento y se le respeta.
   */
  async reclaimSession(publicId: string, now = new Date()) {
    const s = await this.sessions
      .findOneAndUpdate(
        {
          publicId,
          'coupon.releasedAt': { $exists: true },
          'coupon.reclaimedAt': { $exists: false },
        },
        { $set: { 'coupon.reclaimedAt': now } },
      )
      .lean()
      .exec();
    if (!s?.coupon) return;
    this.logger.warn(
      `Cupón ${s.coupon.code}: pago aprobado después de liberar el cupo (${publicId})`,
    );
    await this.coupons
      .updateOne({ code: s.coupon.code }, { $inc: { used: 1 } })
      .exec();
  }

  /** Cupos que quedan (landing). */
  async remaining(code = FOUNDER_CODE) {
    const c = await this.coupons.findOne({ code }).lean().exec();
    if (!c || !c.active || (c.validUntil && c.validUntil <= new Date()))
      return { code, remaining: 0, active: false };
    return {
      code,
      remaining: c.maxUses == null ? null : Math.max(0, c.maxUses - c.used),
      active: true,
      label: c.label,
    };
  }

  /** Libera los cupos de checkouts sin pago aprobado en 24 h. */
  @Cron(CronExpression.EVERY_10_MINUTES)
  async releaseExpired(now = new Date()): Promise<number> {
    let n = 0;
    for (let i = 0; i < 200; i++) {
      const s = await this.sessions
        .findOneAndUpdate(
          {
            'coupon.code': { $exists: true },
            'coupon.releasedAt': { $exists: false },
            // Rechazado: se libera a la hora (reintentar no ocupa dos cupos un día).
            $or: [
              {
                status: { $in: ['pending', 'awaiting_payment'] },
                createdAt: { $lt: new Date(now.getTime() - COUPON_HOLD_MS) },
              },
              {
                status: 'rejected',
                updatedAt: { $lt: new Date(now.getTime() - REJECTED_HOLD_MS) },
              },
            ],
          },
          { $set: { 'coupon.releasedAt': now } },
        )
        .lean()
        .exec();
      if (!s?.coupon) break;
      await this.release(s.coupon.code);
      n++;
    }
    return n;
  }

  // ── Superadmin (la pantalla llega con HU57) ──

  list() {
    return this.coupons.find().sort({ createdAt: -1 }).lean().exec();
  }

  private validate(i: Partial<CouponInput>) {
    if (
      i.type === 'percent' &&
      i.value != null &&
      (i.value <= 0 || i.value > 100)
    )
      throw new BadRequestException('El porcentaje va de 1 a 100');
    if (i.type === 'fixed' && i.value != null && i.value <= 0)
      throw new BadRequestException('El monto debe ser mayor a 0');
    if (i.type === 'fixed' && !i.currency)
      throw new BadRequestException(
        'Un cupón de monto fijo necesita su moneda',
      );
    if (i.duration === 'months' && !(i.durationMonths && i.durationMonths > 0))
      throw new BadRequestException('Indica cuántos meses dura el descuento');
  }

  /** HU100: un cupón de implementación se aplica una vez (no hay periodos). */
  private normalize<T extends Partial<CouponInput>>(i: T): T {
    return i.appliesTo === 'setup'
      ? { ...i, duration: 'once', durationMonths: undefined }
      : i;
  }

  async create(input: CouponInput) {
    const i = this.normalize(input);
    this.validate(i);
    const code = normalizeCode(i.code);
    if (!code) throw new BadRequestException('Falta el código');
    try {
      return await this.coupons.create({ ...i, code, used: 0 });
    } catch (err) {
      if ((err as { code?: number }).code === 11000)
        throw new ConflictException('Ya existe un cupón con ese código');
      throw err;
    }
  }

  async update(id: string, i: Partial<CouponInput>) {
    if (!Types.ObjectId.isValid(id))
      throw new NotFoundException('Cupón no encontrado');
    const prev = await this.coupons.findById(id).lean().exec();
    if (!prev) throw new NotFoundException('Cupón no encontrado');
    const merged = this.normalize({ ...prev, ...i });
    this.validate(merged);
    // El código no cambia: ya puede estar en suscripciones y comprobantes.
    const { code: _code, ...rest } = {
      ...i,
      ...(merged.appliesTo === 'setup' ? { duration: 'once' as const } : {}),
    };
    void _code;
    // Un cupón de implementación no tiene meses (HU100): no se deja el anterior.
    const setup = merged.appliesTo === 'setup';
    if (setup) delete rest.durationMonths;
    const update = setup
      ? { $set: rest, $unset: { durationMonths: 1 } }
      : { $set: rest };
    return this.coupons
      .findByIdAndUpdate(id, update, { returnDocument: 'after' })
      .lean()
      .exec();
  }
}
