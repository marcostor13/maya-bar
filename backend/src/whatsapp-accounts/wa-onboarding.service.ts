import {
  BadRequestException,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { randomBytes, randomInt } from 'crypto';
import { PlanLimitsService } from '../billing/plan-limits.service';
import { PushService } from '../push/push.service';
import { MetaApiError, MetaGraphClient } from '../shared/meta-graph.client';
import { WhatsAppService } from '../whatsapp/whatsapp.service';
import {
  LEGACY_REGISTER_PIN,
  WhatsAppOAuthService,
  isPinMismatch,
} from '../whatsapp/whatsapp-oauth.service';
import {
  WaMetaStatus,
  WaSetupState,
  WhatsAppAccount,
} from './whatsapp-account.schema';
import { WhatsAppAccountsService } from './whatsapp-accounts.service';
import { WA_FINISH_EVENTS, WaSignupEvent } from './wa-signup-event.schema';
import { WaOAuthConnectDto, WaSignupEventDto } from './dto/wa-onboarding.dto';

/** Un alta FINISH sin conectar se ofrece para terminar durante 24 h. */
const PENDING_WINDOW_MS = 24 * 3600 * 1000;

/** Campos de webhook de la WABA que maneja este servicio. */
export const WA_ACCOUNT_FIELDS = [
  'account_update',
  'account_review_update',
  'phone_number_name_update',
  'phone_number_quality_update',
] as const;

export interface WaPendingSignup {
  wabaId: string;
  phoneNumberId?: string;
  coexistence?: boolean;
  at: Date;
  metaConfirmed: boolean;
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const digits = (v?: string) => (v ?? '').replace(/\D/g, '');
const newPin = () => String(randomInt(0, 1_000_000)).padStart(6, '0');
const errText = (err: unknown) =>
  err instanceof MetaApiError ? err.message : String(err);

/**
 * Alta de WhatsApp con el Embedded Signup de Meta y puesta en marcha del
 * número (HU125): registro con PIN propio, webhook, estado en Meta, eventos
 * del popup y avisos de Meta por webhook.
 */
@Injectable()
export class WaOnboardingService {
  private readonly logger = new Logger(WaOnboardingService.name);

  constructor(
    @InjectModel(WhatsAppAccount.name) private model: Model<WhatsAppAccount>,
    @InjectModel(WaSignupEvent.name) private events: Model<WaSignupEvent>,
    private accounts: WhatsAppAccountsService,
    private oauth: WhatsAppOAuthService,
    private wa: WhatsAppService,
    private graph: MetaGraphClient,
    @Optional() private limits?: PlanLimitsService,
    @Optional() private push?: PushService,
  ) {}

  // ── Alta ──────────────────────────────────────────────────────────

  /** Crea o actualiza la cuenta conectada con Embedded Signup y la deja lista. */
  async connect(tenantId: string, input: WaOAuthConnectDto) {
    const short = await this.oauth.exchangeCodeForToken(input.code);
    const long = await this.oauth.exchangeForLongLivedToken(short.accessToken);
    const phoneNumberId =
      input.phoneNumberId ||
      (await this.oauth.findPhoneNumberId(input.wabaId, long.accessToken));
    if (!phoneNumberId)
      throw new BadRequestException(
        'La cuenta de WhatsApp no tiene ningún número',
      );
    const info = await this.oauth.fetchPhoneNumberInfo(
      phoneNumberId,
      long.accessToken,
    );

    const tid = new Types.ObjectId(tenantId);
    const tokenExpiresAt = new Date(Date.now() + long.expiresIn * 1000);
    const existing = await this.model
      .findOne({ tenantId: tid, waPhoneNumberId: phoneNumberId })
      .exec();
    // Solo un número nuevo cuenta contra el plan; reconectar uno existente no (HU42).
    if (!existing) await this.limits?.assertCanAdd(tenantId, 'whatsappNumbers');
    const account = existing
      ? Object.assign(existing, {
          waAccessToken: long.accessToken,
          waBusinessAccountId: input.wabaId,
          phoneNumber: info.displayPhoneNumber ?? existing.phoneNumber,
          tokenExpiresAt,
          active: true,
        })
      : new this.model({
          tenantId: tid,
          label:
            info.verifiedName ||
            info.displayPhoneNumber ||
            'WhatsApp conectado',
          provider: 'cloudapi',
          phoneNumber: info.displayPhoneNumber,
          waPhoneNumberId: phoneNumberId,
          waAccessToken: long.accessToken,
          waBusinessAccountId: input.wabaId,
          waVerifyToken: randomBytes(12).toString('hex'),
          tokenExpiresAt,
          active: true,
          isDefault:
            (await this.model.countDocuments({ tenantId: tid }).exec()) === 0,
        });
    // Reconectar vuelve a comprobar todo.
    account.setup = undefined;
    await account.save();

    const setup = await this.runSetup(account, {
      coexistence: input.coexistence,
      pin: input.pin,
    });
    await this.refreshStatus(account).catch(() => undefined);
    await this.events
      .updateMany(
        { tenantId: tid, wabaId: input.wabaId, connectedAt: null },
        { $set: { connectedAt: new Date() } },
      )
      .exec();
    this.logger.log(
      `[WA-ES] tenant=${tenantId} conectado waba=${input.wabaId} phone=${phoneNumberId} registrado=${setup.registered} webhook=${setup.webhook}`,
    );
    return account;
  }

  /**
   * Registra el número (si falta) y suscribe el webhook, y guarda el
   * resultado en `setup`. Un PIN distinto se reintenta con el heredado; si
   * tampoco sirve, `needsPin` pide el PIN al usuario.
   */
  async runSetup(
    account: WhatsAppAccount,
    opts: { coexistence?: boolean; pin?: string } = {},
  ): Promise<WaSetupState> {
    const prev = account.setup;
    const setup: WaSetupState = {
      registered: true,
      webhook: false,
      checkedAt: new Date(),
    };
    const token = account.waAccessToken;
    const phoneId = account.waPhoneNumberId;

    // En coexistencia el número ya quedó registrado al vincular la app
    // WhatsApp Business: Meta pide no volver a llamar a /register.
    const mustRegister =
      !opts.coexistence && !(prev?.registered && !opts.pin) && !!phoneId;
    if (mustRegister && token && phoneId) {
      const candidates = opts.pin
        ? [opts.pin]
        : [
            ...new Set([
              account.registrationPin || newPin(),
              LEGACY_REGISTER_PIN,
            ]),
          ];
      for (const pin of candidates) {
        const res = await this.oauth.registerPhoneNumber(phoneId, token, pin);
        if (res.success) {
          account.registrationPin = pin;
          setup.registered = true;
          setup.registerError = undefined;
          setup.needsPin = undefined;
          break;
        }
        setup.registered = false;
        setup.needsPin = isPinMismatch(res.code, res.message) || undefined;
        setup.registerError = setup.needsPin
          ? opts.pin
            ? 'El PIN no coincide con el de verificación en dos pasos del número.'
            : 'El número ya tiene un PIN de verificación en dos pasos. Escríbelo para terminar.'
          : res.message || 'Meta no registró el número';
        if (!setup.needsPin) break;
      }
    } else if (!mustRegister && prev && !opts.coexistence) {
      setup.registered = prev.registered;
    }

    const config = this.accounts.toConfig(account);
    config.webhookUrl = this.accounts.webhookUrlFor(account);
    const hook = await this.wa.registerCloudApiWebhook(
      config,
      account.waVerifyToken,
    );
    setup.webhook = hook.success;
    if (!hook.success) setup.webhookError = hook.message;

    account.setup = setup;
    await account.save();
    if (!setup.registered || !setup.webhook)
      this.logger.warn(
        `[WA-ES] cuenta ${String(account._id)} incompleta: registro=${setup.registerError ?? 'ok'} webhook=${setup.webhookError ?? 'ok'}`,
      );
    return setup;
  }

  /** «Reintentar» de la tarjeta: registro (con PIN opcional) y webhook. */
  async retrySetup(id: string, tenantId: string, pin?: string) {
    const account = await this.accounts.findOne(id, tenantId);
    if (!account.waAccessToken)
      throw new BadRequestException(
        'La cuenta no tiene token. Vuelve a conectarla con «Conectar con WhatsApp».',
      );
    await this.runSetup(account, { pin });
    await this.refreshStatus(account).catch(() => undefined);
    return account;
  }

  /** PIN de verificación en dos pasos del número (solo admins, auditado). */
  async revealPin(id: string, tenantId: string) {
    const account = await this.accounts.findOne(id, tenantId);
    return { pin: account.registrationPin ?? null };
  }

  // ── Estado en Meta ────────────────────────────────────────────────

  /** Lee de Meta revisión, nombre, calidad, límite y pago, y lo guarda. */
  async refreshStatus(account: WhatsAppAccount): Promise<WaMetaStatus> {
    const accessToken = account.waAccessToken;
    if (!accessToken) throw new BadRequestException('La cuenta no tiene token');
    const next: WaMetaStatus = {
      ...(account.metaStatus ?? {}),
      updatedAt: new Date(),
      error: undefined,
    };
    const errors: string[] = [];
    if (account.waPhoneNumberId) {
      try {
        const p = await this.graph.get<{
          name_status?: string;
          quality_rating?: string;
          messaging_limit_tier?: string;
        }>(`/${account.waPhoneNumberId}`, {
          accessToken,
          params: {
            fields: 'name_status,quality_rating,messaging_limit_tier',
          },
        });
        next.nameStatus = p.name_status ?? next.nameStatus;
        next.quality = p.quality_rating ?? next.quality;
        next.messagingLimit = p.messaging_limit_tier ?? next.messagingLimit;
      } catch (err) {
        errors.push(errText(err));
      }
    }
    if (account.waBusinessAccountId) {
      try {
        const w = await this.graph.get<{
          account_review_status?: string;
          business_verification_status?: string;
          primary_funding_id?: string;
        }>(`/${account.waBusinessAccountId}`, {
          accessToken,
          params: {
            fields:
              'account_review_status,business_verification_status,primary_funding_id',
          },
        });
        next.accountReview = w.account_review_status ?? next.accountReview;
        next.businessVerification =
          w.business_verification_status ?? next.businessVerification;
        next.paymentMethod = Boolean(w.primary_funding_id);
      } catch (err) {
        errors.push(errText(err));
      }
    }
    if (errors.length) next.error = errors.join(' · ').slice(0, 400);
    account.metaStatus = next;
    await account.save();
    return next;
  }

  async refreshStatusById(id: string, tenantId: string) {
    const account = await this.accounts.findOne(id, tenantId);
    await this.refreshStatus(account);
    return account;
  }

  // ── Eventos del popup ─────────────────────────────────────────────

  async recordEvent(tenantId: string, userId: string, dto: WaSignupEventDto) {
    this.logger.log(
      `[WA-ES] tenant=${tenantId} evento=${dto.event}${dto.step ? ` paso=${dto.step}` : ''}${dto.wabaId ? ` waba=${dto.wabaId}` : ''}${dto.errorCode ? ` error=${dto.errorCode}` : ''}${dto.errorMessage ? ` "${dto.errorMessage}"` : ''}`,
    );
    await this.events.create({
      tenantId: new Types.ObjectId(tenantId),
      userId: Types.ObjectId.isValid(userId)
        ? new Types.ObjectId(userId)
        : undefined,
      ...dto,
    });
    return { ok: true };
  }

  /** Último alta que Meta dio por hecha y que no quedó conectada (24 h). */
  async pending(tenantId: string): Promise<WaPendingSignup | null> {
    const tid = new Types.ObjectId(tenantId);
    const ev = await this.events
      .findOne({
        tenantId: tid,
        event: { $in: WA_FINISH_EVENTS },
        wabaId: { $exists: true, $ne: null },
        connectedAt: null,
        createdAt: { $gte: new Date(Date.now() - PENDING_WINDOW_MS) },
      })
      .sort({ createdAt: -1 })
      .lean()
      .exec();
    if (!ev?.wabaId) return null;
    const connected = await this.model
      .exists({
        tenantId: tid,
        ...(ev.phoneNumberId
          ? { waPhoneNumberId: ev.phoneNumberId }
          : { waBusinessAccountId: ev.wabaId }),
      })
      .exec();
    if (connected) return null;
    return {
      wabaId: ev.wabaId,
      phoneNumberId: ev.phoneNumberId,
      coexistence:
        ev.coexistence ||
        ev.event === 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING' ||
        undefined,
      at: ev.createdAt as Date,
      metaConfirmed: Boolean(ev.metaConfirmedAt),
    };
  }

  /** «Ya no»: descarta el aviso de alta pendiente. */
  async dismissPending(tenantId: string) {
    await this.events
      .updateMany(
        {
          tenantId: new Types.ObjectId(tenantId),
          event: { $in: WA_FINISH_EVENTS },
          connectedAt: null,
        },
        { $set: { connectedAt: new Date() } },
      )
      .exec();
    return { ok: true };
  }

  // ── Avisos de Meta por webhook ────────────────────────────────────

  /**
   * Campo de cuenta de un webhook firmado de la WABA `wabaId`. Actualiza el
   * estado guardado y avisa a la empresa cuando cambia algo que le importa.
   */
  async applyMetaEvent(
    field: string,
    wabaId: string | undefined,
    value: Record<string, unknown>,
  ): Promise<void> {
    const now = new Date();
    if (field === 'account_update') {
      const event = str(value.event);
      const info = (value.waba_info ?? {}) as { waba_id?: string };
      const target = info.waba_id || wabaId;
      this.logger.log(
        `[WA-ES] Meta account_update ${event} waba=${target ?? '?'}`,
      );
      if (
        target &&
        (event === 'PARTNER_APP_INSTALLED' || event === 'PARTNER_ADDED')
      )
        await this.events
          .updateMany(
            { wabaId: target, metaConfirmedAt: null },
            { $set: { metaConfirmedAt: now } },
          )
          .exec();
      return;
    }
    if (!wabaId) return;
    const accounts = await this.model
      .find({ provider: 'cloudapi', waBusinessAccountId: wabaId })
      .exec();
    if (!accounts.length) return;

    if (field === 'account_review_update') {
      const decision = str(value.decision);
      for (const acc of accounts) {
        await this.model
          .updateOne(
            { _id: acc._id },
            {
              $set: {
                'metaStatus.accountReview': decision,
                'metaStatus.updatedAt': now,
              },
            },
          )
          .exec();
      }
      const t = accounts[0];
      if (decision === 'APPROVED')
        await this.notify(
          t,
          'Meta aprobó tu cuenta de WhatsApp',
          `${t.label} ya pasó la revisión de Meta.`,
        );
      else if (decision === 'REJECTED')
        await this.notify(
          t,
          'Meta rechazó tu cuenta de WhatsApp',
          `Revisa ${t.label} en WhatsApp Manager para ver el motivo.`,
        );
      return;
    }

    const phone = digits(str(value.display_phone_number));
    const targets =
      accounts.length === 1
        ? accounts
        : accounts.filter(
            (a) => phone && digits(a.phoneNumber).endsWith(phone.slice(-8)),
          );

    if (field === 'phone_number_name_update') {
      const decision = str(value.decision);
      for (const acc of targets) {
        await this.model
          .updateOne(
            { _id: acc._id },
            {
              $set: {
                'metaStatus.nameStatus': decision,
                'metaStatus.requestedName': value.requested_verified_name,
                'metaStatus.nameRejection': value.rejection_reason ?? undefined,
                'metaStatus.updatedAt': now,
              },
            },
          )
          .exec();
        if (decision === 'APPROVED')
          await this.notify(
            acc,
            'Nombre de WhatsApp aprobado',
            `Meta aprobó «${str(value.requested_verified_name) || acc.label}».`,
          );
        else if (decision === 'REJECTED' || decision === 'DECLINED')
          await this.notify(
            acc,
            'Meta rechazó el nombre de WhatsApp',
            `Cambia el nombre visible de ${acc.label} en WhatsApp Manager.`,
          );
      }
      return;
    }

    if (field === 'phone_number_quality_update') {
      const event = str(value.event);
      const quality =
        event === 'FLAGGED'
          ? 'RED'
          : event === 'UNFLAGGED'
            ? 'GREEN'
            : undefined;
      for (const acc of targets) {
        await this.model
          .updateOne(
            { _id: acc._id },
            {
              $set: {
                ...(quality ? { 'metaStatus.quality': quality } : {}),
                ...(value.current_limit
                  ? { 'metaStatus.messagingLimit': value.current_limit }
                  : {}),
                'metaStatus.updatedAt': now,
              },
            },
          )
          .exec();
        if (event === 'FLAGGED' || event === 'DOWNGRADE')
          await this.notify(
            acc,
            'Baja la calidad de tu WhatsApp',
            `Meta marcó ${acc.label}: revisa los mensajes que envías para no perder el límite.`,
          );
      }
    }
  }

  private async notify(acc: WhatsAppAccount, title: string, body: string) {
    await this.push
      ?.sendToTenant(String(acc.tenantId), {
        title,
        body,
        url: '/settings',
        tag: `wa-meta-${String(acc._id)}`,
      })
      .catch(() => 0);
  }
}
