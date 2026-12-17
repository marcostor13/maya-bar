import { DEFAULT_AWAY, type AwayMessage } from '../shared/away-message';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { friendlyMetaError } from '../shared/meta-errors';
import { ChannelOAuthPendingService } from '../channel-health/channel-oauth-pending';
import { MetaTokenHealthService } from '../channel-health/meta-token-health.service';
import { InjectModel } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import { keepStoredToken } from '../shared/token-crypt';
import { clearHealth } from '../shared/channel-health';
import { Model, Types } from 'mongoose';
import { InstagramAccount } from './instagram-account.schema';
import {
  CreateInstagramAccountDto,
  UpdateInstagramAccountDto,
} from './dto/instagram-account.dto';
import {
  InstagramService,
  IgConfig,
  IgStatus,
} from '../instagram/instagram.service';
import { InstagramOAuthService } from '../instagram/instagram-oauth.service';

/** Datos de una conexión por OAuth de Instagram (HU118). */
export interface IgOAuthData {
  userId: string;
  username?: string;
  accessToken: string;
  expiresIn: number;
  oauthUserId?: string;
}

@Injectable()
export class InstagramAccountsService {
  private readonly logger = new Logger(InstagramAccountsService.name);

  constructor(
    @InjectModel(InstagramAccount.name) private model: Model<InstagramAccount>,
    private ig: InstagramService,
    private oauth: InstagramOAuthService,
    private config: ConfigService,
    @Optional() private pending?: ChannelOAuthPendingService,
    @Optional() private health?: MetaTokenHealthService,
  ) {}

  /**
   * Conecta la cuenta del OAuth. Si está activa en otra empresa devuelve el id
   * de un paso pendiente para que el usuario confirme "Mover a esta empresa".
   */
  async connectFromOAuth(
    tenantId: string,
    data: IgOAuthData,
    move = false,
  ): Promise<{ account?: InstagramAccount; pendingId?: string }> {
    const elsewhere =
      (await this.health?.findElsewhere('instagram', data.userId, tenantId)) ??
      [];
    if (elsewhere.length && !move) {
      const pendingId = await this.pending?.create(tenantId, 'instagram', data);
      return { pendingId };
    }
    if (elsewhere.length)
      await this.health?.releaseElsewhere('instagram', data.userId, tenantId);
    const account = await this.upsertFromOAuth(tenantId, data);
    const sub = await this.ig.subscribeWebhook(this.toConfig(account));
    if (!sub.success)
      this.logger.warn(`No se pudo suscribir el webhook de IG: ${sub.message}`);
    return { account };
  }

  /** "Mover a esta empresa" confirmado (HU118). */
  async confirmPending(id: string, tenantId: string) {
    const data = await this.pending?.get<IgOAuthData>(
      id,
      tenantId,
      'instagram',
    );
    if (!data)
      throw new NotFoundException(
        'La autorización de Instagram venció. Vuelve a pulsar «Conectar con Instagram».',
      );
    const { account } = await this.connectFromOAuth(tenantId, data, true);
    await this.pending?.remove(id);
    return account;
  }

  /** URL pública única del webhook a nivel de app — Meta no permite una URL distinta por cuenta. */
  globalWebhookUrl(): string | undefined {
    const base = this.config.get<string>('PUBLIC_API_URL');
    if (!base) return undefined;
    return `${base.replace(/\/$/, '')}/ig/webhook`;
  }

  /** Verify token que Meta debe enviar al validar el webhook de Instagram. */
  globalVerifyToken(): string | undefined {
    return this.config.get<string>('INSTAGRAM_VERIFY_TOKEN');
  }

  findAll(tenantId: string) {
    return this.model
      .find({ tenantId: new Types.ObjectId(tenantId) })
      .sort({ createdAt: -1 })
      .exec();
  }

  async findOne(id: string, tenantId: string): Promise<InstagramAccount> {
    const doc = await this.model
      .findOne({
        _id: new Types.ObjectId(id),
        tenantId: new Types.ObjectId(tenantId),
      })
      .exec();
    if (!doc) throw new NotFoundException('Cuenta de Instagram no encontrada');
    return doc;
  }

