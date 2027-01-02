import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Conversation } from '../conversations/conversation.schema';
import { Lead } from '../leads/lead.schema';
import { LeadStageEntry } from '../leads/lead-stage.schema';
import { LEAD_STAGES } from '../leads/lead-stages.catalog';
import { ConversionEvent } from '../conversions/conversion-event.schema';
import { AdSale } from '../store/ad-sale.schema';

export const ADS_RESULTS_DAYS = [7, 30, 90] as const;

/** Canales que pueden venir de un anuncio de Meta (HU121). */
export const AD_CHANNELS = ['whatsapp', 'instagram', 'messenger'] as const;
export type AdChannel = (typeof AD_CHANNELS)[number];

export interface AdResultRow {
  adId: string;
  name: string;
  /** Canales por los que entraron los chats de ese anuncio (HU121). */
  channels: string[];
  chats: number;
  qualified: number;
  sales: number;
  amount: number;
  sentToMeta: number;
  /**
   * Pedidos pagados en la tienda por enlaces del agente (HU154). Van aparte de
   * `sales`: la misma venta puede estar también ganada en el embudo.
   */
  storeOrders: number;
  storeAmounts: MoneyAmount[];
}

export interface MoneyAmount {
  currency: string;
  amount: number;
}

export interface AdsResults {
  days: number;
  rows: AdResultRow[];
  totals: Omit<AdResultRow, 'adId' | 'name' | 'channels'>;
}

type StageLite = { key: string; order: number; outcome?: string };

/**
 * Resultados por anuncio de Click-to-WhatsApp (HU114): qué pasó con los
 * chats que trajo cada anuncio. Solo lectura y siempre dentro del tenant.
 */
@Injectable()
export class AdsResultsService {
  constructor(
    @InjectModel(Conversation.name) private convModel: Model<Conversation>,
    @InjectModel(Lead.name) private leadModel: Model<Lead>,
    @InjectModel(LeadStageEntry.name)
    private stageModel: Model<LeadStageEntry>,
    @InjectModel(ConversionEvent.name)
    private eventModel: Model<ConversionEvent>,
    @InjectModel(AdSale.name) private saleModel: Model<AdSale>,
  ) {}

