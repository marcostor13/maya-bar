import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Cron } from '@nestjs/schedule';
import { createHash } from 'crypto';
import { Model, Types } from 'mongoose';
import {
  WhatsAppAccount,
  type MetaAudiencePrefs,
} from '../whatsapp-accounts/whatsapp-account.schema';
import { Customer } from '../customers/customer.schema';
import { Lead } from '../leads/lead.schema';
import { MetaApiError, MetaGraphClient } from '../shared/meta-graph.client';
import { phoneDigits } from '../shared/phone';

const GRAPH_VERSION = 'v23.0';
/** Máximo de filas por llamada a `/{audience}/users`. */
export const AUDIENCE_BATCH = 10_000;
const AUDIENCE_NAME = 'Compradores — Maya CRM';

export interface AdAccountOption {
  id: string;
  name: string;
  /** 1 = activa; el resto son estados de Meta (deshabilitada, en revisión…). */
  status: number;
}

/** Vista del público para la interfaz: sin token. */
export type MetaAudienceView = MetaAudiencePrefs | null;

/**
 * Público de compradores en Meta Ads (HU113). La API de conversiones solo
 * admite eventos de 7 días; este público le da a Meta todos los clientes que
 * compraron para crear similares o excluirlos. Solo salen hashes SHA-256 del
 * teléfono normalizado.
 */
@Injectable()
export class MetaAudienceService {
  private readonly logger = new Logger(MetaAudienceService.name);
  private syncing = false;

  constructor(
    @InjectModel(WhatsAppAccount.name)
    private waModel: Model<WhatsAppAccount>,
    @InjectModel(Customer.name)
    private customerModel: Model<Customer>,
    @InjectModel(Lead.name)
    private leadModel: Model<Lead>,
    private graph: MetaGraphClient,
  ) {}

  /** Cuentas publicitarias a las que llega el token del número. */
  async adAccounts(id: string, tenantId: string): Promise<AdAccountOption[]> {
    const account = await this.account(id, tenantId);
    const token = this.tokenOf(account);
    try {
      const res = await this.graph.get<{
        data?: {
          account_id?: string;
          name?: string;
          account_status?: number;
        }[];
      }>('/me/adaccounts', {
        accessToken: token,
        version: GRAPH_VERSION,
        params: { fields: 'name,account_id,account_status', limit: '100' },
      });
      return (res.data ?? [])
        .filter((a) => a.account_id)
        .map((a) => ({
          id: String(a.account_id),
          name: a.name || `Cuenta ${a.account_id}`,
          status: a.account_status ?? 0,
        }));
    } catch (err) {
      throw new BadRequestException(this.explain(err));
    }
  }

  /** Activa (creando el público y subiendo compradores) o apaga. */
  async configure(
    id: string,
    tenantId: string,
    dto: { enabled: boolean; adAccountId?: string },
  ): Promise<MetaAudienceView> {
    const account = await this.account(id, tenantId);
    const current = account.metaAudience;

    if (!dto.enabled) {
      if (!current) return null;
      await this.save(account, { ...current, enabled: false });
      return account.metaAudience ?? null;
    }

    const token = this.tokenOf(account);
    const adAccountId = (dto.adAccountId ?? current?.adAccountId ?? '').replace(
      /^act_/,
      '',
    );
    if (!adAccountId)
      throw new BadRequestException('Elige la cuenta publicitaria');

    const sameAccount = current?.adAccountId === adAccountId;
    let audienceId = sameAccount ? current?.audienceId : undefined;
    const adAccountName = sameAccount
      ? current?.adAccountName
      : (
          await this.adAccounts(id, tenantId).catch((): AdAccountOption[] => [])
        ).find((a) => a.id === adAccountId)?.name;

    if (!audienceId) {
      try {
        const created = await this.graph.post<{ id?: string }>(
          `/act_${adAccountId}/customaudiences`,
          {
            accessToken: token,
            version: GRAPH_VERSION,
            json: {
              name: AUDIENCE_NAME,
              subtype: 'CUSTOM',
              description:
                'Contactos con una venta registrada en Maya CRM (teléfono con hash).',
              customer_file_source: 'USER_PROVIDED_ONLY',
            },
          },
        );
        audienceId = created.id;
      } catch (err) {
        throw new BadRequestException(this.explain(err, adAccountId));
      }
      if (!audienceId)
        throw new BadRequestException('Meta no devolvió el público creado');
    }

    await this.save(account, {
      ...current,
      enabled: true,
      adAccountId,
      adAccountName,
      audienceId,
      lastError: undefined,
      lastErrorAt: undefined,
    });
    await this.sync(account);
    return account.metaAudience ?? null;
  }