  /** Solo por id (uso interno, p.ej. tests). */
  findById(id: string) {
    return this.model.findById(new Types.ObjectId(id)).exec();
  }

  /**
   * Ubica la cuenta por su Instagram User ID — así el webhook (app-level) rutea al tenant correcto.
   * Si la misma cuenta está conectada en varias empresas, gana la activa conectada o renovada más
   * recientemente (cada login de Instagram actualiza `updatedAt`).
   */
  findByIgUserId(igUserId: string) {
    return this.model
      .findOne({ igBusinessAccountId: igUserId, active: { $ne: false } })
      .sort({ updatedAt: -1 })
      .exec();
  }

  async create(tenantId: string, dto: CreateInstagramAccountDto) {
    const tid = new Types.ObjectId(tenantId);
    const count = await this.model.countDocuments({ tenantId: tid }).exec();
    return this.model.create({
      ...dto,
      tenantId: tid,
      isDefault: count === 0,
    });
  }

  async getDefault(tenantId: string): Promise<InstagramAccount | null> {
    const tid = new Types.ObjectId(tenantId);
    return (
      (await this.model
        .findOne({ tenantId: tid, isDefault: true, active: true })
        .exec()) ??
      (await this.model
        .findOne({ tenantId: tid, active: true })
        .sort({ createdAt: 1 })
        .exec())
    );
  }

  async setDefault(id: string, tenantId: string): Promise<InstagramAccount> {
    const tid = new Types.ObjectId(tenantId);
    const account = await this.findOne(id, tenantId);
    await this.model
      .updateMany({ tenantId: tid }, { $set: { isDefault: false } })
      .exec();
    account.isDefault = true;
    await account.save();
    return account;
  }

  async update(id: string, tenantId: string, dto: UpdateInstagramAccountDto) {
    const doc = await this.model
      .findOneAndUpdate(
        { _id: new Types.ObjectId(id), tenantId: new Types.ObjectId(tenantId) },
        { $set: keepStoredToken(dto) },
        { new: true },
      )
      .exec();
    if (!doc) throw new NotFoundException('Cuenta de Instagram no encontrada');
    return doc;
  }

  async remove(id: string, tenantId: string) {
    const tid = new Types.ObjectId(tenantId);
    const account = await this.model
      .findOne({ _id: new Types.ObjectId(id), tenantId: tid })
      .exec();
    if (!account)
      throw new NotFoundException('Cuenta de Instagram no encontrada');
    await this.model.deleteOne({ _id: account._id }).exec();
    // HU117: si ninguna otra empresa usa la cuenta, Meta deja de enviar sus eventos.
    const stillUsed =
      account.igBusinessAccountId &&
      (await this.model.exists({
        igBusinessAccountId: account.igBusinessAccountId,
        active: { $ne: false },
      }));
    if (!stillUsed) await this.ig.unsubscribeWebhook(this.toConfig(account));
    if (account.isDefault) {
      const next = await this.model
        .findOne({ tenantId: tid })
        .sort({ createdAt: 1 })
        .exec();
      if (next) {
        next.isDefault = true;
        await next.save();
      }
    }
    return { deleted: true };
  }

  /** Preguntas frecuentes guardadas de la cuenta (HU120). */
  async getIceBreakers(id: string, tenantId: string) {
    const acc = await this.findOne(id, tenantId);
    return { questions: acc.iceBreakers ?? [] };
  }

  /** Publica en Instagram las preguntas frecuentes; sin preguntas, las quita (HU120). */
  async setIceBreakers(id: string, tenantId: string, questions: string[]) {
    const acc = await this.findOne(id, tenantId);
    const clean = [
      ...new Set(questions.map((q) => q.trim()).filter(Boolean)),
    ].slice(0, 4);
    try {
      await this.ig.setIceBreakers(this.toConfig(acc), clean);
    } catch (err) {
      throw new BadRequestException(
        friendlyMetaError((err as Error)?.message ?? String(err)),
      );
    }
    await this.model
      .updateOne(
        { _id: acc._id },
        clean.length
          ? { $set: { iceBreakers: clean } }
          : { $unset: { iceBreakers: 1 } },
      )
      .exec();
    return { questions: clean };
  }

