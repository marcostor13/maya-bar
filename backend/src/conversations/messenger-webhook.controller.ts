import {
  Controller,
  Get,
  Post,
  Query,
  Body,
  Logger,
  HttpCode,
  Headers,
  Req,
  UnauthorizedException,
  type RawBodyRequest,
} from '@nestjs/common';
import type { Request } from 'express';
import { ConfigService } from '@nestjs/config';
import { verifyMetaSignature } from '../shared/meta-signature';
import {
  LeadAdsService,
  type LeadgenValue,
} from '../lead-ads/lead-ads.service';
import { MessengerAccountsService } from '../messenger-accounts/messenger-accounts.service';
import { ConversationsService, InboundMessage } from './conversations.service';
import { MessageType } from './message.schema';

/**
 * Endpoint PÚBLICO (sin JWT) que recibe los mensajes entrantes de Messenger, los
 * archiva en la bandeja de entrada y dispara la respuesta del agente si el chat
 * está en automático.
 *
 * Meta permite UNA sola URL de webhook por app (no una por Página conectada) —
 * el payload trae `entry[].id` con el Page ID que recibió el mensaje, y con eso
 * se ubica la cuenta y el tenant correspondientes.
 *
 * Configura en Meta (App Dashboard → Messenger → Webhooks):
 *   URL:          {PUBLIC_API_URL}/messenger/webhook
 *   Verify token: MESSENGER_VERIFY_TOKEN (variable de entorno del backend)
 */
import { referralFromDm, type MetaDmReferral } from '../shared/ad-referral';
@Controller('messenger/webhook')
export class MessengerWebhookController {
  private readonly logger = new Logger(MessengerWebhookController.name);

  constructor(
    private accounts: MessengerAccountsService,
    private conversations: ConversationsService,
    private config: ConfigService,
    private leadAds: LeadAdsService,
  ) {}

  @Get()
  verify(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') token: string,
    @Query('hub.challenge') challenge: string,
  ) {
    const expected = this.config.get<string>('MESSENGER_VERIFY_TOKEN');
    if (mode === 'subscribe' && expected && token === expected)
      return challenge;
    return 'forbidden';
  }

  @Post()
  @HttpCode(200)
  inbound(
    @Body() body: unknown,
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-hub-signature-256') signature?: string,
  ) {
    const secret = this.config.get<string>('FACEBOOK_APP_SECRET');
    if (!secret) {
      this.logger.error(
        '[MS] Falta FACEBOOK_APP_SECRET: no se puede verificar la firma, webhook rechazado.',
      );
      throw new UnauthorizedException('Firma no verificable');
    }
    if (!verifyMetaSignature(req.rawBody, signature, secret)) {
      this.logger.warn('[MS] Webhook con firma inválida — descartado.');
      throw new UnauthorizedException('Firma inválida');
    }
    void this.handleInbound(body);
    return { received: true };
  }

  private async handleInbound(body: unknown) {
    const b = body as MsBody;
    if (b.object && b.object !== 'page') {
      this.logger.warn(
        `[MS] Payload ignorado: object="${b.object}" (esperaba "page")`,
      );
      return;
    }
    try {
      await this.handleLeadgen(b);
    } catch (err) {
      this.logger.error(`[MS] Error procesando leads: ${String(err)}`);
    }
    // Meta agrupa eventos: se procesan todos, cada uno aislado.
    for (const entry of b.entry ?? [])
      for (const event of entry.messaging ?? []) {
        try {
          await this.handleEvent(entry.id, event);
        } catch (err) {
          this.logger.error(`[MS] Error procesando el webhook: ${String(err)}`);
        }
      }
  }

  private async handleEvent(pageId: string | undefined, event: MsMessaging) {
    if (!pageId) return;
    // Anuncio o link m.me?ref= sin mensaje: el cliente ya tenía chat (HU121).
    if (!event.message && !event.postback && event.referral)
      return this.handleReferral(pageId, event);
    // Botón, "Empezar" o menú (postback): llega como lo que tocó el cliente (HU120).
    if (!event.message && event.postback)
      event.message = {
        mid: event.postback.mid,
        text: event.postback.title || event.postback.payload || '',
      };
    // Leído, entregado y reacciones (HU119): no traen mensaje.
    if (!event.message) return this.handleStatus(pageId, event);
    const message = event.message;
    if (message.is_deleted) return;

    // En un eco el remitente es la propia Página: quien importa es el destinatario.
    const isEcho = message.is_echo === true;
    // Eco de lo que envió la propia Maya: ya está archivado al enviarlo, y no
    // es una persona contestando (no debe apartar al agente).
    const ownAppId = this.config.get<string>('FACEBOOK_APP_ID');
    if (isEcho && ownAppId && String(message.app_id ?? '') === ownAppId) return;
    const contactId = isEcho ? event.recipient?.id : event.sender?.id;
    if (!contactId) return;

    const account = await this.accounts.findByPageId(pageId);
    if (!account) {
      this.logger.error(`[MS] No hay cuenta conectada con pageId="${pageId}".`);
      return;
    }
    if (!account.active) {
      this.logger.warn(
        `[MS] Cuenta ${String(account._id)} (${account.label}) inactiva — no se responde.`,
      );
      return;
    }

    await this.conversations.handleMessengerInbound(
      account,
      this.parse(contactId, event, isEcho),
    );
  }