  /** "Sincronizar ahora" desde la interfaz. */
  async syncNow(id: string, tenantId: string): Promise<MetaAudienceView> {
    const account = await this.account(id, tenantId);
    if (!account.metaAudience?.enabled || !account.metaAudience.audienceId)
      throw new BadRequestException('Activa primero el público de compradores');
    await this.sync(account);
    return account.metaAudience ?? null;
  }

  /** Cada día de madrugada: todas las cuentas con el público activo. */
  @Cron('0 30 4 * * *', { timeZone: 'America/Lima' })
  async syncAll(): Promise<void> {
    if (this.syncing) return;
    this.syncing = true;
    try {
      const accounts = await this.waModel
        .find({
          'metaAudience.enabled': true,
          'metaAudience.audienceId': { $exists: true },
          active: { $ne: false },
        })
        .exec();
      for (const account of accounts) await this.sync(account);
    } finally {
      this.syncing = false;
    }
  }

  /**
   * Sube los compradores. Nunca lanza: el error queda en la cuenta para que
   * el usuario lo vea y el cron siga con las demás.
   */
  async sync(account: WhatsAppAccount): Promise<void> {
    const prefs = account.metaAudience;
    if (!prefs?.enabled || !prefs.audienceId || !account.waAccessToken) return;
    try {
      const hashes = await this.buyerHashes(account.tenantId);
      for (let i = 0; i < hashes.length; i += AUDIENCE_BATCH) {
        await this.graph.post(`/${prefs.audienceId}/users`, {
          accessToken: account.waAccessToken,
          version: GRAPH_VERSION,
          json: {
            payload: {
              schema: 'PHONE_SHA256',
              data: hashes.slice(i, i + AUDIENCE_BATCH),
            },
          },
        });
      }
      await this.save(account, {
        ...prefs,
        uploaded: hashes.length,
        lastSyncAt: new Date(),
        lastError: undefined,
        lastErrorAt: undefined,
      });
      this.logger.log(
        `Público de compradores de la cuenta ${String(account._id)}: ${hashes.length} teléfonos subidos.`,
      );
    } catch (err) {
      const message = this.explain(err, prefs.adAccountId);
      await this.save(account, {
        ...prefs,
        lastError: message,
        lastErrorAt: new Date(),
      }).catch(() => undefined);
      this.logger.warn(
        `Público de compradores de la cuenta ${String(account._id)} falló: ${message}`,
      );
    }
  }

  /** SHA-256 de los teléfonos (dígitos con código de país) de quienes compraron. */
  async buyerHashes(tenantId: Types.ObjectId | string): Promise<string[]> {
    const tid = new Types.ObjectId(String(tenantId));
    const customerIds = await this.leadModel
      .distinct('customerId', { tenantId: tid, status: 'won' })
      .exec();
    if (!customerIds.length) return [];
    const customers = await this.customerModel
      .find({ tenantId: tid, _id: { $in: customerIds } })
      .select('phone')
      .lean()
      .exec();
    const hashes = new Set<string>();
    for (const c of customers as { phone?: string }[]) {
      const digits = phoneDigits(c.phone);
      if (digits) hashes.add(sha256(digits));
    }
    return [...hashes];
  }

  private async account(id: string, tenantId: string) {
    if (!Types.ObjectId.isValid(id))
      throw new NotFoundException('Cuenta de WhatsApp no encontrada');
    const account = await this.waModel
      .findOne({
        _id: new Types.ObjectId(id),
        tenantId: new Types.ObjectId(tenantId),
      })
      .exec();
    if (!account)
      throw new NotFoundException('Cuenta de WhatsApp no encontrada');
    return account;
  }

  private tokenOf(account: WhatsAppAccount): string {
    if (!account.waAccessToken)
      throw new BadRequestException(
        'Esta cuenta no tiene token. Conéctala con «Conectar con WhatsApp».',
      );
    return account.waAccessToken;
  }

  private async save(account: WhatsAppAccount, prefs: MetaAudiencePrefs) {
    account.metaAudience = prefs;
    account.markModified('metaAudience');
    await account.save();
  }

  /** Error de Meta traducido a algo que el usuario pueda arreglar. */
  private explain(err: unknown, adAccountId?: string): string {
    const detail = err instanceof MetaApiError ? err.message : String(err);
    if (/\b(terms|tos)\b|t[ée]rminos|\b2650\b/i.test(detail))
      return `Meta pide aceptar los términos de públicos personalizados: abre https://business.facebook.com/ads/manage/customaudiences/tos/?act=${adAccountId ?? ''} , acéptalos y vuelve a sincronizar.`;
    if (/permission|permiso|ads_management|\(#(10|200|294)\)/i.test(detail))
      return `Meta no da permiso sobre la cuenta publicitaria (${detail}). Vuelve a conectar el número con «Conectar con WhatsApp» con una persona que administre esa cuenta.`;
    return `Meta: ${detail}`;
  }
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}
