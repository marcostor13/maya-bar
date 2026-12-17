import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { PlanLimitsService } from '../billing/plan-limits.service';
import { InjectModel } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import { Model, Types } from 'mongoose';
import { randomBytes } from 'crypto';
import {
  MetaConversionsPrefs,
  WhatsAppAccount,
} from './whatsapp-account.schema';
import {
  MetaApiError,
  MetaGraphClient,
  graphVersion,
} from '../shared/meta-graph.client';
import {
  CreateWhatsAppAccountDto,
  UpdateWhatsAppAccountDto,
} from './dto/whatsapp-account.dto';
import {
  WhatsAppService,
  WaConfig,
  WaStatus,
} from '../whatsapp/whatsapp.service';
import {
  WhatsAppOAuthService,
  WaOAuthPublicConfig,
} from '../whatsapp/whatsapp-oauth.service';

@Injectable()
export class WhatsAppAccountsService {
  constructor(
    @InjectModel(WhatsAppAccount.name) private model: Model<WhatsAppAccount>,
    private wa: WhatsAppService,
    private oauth: WhatsAppOAuthService,
    private config: ConfigService,
    private graph: MetaGraphClient,
    // Global (HU42); opcional para las pruebas unitarias.
    @Optional() private limits?: PlanLimitsService,
  ) {}

  /** URL pública a la que Cloud API debe reenviar los mensajes entrantes. */
  private webhookUrlFor(account: WhatsAppAccount): string | undefined {
    const base = this.config.get<string>('PUBLIC_API_URL');
    if (!base) return undefined;
    return `${base.replace(/\/$/, '')}/wa/webhook/cloud/${String(account._id)}`;
  }

  /**
   * URL única del webhook de Cloud API a nivel de app — es la que se pega en
   * Meta (App Dashboard → WhatsApp → Configuración) y funciona aunque todavía
   * no exista ninguna cuenta conectada. Meta resuelve la cuenta por phone_number_id.
   */
  globalCloudWebhookUrl(): string | undefined {
    const base = this.config.get<string>('PUBLIC_API_URL');
    if (!base) return undefined;
    return `${base.replace(/\/$/, '')}/wa/webhook/cloud`;
  }

  /**
   * Verify token del webhook a nivel de app. Se toma del token que el tenant
   * guarda en su cuenta Cloud API (campo "Verify Token" del formulario) y, si
   * todavía no hay ninguna cuenta creada, del WHATSAPP_VERIFY_TOKEN del servidor.
   */
  async globalVerifyToken(tenantId: string): Promise<string | undefined> {
    const account = await this.model
      .findOne({
        tenantId: new Types.ObjectId(tenantId),
        provider: 'cloudapi',
        waVerifyToken: { $nin: [null, ''] },
      })
      .sort({ isDefault: -1, createdAt: -1 })
      .exec();
    return (
      account?.waVerifyToken ||
      this.config.get<string>('WHATSAPP_VERIFY_TOKEN') ||
      undefined
    );
  }

  /** ¿Algún tenant tiene guardado este verify token? Valida el webhook a nivel de app. */
  async verifyTokenMatches(token: string): Promise<boolean> {
    if (!token) return false;
    if (token === this.config.get<string>('WHATSAPP_VERIFY_TOKEN')) return true;
    const match = await this.model
      .exists({ provider: 'cloudapi', waVerifyToken: token })
      .exec();
    return !!match;
  }

  findAll(tenantId: string) {
    return this.model
      .find({ tenantId: new Types.ObjectId(tenantId), provider: 'cloudapi' })
      .sort({ createdAt: -1 })
      .exec();
  }

  async findOne(id: string, tenantId: string): Promise<WhatsAppAccount> {
    const doc = await this.model
      .findOne({
        _id: new Types.ObjectId(id),
        tenantId: new Types.ObjectId(tenantId),
        provider: 'cloudapi',
      })
      .exec();
    if (!doc) throw new NotFoundException('Cuenta de WhatsApp no encontrada');
    return doc;
  }

  /** Solo por id (uso interno, p.ej. webhooks). */
  findById(id: string) {
    return this.model.findById(new Types.ObjectId(id)).exec();
  }

  /** Secreto con el que Meta firma los webhooks de la URL por cuenta. */
  async appSecretFor(id: string): Promise<string | undefined> {
    if (!Types.ObjectId.isValid(id)) return undefined;
    const acc = await this.model
      .findById(new Types.ObjectId(id))
      .select('+waAppSecret')
      .lean()
      .exec();
    return acc?.waAppSecret || undefined;
  }

  /** Ubica la cuenta Cloud API por el phone_number_id que trae el payload de Meta (webhook a nivel de app). */
  findByPhoneNumberId(phoneNumberId: string) {
    return this.model
      .findOne({ provider: 'cloudapi', waPhoneNumberId: phoneNumberId })
      .exec();
  }

