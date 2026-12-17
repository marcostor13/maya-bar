import {
  BadRequestException,
  Controller,
  Get,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { assertRole, MANAGE_ROLES, type AuthReq } from '../auth/permissions';
import { InstagramAccount } from '../instagram-accounts/instagram-account.schema';
import { MessengerAccount } from '../messenger-accounts/messenger-account.schema';
import { WhatsAppAccount } from '../whatsapp-accounts/whatsapp-account.schema';
import { Conversation } from '../conversations/conversation.schema';
import { Message } from '../conversations/message.schema';

const CHANNELS = ['whatsapp', 'instagram', 'messenger'] as const;
type Channel = (typeof CHANNELS)[number];

/**
 * Resumen de canales para Configuración y el asistente de conexión (HU118):
 * estado de cada cuenta y la última actividad, sin pulsar nada.
 */
@Controller('channels')
@UseGuards(JwtAuthGuard)
export class ChannelsController {
  constructor(
    @InjectModel(InstagramAccount.name) private ig: Model<InstagramAccount>,
    @InjectModel(MessengerAccount.name) private ms: Model<MessengerAccount>,
    @InjectModel(WhatsAppAccount.name) private wa: Model<WhatsAppAccount>,
    @InjectModel(Conversation.name) private convs: Model<Conversation>,
    @InjectModel(Message.name) private msgs: Model<Message>,
  ) {}

  @Get('overview')
  async overview(@Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    const tid = new Types.ObjectId(req.user.tenantId);
    const fields =
      'label username pageName phoneNumber active health lastError tokenExpiresAt';
    const [wa, ig, ms] = await Promise.all([
      this.wa.find({ tenantId: tid }).select(fields).lean().exec(),
      this.ig.find({ tenantId: tid }).select(fields).lean().exec(),
      this.ms.find({ tenantId: tid }).select(fields).lean().exec(),
    ]);
    const last = await this.convs
      .aggregate<{
        _id: Channel;
        at: Date;
      }>([
        { $match: { tenantId: tid, channel: { $in: [...CHANNELS] } } },
        { $group: { _id: '$channel', at: { $max: '$lastMessageAt' } } },
      ])
      .exec();
    const lastAt = new Map(last.map((l) => [l._id, l.at]));
    const pack = (channel: Channel, rows: Record<string, unknown>[]) => ({
      channel,
      lastActivityAt: lastAt.get(channel) ?? null,
      accounts: rows.map((r) => ({
        _id: String(r._id),
        label: r.label,
        handle: r.username ?? r.pageName ?? r.phoneNumber ?? null,
        active: r.active !== false,
        health: (r.health as string) ?? 'ok',
        lastError: r.lastError ?? null,
        tokenExpiresAt: r.tokenExpiresAt ?? null,
      })),
    });
    return [
      pack('whatsapp', wa as never),
      pack('instagram', ig as never),
      pack('messenger', ms as never),
    ];
  }

  /**
   * Primer mensaje entrante a una cuenta desde `since` (asistente, paso 3):
   * el frontend pregunta cada pocos segundos hasta que llega.
   */
  @Get('first-message')
  async firstMessage(
    @Request() req: AuthReq,
    @Query('channel') channel: string,
    @Query('accountId') accountId: string,
    @Query('since') since: string,
  ) {
    assertRole(req.user.role, MANAGE_ROLES);
    const from = new Date(since);
    if (
      !CHANNELS.includes(channel as Channel) ||
      !Types.ObjectId.isValid(accountId) ||
      Number.isNaN(from.getTime())
    )
      throw new BadRequestException('Parámetros inválidos');
    const convs = await this.convs
      .find({
        tenantId: new Types.ObjectId(req.user.tenantId),
        channel: channel,
        accountId: new Types.ObjectId(accountId),
        lastMessageAt: { $gte: from },
      } as Record<string, unknown>)
      .select('_id contactName contact')
      .limit(20)
      .lean()
      .exec();
    if (!convs.length) return { received: false };
    const msg = await this.msgs
      .findOne({
        conversationId: { $in: convs.map((c) => c._id) },
        direction: 'in',
        at: { $gte: from },
      })
      .sort({ at: 1 })
      .select('conversationId')
      .lean()
      .exec();
    if (!msg) return { received: false };
    const conv = convs.find(
      (c) => String(c._id) === String(msg.conversationId),
    );
    return {
      received: true,
      conversationId: String(msg.conversationId),
      contactName: conv?.contactName ?? null,
    };
  }
}
