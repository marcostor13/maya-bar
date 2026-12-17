import { Injectable, Logger, OnModuleInit, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Cron } from '@nestjs/schedule';
import { Model, Types } from 'mongoose';
import { InstagramAccount } from '../instagram-accounts/instagram-account.schema';
import { MessengerAccount } from '../messenger-accounts/messenger-account.schema';
import { WhatsAppAccount } from '../whatsapp-accounts/whatsapp-account.schema';
import { User } from '../users/user.schema';
import { InstagramOAuthService } from '../instagram/instagram-oauth.service';
import { PushService } from '../push/push.service';
import { MailService } from '../mail/mail.service';
import { isSealed, sealToken } from '../shared/token-crypt';

/** Días antes del vencimiento en que se renueva el token de Instagram. */
export const IG_RENEW_WINDOW_DAYS = 15;
const DAY = 86_400_000;

export type HealthChannel = 'instagram' | 'messenger';

/**
 * Salud del acceso a Instagram y Messenger (HU116):
 * - renueva cada día los tokens de Instagram que están por vencer;
 * - marca `needs_reconnect` cuando el token ya no sirve y avisa una vez a los admin;
 * - al arrancar cifra los tokens que todavía estén en claro.
 */
@Injectable()
export class MetaTokenHealthService implements OnModuleInit {
  private readonly logger = new Logger(MetaTokenHealthService.name);