  /** Respuesta fuera de horario de la cuenta (HU122). */
  async getAway(id: string, tenantId: string): Promise<AwayMessage> {
    const acc = await this.findOne(id, tenantId);
    return { ...DEFAULT_AWAY, ...(acc.awayMessage ?? {}) };
  }

  async setAway(
    id: string,
    tenantId: string,
    cfg: AwayMessage,
  ): Promise<AwayMessage> {
    const acc = await this.findOne(id, tenantId);
    const text = cfg.text?.trim() ?? '';
    if (cfg.enabled && !text)
      throw new BadRequestException('Escribe el mensaje fuera de horario.');
    if (cfg.from === cfg.to % 24)
      throw new BadRequestException(
        'La hora de inicio y la de fin del horario no pueden ser iguales.',
      );
    const clean: AwayMessage = {
      enabled: !!cfg.enabled,
      text,
      from: cfg.from,
      to: cfg.to,
    };
    await this.model
      .updateOne({ _id: acc._id }, { $set: { awayMessage: clean } })
      .exec();
    return clean;
  }
  toConfig(account: InstagramAccount): IgConfig {
    return {
      igBusinessAccountId: account.igBusinessAccountId,
      pageId: account.pageId,
      pageAccessToken: account.pageAccessToken,
      verifyToken: account.verifyToken,
    };
  }

  async status(id: string, tenantId: string): Promise<IgStatus> {
    const account = await this.findOne(id, tenantId);
    return this.ig.getStatus(this.toConfig(account));
  }

  async subscribeWebhook(id: string, tenantId: string) {
    const account = await this.findOne(id, tenantId);
    return this.ig.subscribeWebhook(this.toConfig(account));
  }

  /** Crea o actualiza la cuenta conectada vía OAuth (self-service, sin pegar tokens a mano). */
  async upsertFromOAuth(
    tenantId: string,
    data: {
      userId: string;
      username?: string;
      accessToken: string;
      expiresIn: number;
      /** user_id del canje (app-scoped), para la desautorización (HU117). */
      oauthUserId?: string;
    },
  ) {
    const tid = new Types.ObjectId(tenantId);
    const tokenExpiresAt = new Date(Date.now() + data.expiresIn * 1000);
    const existing = await this.model
      .findOne({ tenantId: tid, igBusinessAccountId: data.userId })
      .exec();
    if (existing) {
      existing.pageAccessToken = data.accessToken;
      existing.tokenExpiresAt = tokenExpiresAt;
      existing.username = data.username ?? existing.username;
      existing.active = true;
      if (data.oauthUserId) existing.oauthUserId = data.oauthUserId;
      clearHealth(existing);
      await existing.save();
      return existing;
    }
    const count = await this.model.countDocuments({ tenantId: tid }).exec();
    return this.model.create({
      tenantId: tid,
      label: data.username ? `@${data.username}` : 'Instagram conectado',
      username: data.username,
      igBusinessAccountId: data.userId,
      pageAccessToken: data.accessToken,
      tokenExpiresAt,
      oauthUserId: data.oauthUserId,
      active: true,
      isDefault: count === 0,
    });
  }

  /** Renueva el token de larga duración de una cuenta conectada vía OAuth. */
  async refreshOAuthToken(id: string, tenantId: string) {
    const account = await this.findOne(id, tenantId);
    if (!account.pageAccessToken)
      throw new NotFoundException('La cuenta no tiene un token para renovar');
    const { accessToken, expiresIn } = await this.oauth.refreshLongLivedToken(
      account.pageAccessToken,
    );
    account.pageAccessToken = accessToken;
    account.tokenExpiresAt = new Date(Date.now() + expiresIn * 1000);
    clearHealth(account);
    await account.save();
    return { success: true, tokenExpiresAt: account.tokenExpiresAt };
  }

  async test(id: string, tenantId: string, recipientId: string) {
    const account = await this.findOne(id, tenantId);
    const config = this.toConfig(account);
    if (!recipientId?.trim())
      return { success: false, error: 'Falta el IGSID del destinatario' };
    try {
      await this.ig.sendMessage(
        recipientId.trim(),
        '✅ Mensaje de prueba desde Maya CRM',
        config,
      );
      return { success: true };
    } catch (err) {
      return { success: false, error: String(err) };
    }
  }
}
