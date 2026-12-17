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
import { verifyAnyMetaSignature } from '../shared/meta-signature';
import { InstagramAccountsService } from '../instagram-accounts/instagram-accounts.service';
import { ConversationsService, InboundMessage } from './conversations.service';
import { MessageType } from './message.schema';

/**
 * Endpoint PÚBLICO (sin JWT) que recibe los DMs entrantes de Instagram, los archiva
 * en la bandeja de entrada y dispara la respuesta del agente si el chat está en automático.
 *
 * Meta permite UNA sola URL de webhook por app (no una por cuenta conectada) —
 * el payload trae `entry[].id` con el Instagram User ID de la cuenta que recibió
 * el mensaje, y con eso se ubica la cuenta y el tenant correspondientes.
 *
 * Configura en Meta (App Dashboard → Instagram → Webhooks):
 *   URL:          {PUBLIC_API_URL}/ig/webhook
 *   Verify token: INSTAGRAM_VERIFY_TOKEN (variable de entorno del backend)
 */
import { referralFromDm, type MetaDmReferral } from '../shared/ad-referral';
@Controller('ig/webhook')
export class InstagramWebhookController {
  private readonly logger = new Logger(InstagramWebhookController.name);

  constructor(
    private accounts: InstagramAccountsService,
    private conversations: ConversationsService,
    private config: ConfigService,
  ) {}

  @Get()
  verify(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') token: string,
    @Query('hub.challenge') challenge: string,
  ) {
    const expected = this.config.get<string>('INSTAGRAM_VERIFY_TOKEN');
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
    const secrets = [
      this.config.get<string>('INSTAGRAM_APP_SECRET'),
      this.config.get<string>('FACEBOOK_APP_SECRET'),
    ];
    if (!secrets.some(Boolean)) {
      this.logger.error(
        '[IG] Falta INSTAGRAM_APP_SECRET: no se puede verificar la firma, webhook rechazado.',
      );
      throw new UnauthorizedException('Firma no verificable');
    }
    if (!verifyAnyMetaSignature(req.rawBody, signature, secrets)) {
      this.logger.warn('[IG] Webhook con firma inválida — descartado.');
      throw new UnauthorizedException('Firma inválida');
    }
    void this.handleInbound(body);
    return { received: true };
  }

  private async handleInbound(body: unknown) {
    const b = body as IgBody;
    if (b.object && b.object !== 'instagram') {
      this.logger.warn(
        `[IG] Payload ignorado: object="${b.object}" (esperaba "instagram")`,
      );
      return;
    }
    // Meta agrupa eventos: se procesan todos, cada uno aislado.
    for (const entry of b.entry ?? [])
      for (const event of entry.messaging ?? []) {
        try {
          await this.handleEvent(entry.id, event);
        } catch (err) {
          this.logger.error(`[IG] Error procesando el webhook: ${String(err)}`);
        }
      }
  }