  constructor(
    @InjectModel(InstagramAccount.name)
    private igModel: Model<InstagramAccount>,
    @InjectModel(MessengerAccount.name)
    private msModel: Model<MessengerAccount>,
    @InjectModel(WhatsAppAccount.name)
    private waModel: Model<WhatsAppAccount>,
    @InjectModel(User.name) private userModel: Model<User>,
    private igOauth: InstagramOAuthService,
    @Optional() private push?: PushService,
    @Optional() private mail?: MailService,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      const n = await this.encryptLegacyTokens();
      if (n) this.logger.log(`Tokens de Meta cifrados en reposo: ${n}.`);
    } catch (err) {
      this.logger.error(`No se pudieron cifrar los tokens: ${String(err)}`);
    }
  }

  /** Cifra los tokens guardados en claro (migración idempotente). */
  async encryptLegacyTokens(): Promise<number> {
    let count = 0;
    const jobs: [Model<any>, string][] = [
      [this.igModel, 'pageAccessToken'],
      [this.msModel, 'pageAccessToken'],
      [this.waModel, 'waAccessToken'],
    ];
    for (const [model, field] of jobs) {
      // Colección cruda: ni el getter ni el setter tocan el filtro (con el
      // setter, `$nin: ['']` se volvía `$nin: [null]` y contaba los vacíos).
      const rows = await model.collection
        .find(
          { [field]: { $type: 'string', $not: /^(v1:|$)/ } },
          { projection: { [field]: 1 } },
        )
        .toArray();
      for (const row of rows) {
        const raw = row[field] as unknown;
        if (typeof raw !== 'string' || !raw || isSealed(raw)) continue;
        await model.collection.updateOne(
          { _id: row._id },
          { $set: { [field]: sealToken(raw) } },
        );
        count++;
      }
    }
    return count;
  }

  /** Renueva los tokens de Instagram que vencen pronto. */
  @Cron('0 15 3 * * *', { timeZone: 'America/Lima' })
  async renewInstagramTokens(
    now = new Date(),
  ): Promise<{ renewed: number; failed: number }> {
    const limit = new Date(now.getTime() + IG_RENEW_WINDOW_DAYS * DAY);
    const accounts = await this.igModel
      .find({
        active: { $ne: false },
        tokenExpiresAt: { $exists: true, $lte: limit },
      })
      .exec();
    let renewed = 0;
    let failed = 0;
    for (const acc of accounts) {
      if (!acc.pageAccessToken) continue;
      if (acc.tokenExpiresAt && acc.tokenExpiresAt.getTime() <= now.getTime()) {
        await this.markNeedsReconnect(
          'instagram',
          String(acc._id),
          'El acceso a Instagram venció. Vuelve a conectar la cuenta.',
        );
        failed++;
        continue;
      }
      try {
        const { accessToken, expiresIn } =
          await this.igOauth.refreshLongLivedToken(acc.pageAccessToken);
        acc.pageAccessToken = accessToken;
        acc.tokenExpiresAt = new Date(now.getTime() + expiresIn * 1000);
        acc.health = 'ok';
        acc.lastError = undefined;
        acc.lastErrorAt = undefined;
        acc.healthNotifiedAt = undefined;
        await acc.save();
        renewed++;
      } catch (err) {
        failed++;
        await this.markNeedsReconnect(
          'instagram',
          String(acc._id),
          `No se pudo renovar el acceso a Instagram: ${(err as Error).message ?? String(err)}`,
        );
      }
    }
    if (renewed || failed)
      this.logger.log(
        `Tokens de Instagram: ${renewed} renovados, ${failed} con error.`,
      );
    return { renewed, failed };
  }

  /**
   * Cuentas activas con ese id de Meta en OTRAS empresas (HU118): una Página o
   * un Instagram solo puede estar activo en una.
   */
  async findElsewhere(
    channel: HealthChannel,
    externalId: string,
    tenantId: string,
  ): Promise<{ _id: unknown; label: string }[]> {
    const filter = {
      ...(channel === 'instagram'
        ? { igBusinessAccountId: externalId }
        : { pageId: externalId }),
      active: { $ne: false },
      tenantId: { $ne: new Types.ObjectId(tenantId) },
    };
    const model = (
      channel === 'instagram' ? this.igModel : this.msModel
    ) as Model<InstagramAccount | MessengerAccount>;
    return model.find(filter).select('_id label').lean().exec();
  }

  /** Desactiva la cuenta en las otras empresas y avisa a sus admin (mover). */
  async releaseElsewhere(
    channel: HealthChannel,
    externalId: string,
    tenantId: string,
  ): Promise<number> {
    const others = await this.findElsewhere(channel, externalId, tenantId);
    const model = (
      channel === 'instagram' ? this.igModel : this.msModel
    ) as Model<InstagramAccount | MessengerAccount>;
    for (const o of others) {
      await model
        .updateOne(
          { _id: o._id as Types.ObjectId },
          {
            $set: { active: false, isDefault: false },
            $unset: { pageAccessToken: 1 },
          },
        )
        .exec();
      await this.markNeedsReconnect(
        channel,
        String(o._id),
        'La cuenta se conectó en otra empresa de Maya y se desactivó aquí.',
      );
    }
    return others.length;
  }

  /**
   * Marca la cuenta como "Reconectar" y avisa a los admin de la empresa una sola
   * vez por incidente. Nunca lanza.
   */
  async markNeedsReconnect(
    channel: HealthChannel,
    accountId: string,
    error: string,
  ): Promise<void> {
    try {
      const model = (
        channel === 'instagram' ? this.igModel : this.msModel
      ) as Model<InstagramAccount | MessengerAccount>;
      const acc = await model.findById(accountId).exec();
      if (!acc) return;
      const firstTime =
        acc.health !== 'needs_reconnect' || !acc.healthNotifiedAt;
      acc.health = 'needs_reconnect';
      acc.lastError = error.slice(0, 500);
      acc.lastErrorAt = new Date();
      if (firstTime) acc.healthNotifiedAt = new Date();
      await acc.save();
      if (firstTime) await this.notify(channel, acc, error);
    } catch (err) {
      this.logger.error(
        `No se pudo marcar la cuenta ${accountId}: ${String(err)}`,
      );
    }
  }

  private async notify(
    channel: HealthChannel,
    acc: InstagramAccount | MessengerAccount,
    error: string,
  ): Promise<void> {
    const name = channel === 'instagram' ? 'Instagram' : 'Facebook Messenger';
    const title = `Reconecta tu ${name}`;
    const body = `La cuenta "${acc.label}" dejó de tener acceso. Mientras no la reconectes no recibirás ni enviarás mensajes por ella.`;
    const tenantId = String(acc.tenantId);
    await this.push
      ?.sendToTenant(tenantId, {
        title,
        body,
        url: '/settings',
        tag: `health-${String(acc._id)}`,
      })
      .catch(() => 0);
    if (!this.mail) return;
    const admins = await this.userModel
      .find({
        tenantId: new Types.ObjectId(tenantId),
        role: 'TENANT_ADMIN',
        isActive: { $ne: false },
      })
      .select('email')
      .lean()
      .exec();
    const site = process.env.FRONTEND_URL || 'https://mayacrm.site';
    for (const a of admins) {
      await this.mail
        .sendHtml({
          to: a.email,
          subject: `${title} en Maya CRM`,
          html: `<p>${body}</p><p>Motivo: ${escapeHtml(error)}</p><p><a href="${site}/settings">Abrir Configuración y reconectar</a></p>`,
          text: `${body}\nMotivo: ${error}\nReconecta en ${site}/settings`,
        })
        .catch((err) =>
          this.logger.warn(`No se pudo avisar por correo: ${String(err)}`),
        );
    }
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
