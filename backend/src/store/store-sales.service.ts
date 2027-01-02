import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Cron } from '@nestjs/schedule';
import { Model, Types } from 'mongoose';
import { Conversation } from '../conversations/conversation.schema';
import { ConversionEvent } from '../conversions/conversion-event.schema';
import { ConversionsService } from '../conversions/conversions.service';
import { AGENT_UTM_SOURCE, hostKey } from '../shared/ad-link';
import { samePhone } from '../shared/phone';
import { AdSale } from './ad-sale.schema';
import { WooConnection } from './woo-connection.schema';
import { WooConnectionService, type WooOrder } from './woo-connection.service';

const DAY_MS = 86_400_000;
const FIRST_SYNC_MS = 30 * DAY_MS;
/** Se relee un poco de lo anterior: el reloj de la tienda puede ir distinto. */
const OVERLAP_MS = 10 * 60_000;
/** Con varias copias del servidor, solo una lee cada tienda por vuelta. */
const CLAIM_MS = 25 * 60_000;
const PAID = ['processing', 'completed'];
const UNDONE = ['cancelled', 'refunded', 'failed', 'trash'];

export interface OrderAd {
  adId: string;
  channel?: string;
}

/** Anuncio que la tienda anotó en el pedido, si vino de un enlace del agente. */
export function adOfOrder(o: Pick<WooOrder, 'meta_data'>): OrderAd | null {
  const meta = (k: string) => {
    const v = o.meta_data?.find(
      (m) => m.key === `_wc_order_attribution_${k}`,
    )?.value;
    return typeof v === 'string' ? v.trim() : '';
  };
  const adId = meta('utm_content');
  if (meta('utm_source') !== AGENT_UTM_SOURCE || !/^\d{1,32}$/.test(adId))
    return null;
  return { adId, channel: meta('utm_medium').slice(0, 20) || undefined };
}

/**
 * Trae de la tienda los pedidos que originó un anuncio (HU154), para verlos en
 * «Resultados por anuncio» y avisar la compra a Meta si la empresa lo activó.
 */
@Injectable()
export class StoreSalesService {
  private readonly logger = new Logger(StoreSalesService.name);
  private running = false;

  constructor(
    @InjectModel(WooConnection.name) private conns: Model<WooConnection>,
    @InjectModel(AdSale.name) private sales: Model<AdSale>,
    @InjectModel(Conversation.name) private convs: Model<Conversation>,
    @InjectModel(ConversionEvent.name) private events: Model<ConversionEvent>,
    private woo: WooConnectionService,
    private conversions: ConversionsService,
  ) {}

  @Cron('7,37 * * * *')
  async syncAll(now = new Date()): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const due = {
        consumerKey: { $type: 'string' as const },
        $or: [
          { salesClaimedAt: { $exists: false } },
          { salesClaimedAt: { $lt: new Date(now.getTime() - CLAIM_MS) } },
        ],
      };
      const list = await this.conns.find(due, { _id: 1 }).lean().exec();
      for (const { _id } of list) {
        const conn = await this.conns
          .findOneAndUpdate(
            { ...due, _id },
            { $set: { salesClaimedAt: now } },
            { returnDocument: 'after' },
          )
          .lean()
          .exec();
        if (!conn) continue;
        await this.sync(conn, now).catch((err: Error) =>
          this.logger.warn(
            `Ventas de la tienda de ${String(conn.tenantId)}: ${err.message}`,
          ),
        );
      }
    } finally {
      this.running = false;
    }
  }

  async sync(
    conn: Pick<
      WooConnection,
      | 'tenantId'
      | 'storeUrl'
      | 'consumerKey'
      | 'consumerSecret'
      | 'lastError'
      | 'salesSyncedTo'
    >,
    now = new Date(),
  ): Promise<number> {
    const since = conn.salesSyncedTo
      ? new Date(new Date(conn.salesSyncedTo).getTime() - OVERLAP_MS)
      : new Date(now.getTime() - FIRST_SYNC_MS);
    const store = hostKey(new URL(conn.storeUrl ?? '').hostname);
    let n = 0;
    for (const o of await this.woo.ordersSince(conn, since))
      if (await this.apply(conn.tenantId, store, o)) n++;
    // Solo si sigue siendo la misma tienda: pudo cambiarse mientras se leía.
    await this.conns
      .updateOne(
        { tenantId: conn.tenantId, storeUrl: conn.storeUrl },
        { $set: { salesSyncedTo: now } },
      )
      .exec();
    return n;
  }

  private async apply(
    tenantId: Types.ObjectId,
    store: string,
    o: WooOrder,
  ): Promise<boolean> {
    const key = { tenantId, store, orderId: String(o.id) };
    if (UNDONE.includes(o.status)) {
      await this.sales.deleteOne(key).exec();
      return false;
    }
    if (!PAID.includes(o.status)) return false;
    const ad = adOfOrder(o);
    const amount = Number(o.total);
    if (!ad || !(amount > 0) || !o.date_created_gmt) return false;
    const currency = (o.currency || 'PEN').toUpperCase().slice(0, 3);
    const orderedAt = new Date(`${o.date_created_gmt}Z`);
    await this.sales
      .updateOne(
        key,
        { $set: { ...ad, amount, currency, orderedAt } },
        { upsert: true },
      )
      .exec();
    await this.notifyMeta(key, o, ad.adId, amount, currency, orderedAt);
    return true;
  }

  /**
   * Compra para Meta: necesita el clic del anuncio, que está en el chat y nunca
   * viaja en el enlace. Se encuentra por el anuncio y el teléfono del pedido.
   */
  private async notifyMeta(
    key: { tenantId: Types.ObjectId; store: string; orderId: string },
    o: WooOrder,
    adId: string,
    value: number,
    currency: string,
    occurredAt: Date,
  ): Promise<void> {
    const { tenantId } = key;
    // Meta rechaza lo que pasó hace más de 7 días.
    if (Date.now() - occurredAt.getTime() > 7 * DAY_MS) return;
    if (!(await this.conversions.metaEnabled(tenantId))) return;
    const ref = {
      tenantId,
      refType: 'store_order' as const,
      refId: `${key.store}:${key.orderId}`,
    };
    if (await this.events.exists(ref).exec()) return;
    const chats = await this.convs
      .find({
        tenantId,
        channel: 'whatsapp',
        $or: [{ 'lastAdReferral.adId': adId }, { 'adReferral.adId': adId }],
      })
      .select('contact accountId adReferral lastAdReferral')
      .lean()
      .exec();
    const chat = chats.find((c) => samePhone(c.contact, o.billing?.phone));
    const referral = [chat?.lastAdReferral, chat?.adReferral].find(
      (r) => r?.adId === adId && !!r.ctwaClid,
    );
    if (!chat || !referral) return;
    await this.conversions.report({
      ...ref,
      event: 'purchase',
      value,
      currency,
      occurredAt,
      referral,
      phone: chat.contact,
      waAccountId: chat.accountId,
      destinations: ['meta'],
    });
  }
}
