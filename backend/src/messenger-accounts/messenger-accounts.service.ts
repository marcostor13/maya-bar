import { DEFAULT_AWAY, type AwayMessage } from '../shared/away-message';
import { friendlyMetaError } from '../shared/meta-errors';
import type { MessengerProfileConfig } from '../shared/meta-interactive';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ChannelOAuthPendingService } from '../channel-health/channel-oauth-pending';
import { MetaTokenHealthService } from '../channel-health/meta-token-health.service';
import { InjectModel } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import { keepStoredToken } from '../shared/token-crypt';
import { clearHealth } from '../shared/channel-health';
import { Model, Types } from 'mongoose';
import { MessengerAccount } from './messenger-account.schema';
import type { MetaConversionsPrefs } from '../whatsapp-accounts/whatsapp-account.schema';
import {
  CreateMessengerAccountDto,
  UpdateMessengerAccountDto,
} from './dto/messenger-account.dto';
import {
  MessengerService,
  MsConfig,
  MsStatus,
} from '../messenger/messenger.service';
import { MsPage } from '../messenger/messenger-oauth.service';

/** Paso pendiente de la conexión por OAuth: Páginas a elegir (HU118). */
export interface MsPendingOAuth {
  pages: MsPage[];
  tokenExpiresAt?: string;
  oauthUserId?: string;
}

@Injectable()
export class MessengerAccountsService {
  constructor(
    @InjectModel(MessengerAccount.name) private model: Model<MessengerAccount>,
    private ms: MessengerService,
    private config: ConfigService,
    @Optional() private pending?: ChannelOAuthPendingService,
    @Optional() private health?: MetaTokenHealthService,
  ) {}

  private async loadPending(id: string, tenantId: string) {
    const data = await this.pending?.get<MsPendingOAuth>(
      id,
      tenantId,
      'messenger',
    );
    if (!data)
      throw new NotFoundException(
        'La autorización de Facebook venció. Vuelve a pulsar «Conectar con Facebook».',
      );
    return data;
  }

  /** Páginas autorizadas para elegir, sin tokens, con su situación en Maya. */
  async pendingPages(id: string, tenantId: string) {
    const data = await this.loadPending(id, tenantId);
    const here = await this.model
      .find({
        tenantId: new Types.ObjectId(tenantId),
        pageId: { $in: data.pages.map((p) => p.id) },
        active: { $ne: false },
      })
      .select('pageId')
      .lean()
      .exec();
    const hereIds = new Set(here.map((h) => h.pageId));
    const pages: {
      id: string;
      name?: string;
      username?: string;
      picture?: string;
      connectedHere: boolean;
      inOtherCompany: boolean;
    }[] = [];
    for (const p of data.pages) {
      const elsewhere =
        (await this.health?.findElsewhere('messenger', p.id, tenantId)) ?? [];
      pages.push({
        id: p.id,
        name: p.name,
        username: p.username,
        picture: p.picture,
        connectedHere: hereIds.has(p.id),
        inOtherCompany: elsewhere.length > 0,
      });
    }
    return { pages };
  }

  /**
   * Conecta solo las Páginas elegidas. Si alguna está activa en otra empresa,
   * hace falta `move: true` (se desactiva allí y se avisa a sus admin).
   */
  async connectPending(
    id: string,
    tenantId: string,
    pageIds: string[],
    move = false,
  ) {
    const data = await this.loadPending(id, tenantId);
    const chosen = data.pages.filter((p) => pageIds.includes(p.id));
    if (!chosen.length)
      throw new BadRequestException('Elige al menos una Página.');
    const conflicts: { id: string; name?: string }[] = [];
    for (const p of chosen)
      if (
        (await this.health?.findElsewhere('messenger', p.id, tenantId))?.length
      )
        conflicts.push({ id: p.id, name: p.name });
    if (conflicts.length && !move)
      throw new ConflictException({
        message:
          'Estas Páginas ya están conectadas en otra empresa de Maya. ¿Quieres moverlas a esta empresa?',
        conflicts,
      });
    for (const c of conflicts)
      await this.health?.releaseElsewhere('messenger', c.id, tenantId);
    const accounts = await this.upsertFromOAuth(
      tenantId,
      chosen,
      data.tokenExpiresAt ? new Date(data.tokenExpiresAt) : undefined,
      data.oauthUserId,
    );
    for (const account of accounts)
      await this.ms.subscribeWebhook(this.toConfig(account));
    await this.pending?.remove(id);
    return accounts;
  }