  /** Referral suelto (`messaging_referrals`): atribuye el chat existente (HU121). */
  private async handleReferral(pageId: string, event: MsMessaging) {
    const contactId = event.sender?.id;
    const referral = referralFromDm(
      event.referral,
      event.timestamp ? new Date(event.timestamp) : undefined,
    );
    if (!contactId || !referral) return;
    const account = await this.accounts.findByPageId(pageId);
    if (!account) return;
    await this.conversations.applyDmReferral(
      'messenger',
      String(account.tenantId),
      String(account._id),
      contactId,
      referral,
    );
  }

  /** Leído (watermark), entregado (mids) y reacciones de Messenger (HU119). */
  private async handleStatus(pageId: string, event: MsMessaging) {
    if (event.delivery?.mids?.length) {
      await this.conversations.markDelivered(event.delivery.mids);
      return;
    }
    const contactId = event.sender?.id;
    if (!contactId || (!event.read && !event.reaction)) return;
    const account = await this.accounts.findByPageId(pageId);
    if (!account?.active) return;
    const accountId = String(account._id);
    if (event.read)
      await this.conversations.markOutboundRead(
        'messenger',
        accountId,
        contactId,
        {
          watermark: event.read.watermark,
        },
      );
    else if (event.reaction?.mid)
      await this.conversations.applyReaction(
        'messenger',
        accountId,
        contactId,
        event.reaction.mid,
        event.reaction.action === 'unreact'
          ? null
          : event.reaction.emoji || event.reaction.reaction || '👍',
      );
  }

  /** Formularios de anuncios (HU60): llegan como `changes` con field `leadgen`. */
  private async handleLeadgen(b: MsBody) {
    const items = (b.entry ?? []).flatMap((e) =>
      (e.changes ?? [])
        .filter((c) => c.field === 'leadgen' && c.value)
        .map((c) => ({
          pageId: String(c.value?.page_id ?? e.id ?? ''),
          value: c.value!,
        })),
    );
    for (const it of items)
      try {
        await this.leadAds.handleWebhook(it.pageId, it.value);
      } catch (err) {
        this.logger.error(`[MS] Error procesando un lead: ${String(err)}`);
      }
  }

  private parse(
    contactId: string,
    event: MsMessaging,
    isEcho: boolean,
  ): InboundMessage {
    const message = event.message ?? {};
    const base: InboundMessage = {
      contact: contactId,
      externalId: message.mid,
      type: 'text',
      // Respuesta rápida: el payload trae la opción completa (HU120).
      text: message.quick_reply?.payload || message.text || '',
      at: event.timestamp ? new Date(event.timestamp) : new Date(),
      fromMe: isEcho || undefined,
      replyToExternalId: message.reply_to?.mid,
      // Anuncio o link m.me?ref= del que salió el chat (HU121).
      referral: isEcho
        ? undefined
        : referralFromDm(
            message.referral ?? event.postback?.referral,
            event.timestamp ? new Date(event.timestamp) : undefined,
          ),
    };

    const attachment = message.attachments?.[0];
    if (!attachment?.payload?.url) return base;

    return {
      ...base,
      type: this.attachmentType(attachment.type),
      media: { downloadUrl: attachment.payload.url },
    };
  }

  private attachmentType(type?: string): MessageType {
    switch (type) {
      case 'image':
        return 'image';
      case 'video':
        return 'video';
      case 'audio':
        return 'audio';
      case 'file':
        return 'document';
      case 'location':
        return 'location';
      default:
        return 'unsupported';
    }
  }
}

interface MsMessaging {
  sender?: { id?: string };
  recipient?: { id?: string };
  timestamp?: number;
  message?: {
    mid?: string;
    text?: string;
    is_echo?: boolean;
    is_deleted?: boolean;
    app_id?: string | number;
    reply_to?: { mid?: string };
    quick_reply?: { payload?: string };
    attachments?: { type?: string; payload?: { url?: string } }[];
    referral?: MetaDmReferral;
  };
  read?: { watermark?: number };
  postback?: {
    mid?: string;
    title?: string;
    payload?: string;
    referral?: MetaDmReferral;
  };
  referral?: MetaDmReferral;
  delivery?: { mids?: string[]; watermark?: number };
  reaction?: {
    mid?: string;
    action?: string;
    reaction?: string;
    emoji?: string;
  };
}

interface MsBody {
  object?: string;
  entry?: {
    id?: string;
    messaging?: MsMessaging[];
    changes?: { field?: string; value?: LeadgenValue }[];
  }[];
}
