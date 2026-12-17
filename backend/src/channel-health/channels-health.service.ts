import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { InstagramAccount } from '../instagram-accounts/instagram-account.schema';
import { MessengerAccount } from '../messenger-accounts/messenger-account.schema';
import { WhatsAppAccount } from '../whatsapp-accounts/whatsapp-account.schema';
import { Conversation } from '../conversations/conversation.schema';
import { Message } from '../conversations/message.schema';
import { Tenant } from '../tenants/tenant.schema';

/** Horas sin recibir a partir de las que una cuenta con tráfico se marca. */
export const STALE_HOURS = 48;
const DAY_MS = 86_400_000;

export interface ChannelHealthRow {
  channel: 'whatsapp' | 'instagram' | 'messenger';
  accountId: string;
  tenantId: string;
  tenantName: string;
  label: string;
  handle: string | null;
  active: boolean;
  health: string;
  lastError: string | null;
  conversations: number;
  lastInboundAt: Date | null;
  lastSentAt: Date | null;
  failed24h: number;
  /** Activa, con chats y sin recibir nada en más de 48 h. */
  stale: boolean;
}

export interface ChannelsHealthReport {
  generatedAt: Date;
  staleHours: number;
  /** Qué secretos de Meta tiene el servidor: sin ellos se rechazan los webhooks. */
  server: {
    instagramAppSecret: boolean;
    facebookAppSecret: boolean;
    instagramAppId: boolean;
    facebookAppId: boolean;
  };
  rows: ChannelHealthRow[];
}

type AccountLite = {
  _id: Types.ObjectId;
  tenantId: Types.ObjectId;
  label?: string;
  username?: string;
  pageName?: string;
  phoneNumber?: string;
  active?: boolean;
  health?: string;
  lastError?: string;
};

/**
 * Salud de todas las cuentas de canales de la plataforma (HU123): último
 * mensaje recibido, último envío correcto y fallos de las últimas 24 h, para
 * enterarse de que un canal dejó de recibir antes que el cliente.
 */
@Injectable()
export class ChannelsHealthService {
  constructor(
    @InjectModel(InstagramAccount.name) private ig: Model<InstagramAccount>,
    @InjectModel(MessengerAccount.name) private ms: Model<MessengerAccount>,
    @InjectModel(WhatsAppAccount.name) private wa: Model<WhatsAppAccount>,
    @InjectModel(Conversation.name) private convs: Model<Conversation>,
    @InjectModel(Message.name) private msgs: Model<Message>,
    @InjectModel(Tenant.name) private tenants: Model<Tenant>,
    private config: ConfigService,
  ) {}