  /** URL pública única del webhook a nivel de app — Meta no permite una URL distinta por Página. */
  globalWebhookUrl(): string | undefined {
    const base = this.config.get<string>('PUBLIC_API_URL');
    if (!base) return undefined;
    return `${base.replace(/\/$/, '')}/messenger/webhook`;
  }

  /** Verify token que Meta debe enviar al validar el webhook de Messenger. */
  globalVerifyToken(): string | undefined {
    return this.config.get<string>('MESSENGER_VERIFY_TOKEN');
  }

  findAll(tenantId: string) {
    return this.model
      .find({ tenantId: new Types.ObjectId(tenantId) })
      .sort({ createdAt: -1 })
      .exec();
  }

  async findOne(id: string, tenantId: string): Promise<MessengerAccount> {
    const doc = await this.model
      .findOne({
        _id: new Types.ObjectId(id),
        tenantId: new Types.ObjectId(tenantId),
      })
      .exec();
    if (!doc) throw new NotFoundException('Cuenta de Messenger no encontrada');
    return doc;
  }

  /** Solo por id (uso interno, p.ej. al entregar un mensaje saliente). */
  findById(id: string) {
    return this.model.findById(new Types.ObjectId(id)).exec();
  }

  /**
   * Ubica la cuenta por su Page ID — así el webhook (app-level) rutea al tenant correcto.
   * Solo cuentas activas; si la Página está en varias empresas, gana la conectada
   * o renovada más recientemente (HU118 impide que queden dos activas).
   */
  findByPageId(pageId: string) {
    return this.model
      .findOne({ pageId, active: { $ne: false } })
      .sort({ updatedAt: -1 })
      .exec();
  }

  async create(tenantId: string, dto: CreateMessengerAccountDto) {
    const tid = new Types.ObjectId(tenantId);
    const count = await this.model.countDocuments({ tenantId: tid }).exec();
    return this.model.create({
      ...dto,
      tenantId: tid,
      isDefault: count === 0,
    });
  }