  private async handleEvent(igUserId: string | undefined, event: IgMessaging) {
    if (!igUserId) return;
    const message = event.message;
    // En un eco el remitente es la propia cuenta: el contacto es el destinatario.
    const isEcho = message?.is_echo === true;
    // Eco de lo que envió la propia Maya: ya está archivado (si no trae app_id,
    // lo descarta la ingesta por el mid guardado al enviar).
    const ownAppIds = [
      this.config.get<string>('INSTAGRAM_APP_ID'),
      this.config.get<string>('FACEBOOK_APP_ID'),
    ].filter(Boolean);
    if (isEcho && message?.app_id && ownAppIds.includes(String(message.app_id)))
      return;
    const contactId = isEcho ? event.recipient?.id : event.sender?.id;
    if (!contactId || contactId === igUserId) return;
    // Pregunta frecuente o botón (postback): llega como lo que tocó el cliente (HU120).
    if (!message && event.postback && !isEcho) {
      event.message = {
        mid: event.postback.mid,
        text: event.postback.title || event.postback.payload || '',
      };
    }
    // Anuncio o link ig.me?ref= sin mensaje: el cliente ya tenía chat (HU121).
    const looseReferral =
      !event.message && !isEcho ? referralFromDm(event.referral) : undefined;
    if (!event.message && !event.read && !event.reaction && !looseReferral)
      return;
    if (event.message?.is_deleted) return;

    const account = await this.accounts.findByIgUserId(igUserId);
    if (!account) {
      this.logger.error(
        `[IG] No hay cuenta conectada con igBusinessAccountId="${igUserId}".`,
      );
      return;
    }
    if (!account.active) {
      this.logger.warn(
        `[IG] Cuenta ${String(account._id)} (${account.label}) inactiva — no se responde.`,
      );
      return;
    }

    const accountId = String(account._id);
    // El cliente leyó el chat (HU119).
    if (event.read?.mid) {
      await this.conversations.markOutboundRead(
        'instagram',
        accountId,
        contactId,
        {
          mid: event.read.mid,
        },
      );
      return;
    }
    // Reacción (o la quitó) a un mensaje del chat (HU119).
    if (event.reaction?.mid) {
      const r = event.reaction;
      await this.conversations.applyReaction(
        'instagram',
        accountId,
        contactId,
        r.mid!,
        r.action === 'unreact' ? null : r.emoji || r.reaction || '❤️',
      );
      return;
    }
    if (looseReferral) {
      await this.conversations.applyDmReferral(
        'instagram',
        String(account.tenantId),
        accountId,
        contactId,
        looseReferral,
      );
      return;
    }
    if (!event.message) return;

    await this.conversations.handleInstagramInbound(
      account,
      this.parse(contactId, event, isEcho),
    );
  }

  private parse(
    contactId: string,
    event: IgMessaging,
    isEcho: boolean,
  ): InboundMessage {
    const message = event.message ?? {};
    const story = message.reply_to?.story;
    const base: InboundMessage = {
      contact: contactId,
      externalId: message.mid,
      type: 'text',
      // Respuesta rápida: el payload trae la opción completa (HU120).
      text: message.quick_reply?.payload || message.text || '',
      at: event.timestamp ? new Date(event.timestamp) : new Date(),
      fromMe: isEcho || undefined,
      replyToExternalId: message.reply_to?.mid,
      // Respondió a una historia: la miniatura caduca, pero queda el contexto.
      context: story ? { kind: 'story_reply', url: story.url } : undefined,
      // Anuncio o link ig.me?ref= del que salió el chat (HU121).
      referral: isEcho
        ? undefined
        : referralFromDm(
            message.referral ?? event.postback?.referral,
            event.timestamp ? new Date(event.timestamp) : undefined,
          ),
    };

    const attachment = message.attachments?.[0];
    if (!attachment?.payload?.url) return base;

    const kind =
      attachment.type === 'story_mention'
        ? ('story_mention' as const)
        : attachment.type === 'share' || attachment.type === 'ig_reel'
          ? ('share' as const)
          : undefined;
    return {
      ...base,
      type: this.attachmentType(attachment.type),
      media: { downloadUrl: attachment.payload.url },
      context: kind ? { kind, url: attachment.payload.url } : base.context,
    };
  }

  private attachmentType(type?: string): MessageType {
    switch (type) {
      case 'image':
      case 'story_mention':
      case 'share':
        return 'image';
      case 'video':
      case 'ig_reel':
        return 'video';
      case 'audio':
        return 'audio';
      case 'file':
        return 'document';
      default:
        return 'unsupported';
    }
  }
}

interface IgMessaging {
  sender?: { id?: string };
  recipient?: { id?: string };
  timestamp?: number;
  message?: {
    mid?: string;
    text?: string;
    is_echo?: boolean;
    is_deleted?: boolean;
    app_id?: string | number;
    reply_to?: { mid?: string; story?: { url?: string; id?: string } };
    quick_reply?: { payload?: string };
    attachments?: { type?: string; payload?: { url?: string } }[];
    referral?: MetaDmReferral;
  };
  read?: { mid?: string };
  postback?: {
    mid?: string;
    title?: string;
    payload?: string;
    referral?: MetaDmReferral;
  };
  referral?: MetaDmReferral;
  reaction?: {
    mid?: string;
    action?: string;
    reaction?: string;
    emoji?: string;
  };
}

interface IgBody {
  object?: string;
  entry?: { id?: string; messaging?: IgMessaging[] }[];
}
