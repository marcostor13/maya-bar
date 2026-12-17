import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { randomBytes } from 'crypto';
import { Model } from 'mongoose';
import { InstagramAccount } from '../instagram-accounts/instagram-account.schema';
import { MessengerAccount } from '../messenger-accounts/messenger-account.schema';
import { MetaDataDeletion } from './meta-data-deletion.schema';
import { MetaTokenHealthService } from './meta-token-health.service';

export type MetaPlatform = 'instagram' | 'facebook';

/**
 * Desautorización y borrado de datos que exige Meta (HU117). Meta llama a
 * estas rutas cuando alguien quita el acceso de Maya desde Instagram o
 * Facebook, o pide borrar sus datos.
 */
@Injectable()
export class MetaComplianceService {
  private readonly logger = new Logger(MetaComplianceService.name);

  constructor(
    @InjectModel(InstagramAccount.name)
    private igModel: Model<InstagramAccount>,
    @InjectModel(MessengerAccount.name)
    private msModel: Model<MessengerAccount>,
    @InjectModel(MetaDataDeletion.name)
    private deletions: Model<MetaDataDeletion>,
    private health: MetaTokenHealthService,
    private config: ConfigService,
  ) {}

  /**
   * Desactiva en todas las empresas las cuentas de ese usuario de Meta, borra
   * sus tokens y avisa a los admin. Devuelve cuántas cuentas tocó.
   */
  async deauthorize(
    platform: MetaPlatform,
    metaUserId: string,
    opts: { forgetProfile?: boolean } = {},
  ): Promise<number> {
    const channel = platform === 'instagram' ? 'instagram' : 'messenger';
    const model = (
      platform === 'instagram' ? this.igModel : this.msModel
    ) as Model<InstagramAccount | MessengerAccount>;
    const filter =
      platform === 'instagram'
        ? {
            $or: [
              { oauthUserId: metaUserId },
              { igBusinessAccountId: metaUserId },
            ],
          }
        : { oauthUserId: metaUserId };
    const accounts = await model.find(filter).select('_id').exec();
    const reason =
      platform === 'instagram'
        ? 'Se quitó el acceso de Maya desde Instagram.'
        : 'Se quitó el acceso de Maya desde Facebook.';
    for (const acc of accounts) {
      const unset: Record<string, 1> = { pageAccessToken: 1 };
      const set: Record<string, unknown> = { active: false };
      if (opts.forgetProfile) {
        unset.username = 1;
        if (platform === 'facebook') unset.pageName = 1;
        // El nombre visible se formó con el @usuario o el nombre de la Página.
        set.label = 'Cuenta desconectada';
      }
      await model
        .updateOne({ _id: acc._id }, { $set: set, $unset: unset })
        .exec();
      await this.health.markNeedsReconnect(channel, String(acc._id), reason);
    }
    this.logger.log(
      `Meta ${platform}: acceso quitado por un usuario; ${accounts.length} cuenta(s) desactivada(s).`,
    );
    return accounts.length;
  }

  /** Borra tokens y datos de perfil y deja constancia con un código consultable. */
  async requestDeletion(
    platform: MetaPlatform,
    metaUserId: string,
  ): Promise<{ url: string; confirmation_code: string }> {
    const base = (
      this.config.get<string>('PUBLIC_API_URL') || 'https://api.mayacrm.site'
    ).replace(/\/+$/, '');
    // Meta puede repetir el aviso: el mismo pedido del día devuelve el mismo código.
    const recent = await this.deletions
      .findOne({
        platform,
        metaUserId,
        createdAt: { $gte: new Date(Date.now() - 24 * 3600_000) },
      })
      .exec();
    if (recent)
      return {
        url: `/meta/data-deletion/${recent.confirmationCode}`,
        confirmation_code: recent.confirmationCode,
      };
    const accounts = await this.deauthorize(platform, metaUserId, {
      forgetProfile: true,
    });
    const code = randomBytes(9).toString('base64url');
    await this.deletions.create({
      confirmationCode: code,
      platform,
      metaUserId,
      status: 'completed',
      accounts,
    });
    return {
      url: `${base}/meta/data-deletion/${code}`,
      confirmation_code: code,
    };
  }

  async status(code: string): Promise<MetaDataDeletion | null> {
    if (!/^[\w-]{6,40}$/.test(code)) return null;
    return this.deletions.findOne({ confirmationCode: code }).exec();
  }
}