  async create(tenantId: string, dto: CreateWhatsAppAccountDto) {
    const tid = new Types.ObjectId(tenantId);
    const count = await this.model.countDocuments({ tenantId: tid }).exec();
    return this.model.create({
      ...dto,
      tenantId: tid,
      isDefault: count === 0, // la primera cuenta del tenant queda como predeterminada
    });
  }

  /** Cuenta predeterminada del tenant (para campañas y envíos salientes). */
  async getDefault(tenantId: string): Promise<WhatsAppAccount | null> {
    const tid = new Types.ObjectId(tenantId);
    return (
      (await this.model
        .findOne({
          tenantId: tid,
          provider: 'cloudapi',
          isDefault: true,
          active: true,
        })
        .exec()) ??
      (await this.model
        .findOne({ tenantId: tid, provider: 'cloudapi', active: true })
        .sort({ createdAt: 1 })
        .exec())
    );
  }

  /** Marca una cuenta como predeterminada y desmarca el resto. */
  async setDefault(id: string, tenantId: string): Promise<WhatsAppAccount> {
    const tid = new Types.ObjectId(tenantId);
    const account = await this.findOne(id, tenantId);
    await this.model
      .updateMany({ tenantId: tid }, { $set: { isDefault: false } })
      .exec();
    account.isDefault = true;
    await account.save();
    return account;
  }

  async update(id: string, tenantId: string, dto: UpdateWhatsAppAccountDto) {
    const patch: UpdateWhatsAppAccountDto = { ...dto };
    // Secreto vacío = no cambiarlo (el formulario nunca lo recibe de vuelta).
    if (!patch.waAppSecret?.trim()) delete patch.waAppSecret;
    // Igual con el token (HU116): la API ya no lo devuelve al formulario.
    if (!patch.waAccessToken?.trim()) delete patch.waAccessToken;
    const doc = await this.model
      .findOneAndUpdate(
        { _id: new Types.ObjectId(id), tenantId: new Types.ObjectId(tenantId) },
        { $set: patch },
        { new: true },
      )
      .exec();
    if (!doc) throw new NotFoundException('Cuenta de WhatsApp no encontrada');
    return doc;
  }

  async remove(id: string, tenantId: string) {
    const tid = new Types.ObjectId(tenantId);
    const account = await this.model
      .findOne({ _id: new Types.ObjectId(id), tenantId: tid })
      .exec();
    if (!account)
      throw new NotFoundException('Cuenta de WhatsApp no encontrada');
    await this.model.deleteOne({ _id: account._id }).exec();
    // si era la predeterminada, promueve otra
    if (account.isDefault) {
      const next = await this.model
        .findOne({ tenantId: tid, provider: 'cloudapi' })
        .sort({ createdAt: 1 })
        .exec();
      if (next) {
        next.isDefault = true;
        await next.save();
      }
    }
    return { deleted: true };
  }

  /** Convierte un documento de cuenta en la WaConfig que entiende WhatsAppService. */
  toConfig(account: WhatsAppAccount): WaConfig {
    return {
      provider: account.provider,
      waPhoneNumberId: account.waPhoneNumberId,
      waAccessToken: account.waAccessToken,
      waBusinessAccountId: account.waBusinessAccountId,
    };
  }

  async status(id: string, tenantId: string): Promise<WaStatus> {
    const account = await this.findOne(id, tenantId);
    return this.wa.getStatus(this.toConfig(account));
  }

  async configureWebhook(id: string, tenantId: string) {
    const account = await this.findOne(id, tenantId);
    const config = this.toConfig(account);
    config.webhookUrl = this.webhookUrlFor(account);
    return this.wa.registerCloudApiWebhook(config, account.waVerifyToken);
  }

  getOAuthConfig(): WaOAuthPublicConfig {
    return this.oauth.getPublicConfig();
  }