  async summary(
    tenantId: string,
    rawDays?: unknown,
    rawChannel?: unknown,
  ): Promise<AdsResults> {
    const days = normalizeDays(rawDays);
    const channel = AD_CHANNELS.includes(rawChannel as AdChannel)
      ? (rawChannel as AdChannel)
      : undefined;
    const tid = new Types.ObjectId(tenantId);
    const since = new Date(Date.now() - days * 86_400_000);

    const ads = await this.convModel
      .aggregate<{
        _id: string;
        name: string;
        chats: number;
        customerIds: Types.ObjectId[];
        channels: string[];
      }>([
        {
          $match: {
            tenantId: tid,
            'campaign.kind': 'ad',
            'campaign.at': { $gte: since },
            ...(channel ? { channel } : {}),
          },
        },
        { $sort: { 'campaign.at': -1 } },
        {
          $group: {
            _id: '$campaign.id',
            name: { $first: '$campaign.name' },
            chats: { $sum: 1 },
            customerIds: { $addToSet: '$customerId' },
            channels: { $addToSet: '$channel' },
          },
        },
      ])
      .exec();
    const storeSales = await this.saleModel
      .aggregate<{
        _id: { adId: string; currency: string };
        orders: number;
        amount: number;
        channels: (string | null)[];
      }>([
        {
          $match: {
            tenantId: tid,
            orderedAt: { $gte: since },
            ...(channel ? { channel } : {}),
          },
        },
        {
          $group: {
            _id: { adId: '$adId', currency: '$currency' },
            orders: { $sum: 1 },
            amount: { $sum: '$amount' },
            channels: { $addToSet: '$channel' },
          },
        },
      ])
      .exec();
    // Un cliente que ya tenía chat puede comprar por otro anuncio: ese anuncio
    // también lleva fila, aunque no haya abierto ningún chat nuevo.
    for (const s of storeSales)
      if (!ads.some((a) => String(a._id) === s._id.adId))
        ads.push({
          _id: s._id.adId,
          name: await this.adName(tid, s._id.adId),
          chats: 0,
          customerIds: [],
          channels: s.channels.filter((c): c is string => !!c),
        });
    if (!ads.length) return { days, rows: [], totals: emptyTotals() };

    const allCustomers = ads.flatMap((a) => a.customerIds.filter(Boolean));
    const adIds = ads.map((a) => String(a._id));
    const [leads, stages, events] = await Promise.all([
      allCustomers.length
        ? this.leadModel
            .find({ tenantId: tid, customerId: { $in: allCustomers } })
            .select('customerId stage status value')
            .lean()
            .exec()
        : Promise.resolve([]),
      this.stageModel
        .find({ tenantId: tid })
        .select('key order outcome')
        .lean()
        .exec(),
      this.eventModel
        .find({
          tenantId: tid,
          adId: { $in: adIds },
          occurredAt: { $gte: since },
          $or: [
            { refType: 'checkout' },
            { destination: 'meta', status: 'sent' },
          ],
        })
        .select('adId refType refId destination status value')
        .lean()
        .exec(),
    ]);

    const isQualified = qualifiedTest(
      (stages as StageLite[]).length ? stages : LEAD_STAGES,
    );
    const byCustomer = new Map<
      string,
      { stage: string; status: string; value: number }[]
    >();
    for (const l of leads as unknown as {
      customerId: Types.ObjectId;
      stage: string;
      status: string;
      value?: number;
    }[]) {
      const key = String(l.customerId);
      const list = byCustomer.get(key) ?? [];
      list.push({ stage: l.stage, status: l.status, value: l.value ?? 0 });
      byCustomer.set(key, list);
    }

    const rows: AdResultRow[] = ads.map((ad) => {
      const row: AdResultRow = {
        adId: String(ad._id),
        name: ad.name || `Anuncio ${ad._id}`,
        channels: [...(ad.channels ?? [])].sort(),
        chats: ad.chats,
        qualified: 0,
        sales: 0,
        amount: 0,
        sentToMeta: 0,
        storeOrders: 0,
        storeAmounts: [],
      };
      for (const cid of ad.customerIds.filter(Boolean)) {
        const list = byCustomer.get(String(cid)) ?? [];
        const won = list.filter((l) => l.status === 'won');
        if (won.length || list.some((l) => isQualified(l))) row.qualified += 1;
        if (won.length) {
          row.sales += 1;
          row.amount += won.reduce(
            (s, l) => s + (l.value > 0 ? l.value : 0),
            0,
          );
        }
      }
      return row;
    });

    const rowById = new Map(rows.map((r) => [r.adId, r]));
    const checkoutSeen = new Set<string>();
    for (const e of events as unknown as {
      adId: string;
      refType: string;
      refId: string;
      destination?: string;
      status: string;
      value?: number;
    }[]) {
      const row = rowById.get(String(e.adId));
      if (!row) continue;
      if (e.destination === 'meta' && e.status === 'sent') row.sentToMeta += 1;
      // Una compra del checkout se guarda una vez por destino: contarla una sola.
      if (e.refType === 'checkout' && !checkoutSeen.has(e.refId)) {
        checkoutSeen.add(e.refId);
        row.sales += 1;
        row.amount += e.value ?? 0;
      }
    }

    for (const s of storeSales) {
      const row = rowById.get(s._id.adId);
      if (!row) continue;
      row.storeOrders += s.orders;
      addMoney(row.storeAmounts, s._id.currency, s.amount);
    }

    for (const r of rows) r.amount = Math.round(r.amount * 100) / 100;
    rows.sort(
      (a, b) =>
        b.sales + b.storeOrders - (a.sales + a.storeOrders) ||
        b.amount - a.amount ||
        b.chats - a.chats,
    );
    const totals = rows.reduce((t, r) => {
      t.chats += r.chats;
      t.qualified += r.qualified;
      t.sales += r.sales;
      t.amount = Math.round((t.amount + r.amount) * 100) / 100;
      t.sentToMeta += r.sentToMeta;
      t.storeOrders += r.storeOrders;
      for (const m of r.storeAmounts)
        addMoney(t.storeAmounts, m.currency, m.amount);
      return t;
    }, emptyTotals());
    return { days, rows, totals };
  }

  private async adName(tenantId: Types.ObjectId, adId: string) {
    const conv = await this.convModel
      .findOne({
        tenantId,
        'lastAdReferral.adId': adId,
        'lastAdReferral.headline': { $type: 'string' },
      })
      .select('lastAdReferral.headline')
      .lean()
      .exec();
    return conv?.lastAdReferral?.headline ?? '';
  }
}

function addMoney(list: MoneyAmount[], currency: string, amount: number) {
  const found = list.find((m) => m.currency === currency);
  if (!found) list.push({ currency, amount: Math.round(amount * 100) / 100 });
  else found.amount = Math.round((found.amount + amount) * 100) / 100;
}

export function normalizeDays(raw: unknown): number {
  const n = Number(raw);
  return (ADS_RESULTS_DAYS as readonly number[]).includes(n) ? n : 30;
}

function emptyTotals(): AdsResults['totals'] {
  return {
    chats: 0,
    qualified: 0,
    sales: 0,
    amount: 0,
    sentToMeta: 0,
    storeOrders: 0,
    storeAmounts: [],
  };
}

/**
 * Calificado = en la etapa "calificado" del embudo o más adelante, sin estar
 * perdido. Sin etapa con esa clave, la tercera etapa abierta hace de umbral.
 */
function qualifiedTest(stages: readonly StageLite[]) {
  const order = new Map(stages.map((s) => [s.key, s.order]));
  const open = stages
    .filter((s) => !s.outcome)
    .sort((a, b) => a.order - b.order);
  const threshold =
    order.get('qualified') ??
    open[2]?.order ??
    open[open.length - 1]?.order ??
    0;
  return (l: { stage: string; status: string }) =>
    l.status === 'open' && (order.get(l.stage) ?? -1) >= threshold;
}