  async getDefault(tenantId: string): Promise<MessengerAccount | null> {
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

  async setDefault(id: string, tenantId: string): Promise<MessengerAccount> {
    const tid = new Types.ObjectId(tenantId);
    const account = await this.findOne(id, tenantId);
    await this.model
      .updateMany({ tenantId: tid }, { $set: { isDefault: false } })
      .exec();
    account.isDefault = true;
    await account.save();
    return account;
  }

  async update(id: string, tenantId: string, dto: UpdateMessengerAccountDto) {
    const doc = await this.model
      .findOneAndUpdate(
        { _id: new Types.ObjectId(id), tenantId: new Types.ObjectId(tenantId) },
        { $set: keepStoredToken(dto) },
        { new: true },
      )
      .exec();
    if (!doc) throw new NotFoundException('Cuenta de Messenger no encontrada');
    return doc;
  }

  async remove(id: string, tenantId: string) {
    const tid = new Types.ObjectId(tenantId);
    const account = await this.model
      .findOne({ _id: new Types.ObjectId(id), tenantId: tid })
      .exec();
    if (!account)
      throw new NotFoundException('Cuenta de Messenger no encontrada');
    await this.model.deleteOne({ _id: account._id }).exec();
    // HU117: si ninguna otra empresa usa la Página, Meta deja de enviar sus eventos.
    const stillUsed =
      account.pageId &&
      (await this.model.exists({
        pageId: account.pageId,
        active: { $ne: false },
      }));
    if (!stillUsed) await this.ms.unsubscribeWebhook(this.toConfig(account));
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

  /** Saludo, "Empezar" y menú guardados de la Página (HU120). */
  async getProfile(
    id: string,
    tenantId: string,
  ): Promise<MessengerProfileConfig> {
    const acc = await this.findOne(id, tenantId);
    return (
      acc.messengerProfile ?? { greeting: '', getStarted: false, menu: [] }
    );
  }

  /** Publica en Messenger el saludo, "Empezar" y el menú; lo vacío se quita (HU120). */
  async setProfile(id: string, tenantId: string, cfg: MessengerProfileConfig) {
    const acc = await this.findOne(id, tenantId);
    const menu = (cfg.menu ?? [])
      .map((m) => ({ ...m, title: m.title.trim(), value: m.value.trim() }))
      .filter((m) => m.title && m.value)
      .slice(0, 3);
    for (const m of menu)
      if (m.type === 'url' && !/^https:\/\/\S+$/i.test(m.value))
        throw new BadRequestException(
          `El enlace de "${m.title}" debe empezar con https://`,
        );
    const clean: MessengerProfileConfig = {
      greeting: cfg.greeting?.trim() ?? '',
      getStarted: !!cfg.getStarted || menu.length > 0,
      menu,
    };
    try {
      await this.ms.setProfile(this.toConfig(acc), clean);
    } catch (err) {
      throw new BadRequestException(
        friendlyMetaError((err as Error)?.message ?? String(err)),
      );
    }
    await this.model
      .updateOne({ _id: acc._id }, { $set: { messengerProfile: clean } })
      .exec();
    return clean;
  }

  /**
   * Activa o desactiva el envío a Meta Ads de las conversiones de los chats
   * que vienen de anuncios a Messenger (HU121). Al activar se obtiene o crea el
   * dataset de la Página.
   */
  async setMetaConversions(
    id: string,
    tenantId: string,
    enabled: boolean,
  ): Promise<MetaConversionsPrefs> {
    const acc = await this.findOne(id, tenantId);
    const current = acc.metaConversions ?? { enabled: false };
    let next: MetaConversionsPrefs = { ...current, enabled: false };
    if (enabled) {
      if (!acc.pageId || !acc.pageAccessToken)
        throw new BadRequestException(
          'Esta Página no está conectada. Conéctala con «Conectar con Facebook» antes de activar las conversiones.',
        );
      let datasetId: string;
      try {
        datasetId = await this.ms.pageDataset(this.toConfig(acc));
      } catch (err) {
        throw new BadRequestException(
          `Meta rechazó la activación: ${friendlyMetaError((err as Error)?.message ?? String(err))}`,
        );
      }
      next = {
        ...current,
        enabled: true,
        datasetId,
        enabledAt: new Date(),
        lastError: undefined,
        lastErrorAt: undefined,
      };
    }
    await this.model
      .updateOne({ _id: acc._id }, { $set: { metaConversions: next } })
      .exec();
    return next;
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
  toConfig(account: MessengerAccount): MsConfig {
    return {
      pageId: account.pageId,
      pageAccessToken: account.pageAccessToken,
    };
  }

  async status(id: string, tenantId: string): Promise<MsStatus> {
    const account = await this.findOne(id, tenantId);
    const status = await this.ms.getStatus(this.toConfig(account));
    return status.connected
      ? { ...status, name: status.name ?? account.pageName }
      : status;
  }

  async subscribeWebhook(id: string, tenantId: string) {
    const account = await this.findOne(id, tenantId);
    return this.ms.subscribeWebhook(this.toConfig(account));
  }

  /**
   * Crea o actualiza las cuentas de las Páginas autorizadas vía OAuth
   * (self-service, sin pegar tokens a mano). Una autorización puede traer
   * varias Páginas: se conecta cada una.
   */
  async upsertFromOAuth(
    tenantId: string,
    pages: MsPage[],
    tokenExpiresAt?: Date,
    oauthUserId?: string,
  ): Promise<MessengerAccount[]> {
    const tid = new Types.ObjectId(tenantId);
    const saved: MessengerAccount[] = [];

    for (const page of pages) {
      const existing = await this.model
        .findOne({ tenantId: tid, pageId: page.id })
        .exec();
      if (existing) {
        existing.pageAccessToken = page.accessToken;
        existing.pageName = page.name ?? existing.pageName;
        existing.username = page.username ?? existing.username;
        existing.tokenExpiresAt = tokenExpiresAt;
        existing.active = true;
        if (oauthUserId) existing.oauthUserId = oauthUserId;
        clearHealth(existing);
        await existing.save();
        saved.push(existing);
        continue;
      }
      const count = await this.model.countDocuments({ tenantId: tid }).exec();
      saved.push(
        await this.model.create({
          tenantId: tid,
          label: page.name || 'Messenger conectado',
          pageName: page.name,
          username: page.username,
          pageId: page.id,
          pageAccessToken: page.accessToken,
          tokenExpiresAt,
          oauthUserId,
          active: true,
          isDefault: count === 0,
        }),
      );
    }

    return saved;
  }

  async test(id: string, tenantId: string, recipientId: string) {
    const account = await this.findOne(id, tenantId);
    const config = this.toConfig(account);
    if (!recipientId?.trim())
      return { success: false, error: 'Falta el PSID del destinatario' };
    try {
      await this.ms.sendMessage(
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