  async report(now = new Date()): Promise<ChannelsHealthReport> {
    const fields =
      'tenantId label username pageName phoneNumber active health lastError';
    const [wa, ig, ms] = await Promise.all([
      this.wa.find().select(fields).lean<AccountLite[]>().exec(),
      this.ig.find().select(fields).lean<AccountLite[]>().exec(),
      this.ms.find().select(fields).lean<AccountLite[]>().exec(),
    ]);
    const all = [
      ...wa.map((a) => ({ channel: 'whatsapp' as const, a })),
      ...ig.map((a) => ({ channel: 'instagram' as const, a })),
      ...ms.map((a) => ({ channel: 'messenger' as const, a })),
    ];
    const ids = all.map(({ a }) => a._id);
    const since30 = new Date(now.getTime() - 30 * DAY_MS);
    const since24 = new Date(now.getTime() - DAY_MS);

    const [convCounts, activity, tenants] = await Promise.all([
      this.convs
        .aggregate<{
          _id: Types.ObjectId;
          n: number;
        }>([
          { $match: { accountId: { $in: ids } } },
          { $group: { _id: '$accountId', n: { $sum: 1 } } },
        ])
        .exec(),
      this.activity(ids, since30, since24),
      this.tenants
        .find({
          _id: {
            $in: [...new Set(all.map(({ a }) => String(a.tenantId)))].map(
              (id) => new Types.ObjectId(id),
            ),
          },
        })
        .select('name')
        .lean<{ _id: Types.ObjectId; name?: string }[]>()
        .exec(),
    ]);
    const countOf = new Map(convCounts.map((c) => [String(c._id), c.n]));
    const actOf = new Map(activity.map((c) => [String(c._id), c]));
    const nameOf = new Map(tenants.map((t) => [String(t._id), t.name ?? '']));

    const rows: ChannelHealthRow[] = all.map(({ channel, a }) => {
      const id = String(a._id);
      const act = actOf.get(id);
      const conversations = countOf.get(id) ?? 0;
      const lastInboundAt = act?.lastIn ?? null;
      const active = a.active !== false;
      const stale =
        active &&
        conversations > 0 &&
        (!lastInboundAt ||
          now.getTime() - new Date(lastInboundAt).getTime() >
            STALE_HOURS * 3600_000);
      return {
        channel,
        accountId: id,
        tenantId: String(a.tenantId),
        tenantName: nameOf.get(String(a.tenantId)) ?? '',
        label: a.label ?? '',
        handle: a.username ?? a.pageName ?? a.phoneNumber ?? null,
        active,
        health: a.health ?? 'ok',
        lastError: a.lastError ?? null,
        conversations,
        lastInboundAt,
        lastSentAt: act?.lastOk ?? null,
        failed24h: act?.failed ?? 0,
        stale,
      };
    });
    // Primero lo que hay que mirar: sin recibir, reconectar, con fallos.
    const weight = (r: ChannelHealthRow) =>
      (r.stale ? 4 : 0) +
      (r.health !== 'ok' ? 2 : 0) +
      (r.failed24h > 0 ? 1 : 0);
    rows.sort(
      (x, y) =>
        weight(y) - weight(x) || x.tenantName.localeCompare(y.tenantName),
    );

    return {
      generatedAt: now,
      staleHours: STALE_HOURS,
      server: {
        instagramAppSecret: !!this.config.get<string>('INSTAGRAM_APP_SECRET'),
        facebookAppSecret: !!this.config.get<string>('FACEBOOK_APP_SECRET'),
        instagramAppId: !!this.config.get<string>('INSTAGRAM_APP_ID'),
        facebookAppId: !!this.config.get<string>('FACEBOOK_APP_ID'),
      },
      rows,
    };
  }

  /** Último recibido, último envío correcto y fallos de 24 h, por cuenta. */
  private activity(ids: Types.ObjectId[], since30: Date, since24: Date) {
    if (!ids.length) return Promise.resolve([]);
    return this.msgs
      .aggregate<{
        _id: Types.ObjectId;
        lastIn: Date | null;
        lastOk: Date | null;
        failed: number;
      }>([
        { $match: { at: { $gte: since30 } } },
        {
          $group: {
            _id: '$conversationId',
            lastIn: {
              $max: { $cond: [{ $eq: ['$direction', 'in'] }, '$at', null] },
            },
            lastOk: {
              $max: {
                $cond: [
                  {
                    $and: [
                      { $eq: ['$direction', 'out'] },
                      { $in: ['$status', ['sent', 'delivered', 'read']] },
                    ],
                  },
                  '$at',
                  null,
                ],
              },
            },
            failed: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ['$status', 'failed'] },
                      { $gte: ['$at', since24] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
        {
          $lookup: {
            from: this.convs.collection.name,
            localField: '_id',
            foreignField: '_id',
            as: 'c',
          },
        },
        { $unwind: '$c' },
        { $match: { 'c.accountId': { $in: ids } } },
        {
          $group: {
            _id: '$c.accountId',
            lastIn: { $max: '$lastIn' },
            lastOk: { $max: '$lastOk' },
            failed: { $sum: '$failed' },
          },
        },
      ])
      .exec();
  }
}