  /** Crea o actualiza la cuenta Cloud API conectada vía Embedded Signup (self-service, sin pegar tokens a mano). */
  async connectViaOAuth(
    tenantId: string,
    input: {
      code: string;
      wabaId: string;
      phoneNumberId?: string;
      coexistence?: boolean;
    },
  ) {
    const short = await this.oauth.exchangeCodeForToken(input.code);
    const long = await this.oauth.exchangeForLongLivedToken(short.accessToken);
    const phoneNumberId =
      input.phoneNumberId ||
      (await this.oauth.findPhoneNumberId(input.wabaId, long.accessToken));
    if (!phoneNumberId)
      throw new BadRequestException(
        'La cuenta de WhatsApp no tiene ningún número',
      );
    const data = { ...input, phoneNumberId };
    // En coexistencia el número ya quedó registrado al vincular la app
    // WhatsApp Business: Meta pide no volver a llamar a /register.
    if (!input.coexistence)
      await this.oauth.registerPhoneNumber(phoneNumberId, long.accessToken);
    const info = await this.oauth.fetchPhoneNumberInfo(
      phoneNumberId,
      long.accessToken,
    );

    const tid = new Types.ObjectId(tenantId);
    const tokenExpiresAt = new Date(Date.now() + long.expiresIn * 1000);
    const label =
      info.verifiedName || info.displayPhoneNumber || 'WhatsApp conectado';

    const existing = await this.model
      .findOne({ tenantId: tid, waPhoneNumberId: data.phoneNumberId })
      .exec();
    // Solo un número nuevo cuenta contra el plan; reconectar uno existente no (HU42).
    if (!existing) await this.limits?.assertCanAdd(tenantId, 'whatsappNumbers');
    const account = existing
      ? Object.assign(existing, {
          waAccessToken: long.accessToken,
          waBusinessAccountId: data.wabaId,
          phoneNumber: info.displayPhoneNumber ?? existing.phoneNumber,
          tokenExpiresAt,
          active: true,
        })
      : new this.model({
          tenantId: tid,
          label,
          provider: 'cloudapi',
          phoneNumber: info.displayPhoneNumber,
          waPhoneNumberId: data.phoneNumberId,
          waAccessToken: long.accessToken,
          waBusinessAccountId: data.wabaId,
          waVerifyToken: randomBytes(12).toString('hex'),
          tokenExpiresAt,
          active: true,
          isDefault:
            (await this.model.countDocuments({ tenantId: tid }).exec()) === 0,
        });
    await account.save();

    const config = this.toConfig(account);
    config.webhookUrl = this.webhookUrlFor(account);
    await this.wa.registerCloudApiWebhook(config, account.waVerifyToken);

    return account;
  }

  /** Renueva el token de larga duración de una cuenta Cloud API conectada vía OAuth. */
  async refreshOAuthToken(id: string, tenantId: string) {
    const account = await this.findOne(id, tenantId);
    if (!account.waAccessToken)
      throw new NotFoundException('La cuenta no tiene un token para renovar');
    const { accessToken, expiresIn } =
      await this.oauth.exchangeForLongLivedToken(account.waAccessToken);
    account.waAccessToken = accessToken;
    account.tokenExpiresAt = new Date(Date.now() + expiresIn * 1000);
    await account.save();
    return { success: true, tokenExpiresAt: account.tokenExpiresAt };
  }

  /**
   * Activa o desactiva el envío de conversiones a Meta Ads (HU109). Al activar
   * se obtiene el dataset de la WABA o se crea si no existe: es el destino de
   * la API de conversiones para mensajería. Requiere que el token tenga
   * `whatsapp_business_manage_events`; si no, Meta lo rechaza y se explica cómo
   * concederlo.
   */
  async setMetaConversions(
    id: string,
    tenantId: string,
    enabled: boolean,
  ): Promise<MetaConversionsPrefs> {
    const account = await this.findOne(id, tenantId);
    const current = account.metaConversions ?? { enabled: false };

    if (!enabled) {
      account.metaConversions = { ...current, enabled: false };
    } else {
      if (!account.waAccessToken || !account.waBusinessAccountId)
        throw new BadRequestException(
          'Esta cuenta no tiene WABA o token. Conéctala con «Conectar con WhatsApp» antes de activar las conversiones.',
        );
      const datasetId = await this.datasetFor(
        account.waBusinessAccountId,
        account.waAccessToken,
      );
      account.metaConversions = {
        ...current,
        enabled: true,
        datasetId,
        enabledAt: new Date(),
        lastError: undefined,
        lastErrorAt: undefined,
      };
    }
    account.markModified('metaConversions');
    await account.save();
    return account.metaConversions;
  }

  /** Dataset de la WABA: el que ya tenga o uno nuevo. */
  private async datasetFor(wabaId: string, token: string): Promise<string> {
    type DatasetRes = { id?: string; data?: { id?: string }[] };
    const idOf = (r: DatasetRes) => r.id ?? r.data?.[0]?.id;
    const opts = { accessToken: token, version: graphVersion() };
    try {
      const existing = idOf(
        await this.graph.get<DatasetRes>(`/${wabaId}/dataset`, opts),
      );
      if (existing) return existing;
      const created = idOf(
        await this.graph.post<DatasetRes>(`/${wabaId}/dataset`, opts),
      );
      if (!created) throw new MetaApiError('Meta no devolvió el dataset', 502);
      return created;
    } catch (err) {
      const detail = err instanceof MetaApiError ? err.message : String(err);
      throw new BadRequestException(
        `Meta rechazó la activación (${detail}). Vuelve a conectar el número con «Conectar con WhatsApp» y acepta el permiso para compartir eventos (whatsapp_business_manage_events).`,
      );
    }
  }

  async test(id: string, tenantId: string, phone: string) {
    const account = await this.findOne(id, tenantId);
    const config = this.toConfig(account);
    const formatted = this.wa.formatPhone(phone);
    if (!formatted)
      return { success: false, error: 'Número inválido (< 8 dígitos)' };
    try {
      await this.wa.sendMessage(
        formatted,
        '✅ Mensaje de prueba desde Maya CRM',
        config,
      );
      return { success: true, formattedPhone: formatted };
    } catch (err) {
      return { success: false, formattedPhone: formatted, error: String(err) };
    }
  }
}
