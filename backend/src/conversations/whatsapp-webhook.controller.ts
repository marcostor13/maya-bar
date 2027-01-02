import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Body,
  Logger,
  HttpCode,
  Headers,
  Req,
  Optional,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { ConfigService } from '@nestjs/config';
import { verifyMetaSignature } from '../shared/meta-signature';
import { CallsService } from '../calls/calls.service';
import { WhatsAppAccountsService } from '../whatsapp-accounts/whatsapp-accounts.service';
import {
  WA_ACCOUNT_FIELDS,
  WaOnboardingService,
} from '../whatsapp-accounts/wa-onboarding.service';
import { ConversationsService, InboundMessage } from './conversations.service';
import type { AdReferral } from '../shared/ad-referral';
import { MessageType, MessageStatus } from './message.schema';

/**
 * Endpoints PÚBLICOS (sin JWT) que reciben los mensajes entrantes de WhatsApp,
 * los archivan en la bandeja de entrada y, si el chat está en automático,
 * disparan la respuesta del agente publicado en esa cuenta.
 *
 * Configura en cada proveedor la URL:
 *   Cloud API: GET/POST {API}/wa/webhook/cloud            (nivel de app, verify token = WHATSAPP_VERIFY_TOKEN)
 *              GET/POST {API}/wa/webhook/cloud/:accountId (por cuenta, override_callback_uri, verify token = waVerifyToken)
 *
 * La URL a nivel de app es la que se pega en Meta (App Dashboard → WhatsApp →
 * Configuración) y funciona aunque todavía no exista ninguna cuenta conectada:
 * la cuenta se resuelve con el `phone_number_id` que trae el payload.
 */
@Controller('wa/webhook')
export class WhatsAppWebhookController {
  private readonly logger = new Logger(WhatsAppWebhookController.name);

  constructor(
    private accounts: WhatsAppAccountsService,
    private conversations: ConversationsService,
    private config: ConfigService,
    private calls: CallsService,
    // Avisos de cuenta de Meta (HU125); opcional para pruebas que no los usan.
    @Optional() private onboarding?: WaOnboardingService,
  ) {}

  // --- Meta Cloud API (nivel de app): verificación del webhook ---
  @Get('cloud')
  async verifyCloudApp(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') token: string,
    @Query('hub.challenge') challenge: string,
  ) {
    if (mode === 'subscribe' && (await this.accounts.verifyTokenMatches(token)))
      return challenge;
    return 'forbidden';
  }

  // --- Meta Cloud API (nivel de app): mensajes entrantes ---
  @Post('cloud')
  @HttpCode(200)
  cloudAppInbound(
    @Body() body: unknown,
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-hub-signature-256') signature?: string,
  ) {
    void this.receive(undefined, body, req.rawBody, signature);
    return { received: true };
  }

  // --- Meta Cloud API: verificación del webhook ---
  @Get('cloud/:accountId')
  async verifyCloud(
    @Param('accountId') accountId: string,
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') token: string,
    @Query('hub.challenge') challenge: string,
  ) {
    const account = await this.accounts.findById(accountId);
    if (
      mode === 'subscribe' &&
      account &&
      token &&
      token === account.waVerifyToken
    ) {
      return challenge;
    }
    return 'forbidden';
  }

  // --- Meta Cloud API: mensajes entrantes ---
  @Post('cloud/:accountId')
  @HttpCode(200)
  cloudInbound(
    @Param('accountId') accountId: string,
    @Body() body: unknown,
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-hub-signature-256') signature?: string,
  ) {
    void this.receive(accountId, body, req.rawBody, signature);
    return { received: true };
  }

  /**
   * Comprueba la firma de Meta antes de procesar. Siempre se responde 200 (un
   * error haría que Meta reintente y acabe desactivando el webhook); lo que no
   * pasa la firma simplemente se descarta.
   *
   * Sin secreto configurado los mensajes siguen entrando como siempre, pero los
   * eventos de llamadas (que abren audio con un usuario) exigen firma.
   */
  private async receive(
    accountId: string | undefined,
    body: unknown,
    rawBody: Buffer | undefined,
    signature: string | undefined,
  ) {
    try {
      const secret = accountId
        ? await this.accounts.appSecretFor(accountId)
        : this.config.get<string>('FACEBOOK_APP_SECRET') || undefined;
      let verified = false;
      if (secret) {
        if (!verifyMetaSignature(rawBody, signature, secret)) {
          this.logger.warn(
            `[WA] Webhook ${accountId ? `de la cuenta ${accountId}` : 'de app'} con firma inválida — descartado.`,
          );
          return;
        }
        verified = true;
      }
      await this.handleCloud(accountId, body, verified);
    } catch (err) {
      this.logger.error(
        `[WA] Error en el webhook de Cloud API: ${String(err)}`,
      );
    }
  }

  // ------------------------------------------------------------------
  // Meta Cloud API
  // ------------------------------------------------------------------

  private async handleCloud(
    accountId: string | undefined,
    body: unknown,
    verified = false,
  ) {
    try {
      await this.handleAccountFields(body as CloudBody, verified);
    } catch (err) {
      this.logger.error(`[WA] Error en un aviso de cuenta: ${String(err)}`);
    }
    // Meta puede juntar varios avisos en un envío (HU154): van todos.
    for (const entry of (body as CloudBody)?.entry ?? [])
      for (const change of entry.changes ?? [])
        if (change.value)
          await this.handleCloudValue(accountId, change.value, verified);
  }

  private async handleCloudValue(
    accountId: string | undefined,
    value: CloudValue,
    verified: boolean,
  ) {
    try {
      // Llamadas: solo con firma verificada (abren audio con un usuario).
      if (value.calls?.length || this.hasCallSignals(value)) {
        if (!verified) {
          this.logger.warn(
            '[WA] Evento de llamada sin firma verificada — descartado. Configura FACEBOOK_APP_SECRET (o el secreto de la cuenta).',
          );
        } else {
          await this.handleCallEvents(accountId, value);
        }
      }

      // Acks de entrega/lectura de los mensajes que enviamos.
      for (const st of value.statuses ?? []) {
        if (st.type === 'call') continue;
        if (st.id && st.status) {
          // Meta acepta el envío y avisa del rechazo después, en este ack: el
          // motivo (ventana de 24 h, número no permitido, bloqueo por país...)
          // solo viaja aquí, así que se guarda para verlo en la bandeja.
          const error = this.cloudError(st.errors);
          if (error)
            this.logger.warn(
              `[WA] Mensaje ${st.id} a ${st.recipient_id ?? '?'} rechazado por Meta: ${error}`,
            );
          await this.conversations.handleAck(
            st.id,
            this.cloudStatus(st.status),
            error,
            st.pricing?.category
              ? { ...st.pricing, to: st.recipient_id }
              : undefined,
          );
        }
      }
    } catch (err) {
      this.logger.error(
        `[WA] Error en el webhook de Cloud API: ${String(err)}`,
      );
    }
    for (const raw of value.messages ?? [])
      await this.handleCloudMessage(accountId, value, raw);
  }

  private async handleCloudMessage(
    accountId: string | undefined,
    value: CloudValue,
    raw: CloudMessage,
  ) {
    try {
      // La respuesta al permiso de llamada no es un mensaje para la bandeja.
      if (raw.interactive?.type === 'call_permission_reply') return;

      // Con la URL a nivel de app no viene accountId: se resuelve por el número que recibió el mensaje.
      const phoneNumberId = value.metadata?.phone_number_id;
      const account = accountId
        ? await this.accounts.findById(accountId)
        : phoneNumberId
          ? await this.accounts.findByPhoneNumberId(phoneNumberId)
          : null;
      if (!account || !account.active) {
        this.logger.warn(
          `[WA] Cuenta ${accountId ?? `phone_number_id=${phoneNumberId ?? '?'}`} inexistente o inactiva — mensaje descartado.`,
        );
        return;
      }

      // Con varios mensajes cada uno trae su remitente: no se mezclan nombres.
      const sender =
        value.contacts?.find(
          (c) =>
            (!!c.wa_id && c.wa_id === raw.from) ||
            (!!c.user_id && c.user_id === raw.from_user_id),
        ) ??
        ((value.messages?.length ?? 0) > 1 ? undefined : value.contacts?.[0]);
      const inbound = this.parseCloudMessage(
        raw,
        sender?.profile?.name ?? sender?.profile?.username,
        sender,
      );
      if (!inbound) return;
      if (!inbound.contact) {
        this.logger.warn(
          `[WA] Mensaje ${raw.id ?? '?'} sin remitente identificable — descartado. Claves: ${Object.keys(raw).join(',')} | contacto: ${Object.keys(sender ?? {}).join(',')}`,
        );
        return;
      }
      if (inbound.type === 'unsupported')
        this.logger.warn(
          `[WA] Mensaje ${raw.id ?? '?'} no soportado (${inbound.rawType ?? raw.type ?? '?'}): ${this.cloudError(raw.errors) ?? 'sin detalle'}`,
        );
      await this.conversations.handleWhatsAppInbound(account, inbound);
      // Paso "mensaje de prueba" de la puesta en marcha (HU125).
      if (!account.firstInboundAt && account._id)
        await this.accounts.markFirstInbound(account._id);
    } catch (err) {
      this.logger.error(
        `[WA] Error en el webhook de Cloud API: ${String(err)}`,
      );
    }
  }

  /**
   * Avisos de la cuenta en Meta (alta, revisión, nombre, calidad). Cambian el
   * estado de la empresa: solo con firma verificada (HU125).
   */
  private async handleAccountFields(body: CloudBody, verified: boolean) {
    for (const entry of body.entry ?? [])
      for (const change of entry.changes ?? []) {
        const field = change.field ?? '';
        if (!(WA_ACCOUNT_FIELDS as readonly string[]).includes(field)) continue;
        if (!verified) {
          this.logger.warn(
            `[WA] Aviso de cuenta "${field}" sin firma verificada — descartado.`,
          );
          continue;
        }
        await this.onboarding?.applyMetaEvent(
          field,
          entry.id,
          (change.value ?? {}) as Record<string, unknown>,
        );
      }
  }

  /** ¿Trae el payload algo de llamadas además del campo `calls`? */
  private hasCallSignals(value: CloudValue): boolean {
    return (
      (value.statuses ?? []).some((s) => s.type === 'call') ||
      (value.messages ?? []).some(
        (m) => m.interactive?.type === 'call_permission_reply',
      )
    );
  }

  private async resolveAccount(
    accountId: string | undefined,
    value: CloudValue,
  ) {
    const phoneNumberId = value.metadata?.phone_number_id;
    const account = accountId
      ? await this.accounts.findById(accountId)
      : phoneNumberId
        ? await this.accounts.findByPhoneNumberId(phoneNumberId)
        : null;
    return account?.active ? account : null;
  }

  /** Eventos de la Calling API: entrantes, respuestas SDP, estados y permisos. */
  private async handleCallEvents(
    accountId: string | undefined,
    value: CloudValue,
  ) {
    const account = await this.resolveAccount(accountId, value);
    if (!account) {
      this.logger.warn(
        '[WA] Evento de llamada de una cuenta inexistente o inactiva — descartado.',
      );
      return;
    }
    const contactInfo = value.contacts?.[0];
    for (const c of value.calls ?? []) {
      if (!c.id) continue;
      const contact =
        c.from ??
        c.from_user_id ??
        contactInfo?.wa_id ??
        contactInfo?.user_id ??
        '';
      if (c.event === 'connect' && c.direction === 'USER_INITIATED') {
        if (!contact) continue;
        await this.calls.onIncoming(account, {
          id: c.id,
          contact,
          contactName:
            contactInfo?.profile?.name ?? contactInfo?.profile?.username,
          sdp: c.session?.sdp,
          timestamp: c.timestamp,
        });
      } else if (
        c.event === 'connect' &&
        c.session?.sdp_type === 'answer' &&
        c.session.sdp
      ) {
        await this.calls.onOutboundAnswer(c.id, c.session.sdp);
      } else if (c.event === 'terminate') {
        await this.calls.onTerminate(c.id, {
          status: c.status,
          duration: c.duration !== undefined ? Number(c.duration) : undefined,
          startTime: c.start_time,
          endTime: c.end_time,
          errorCode: c.errors?.[0]?.code,
        });
      }
    }
    for (const st of value.statuses ?? [])
      if (st.type === 'call' && st.id && st.status)
        await this.calls.onOutboundStatus(st.id, st.status);

    for (const msg of value.messages ?? []) {
      const reply = msg.interactive?.call_permission_reply;
      if (msg.interactive?.type !== 'call_permission_reply' || !reply) continue;
      const contact = msg.from ?? msg.from_user_id ?? contactInfo?.wa_id ?? '';
      if (contact)
        await this.calls.onPermissionReply(account, contact, {
          response: reply.response,
          expiration: reply.expiration_timestamp,
          permanent: reply.is_permanent,
        });
    }
  }

  /**
   * Traduce el mensaje de la Cloud API. Devuelve null para lo que no es un
   * mensaje del cliente (avisos de apertura de chat, mensajes efímeros,
   * reacciones retiradas) y no debe aparecer en la bandeja.
   */
  private parseCloudMessage(
    msg: CloudMessage,
    profileName?: string,
    sender?: CloudContact,
  ): InboundMessage | null {
    // Quien usa username de WhatsApp puede llegar sin teléfono (`from`): solo
    // con su BSUID (`from_user_id`, p. ej. "PE.1502576394655843"). Ese id es
    // el contacto y a él se responde (el envío lo manda en `recipient`).
    const contact =
      msg.from ?? sender?.wa_id ?? msg.from_user_id ?? sender?.user_id ?? '';
    const base: InboundMessage = {
      contact,
      chatId: contact || undefined,
      contactName: profileName,
      externalId: msg.id,
      type: 'unsupported',
      rawType: msg.type,
      at: msg.timestamp ? new Date(Number(msg.timestamp) * 1000) : new Date(),
      referral: this.cloudReferral(msg),
    };
    if (msg.type && CLOUD_IGNORED_TYPES.has(msg.type)) return null;

    switch (msg.type) {
      case 'text':
        return { ...base, type: 'text', text: msg.text?.body ?? '' };

      case 'image':
      case 'video':
      case 'document':
      case 'sticker': {
        const media = msg[msg.type];
        const type: MessageType = msg.type;
        return {
          ...base,
          type,
          text: media?.caption ?? '',
          media: {
            cloudMediaId: media?.id,
            mimeType: media?.mime_type,
            filename: media?.filename,
          },
        };
      }

      case 'audio': {
        const media = msg.audio;
        return {
          ...base,
          // WhatsApp marca las notas de voz con `voice: true`.
          type: media?.voice ? 'voice' : 'audio',
          media: { cloudMediaId: media?.id, mimeType: media?.mime_type },
        };
      }

      case 'location':
        return {
          ...base,
          type: 'location',
          latitude: msg.location?.latitude,
          longitude: msg.location?.longitude,
          locationName: msg.location?.name ?? msg.location?.address,
        };

      case 'contacts':
        return {
          ...base,
          type: 'contact',
          text: (msg.contacts ?? [])
            .map((c) => {
              const phones = (c.phones ?? [])
                .map((p) => p.phone)
                .filter(Boolean)
                .join(', ');
              return [c.name?.formatted_name, phones]
                .filter(Boolean)
                .join(' — ');
            })
            .join('\n'),
        };

      // Respuestas a botones/listas interactivas llegan como texto plano.
      case 'button':
        return { ...base, type: 'text', text: msg.button?.text ?? '' };

      case 'interactive':
        return {
          ...base,
          type: 'text',
          text:
            msg.interactive?.button_reply?.title ??
            msg.interactive?.list_reply?.title ??
            '',
        };

      // Sin emoji es una reacción que el cliente retiró: no hay nada que mostrar.
      case 'reaction':
        return msg.reaction?.emoji
          ? { ...base, type: 'text', text: msg.reaction.emoji }
          : null;

      case 'order': {
        const items = (msg.order?.product_items ?? []).map(
          (i) =>
            `• ${i.quantity ?? 1} × ${i.product_retailer_id ?? 'producto'}` +
            (i.item_price != null
              ? ` (${[i.item_price, i.currency].filter(Boolean).join(' ')})`
              : ''),
        );
        return {
          ...base,
          type: 'text',
          text: [
            `Pedido del catálogo (${items.length} producto${items.length === 1 ? '' : 's'}):`,
            ...items,
            msg.order?.text ?? '',
          ]
            .filter(Boolean)
            .join('\n'),
        };
      }

      // Aviso del propio WhatsApp, p.ej. "el cliente cambió de número".
      case 'system':
        return {
          ...base,
          type: 'text',
          text: `Aviso de WhatsApp: ${msg.system?.body ?? 'cambio en la cuenta del cliente'}`,
          noAgent: true,
        };

      // Meta no entrega el contenido, pero dice qué fue (`unsupported.type`):
      // edición, encuesta, voto, mensaje fijado… Se guarda para avisar bien.
      case 'unsupported':
        return { ...base, rawType: this.unsupportedKind(msg) };

      default:
        return base;
    }
  }

  /**
   * `unsupported:<tipo>` (p. ej. `unsupported:edit`), `unavailable` cuando
   * Meta no pudo dar el contenido (#131060, típico del primer mensaje en un
   * número que también usa la app WhatsApp Business) o `unsupported`.
   */
  private unsupportedKind(msg: CloudMessage): string {
    if (msg.errors?.some((e) => e.code === 131060)) return 'unavailable';
    const kind = msg.unsupported?.type?.trim().toLowerCase();
    return kind && /^[a-z_]{1,40}$/.test(kind)
      ? `unsupported:${kind}`
      : 'unsupported';
  }

  /**
   * Anuncio del que viene el chat. Meta solo lo manda en el PRIMER mensaje que
   * el cliente escribe tras pulsar un anuncio de Click-to-WhatsApp: si no se
   * guarda aquí, la conversión que venga después no se puede atribuir.
   */
  private cloudReferral(msg: CloudMessage): AdReferral | undefined {
    const ref: Record<string, unknown> | undefined = msg.referral;
    // Solo texto: un id numérico ya perdió precisión y sería otro anuncio.
    const text = (k: string) => {
      const v = ref?.[k];
      return typeof v === 'string' && v ? v : undefined;
    };
    if (!text('ctwa_clid') && !text('source_id')) return undefined;
    const sent = Number(msg.timestamp) * 1000;
    return {
      ctwaClid: text('ctwa_clid'),
      adId: text('source_id'),
      sourceType: text('source_type'),
      sourceUrl: text('source_url'),
      headline: text('headline'),
      body: text('body'),
      // La hora del mensaje: un reintento de Meta no cambia la fecha (HU154).
      at: sent > 0 ? new Date(sent) : new Date(),
    };
  }

  /** `#131049 Mensaje no entregado...`: código y detalle del primer error de Meta. */
  private cloudError(errors?: CloudStatusError[]): string | undefined {
    const e = errors?.[0];
    if (!e) return undefined;
    const detail = e.error_data?.details ?? e.message ?? e.title ?? '';
    return `#${e.code ?? '?'} ${e.title ?? ''}${detail && detail !== e.title ? ` — ${detail}` : ''}`.trim();
  }

  private cloudStatus(status: string): MessageStatus {
    if (status === 'read') return 'read';
    if (status === 'delivered') return 'delivered';
    if (status === 'failed') return 'failed';
    return 'sent';
  }
}

// ---- Formas mínimas de los payloads de cada proveedor ----

interface CloudMedia {
  id?: string;
  mime_type?: string;
  caption?: string;
  filename?: string;
  voice?: boolean;
}

/**
 * Lo que la Cloud API manda por el webhook de mensajes y no es un mensaje del
 * cliente: aviso de que abrió el chat por primera vez y mensajes efímeros
 * (desaparecen y Meta no entrega su contenido).
 */
const CLOUD_IGNORED_TYPES = new Set(['request_welcome', 'ephemeral']);

/** Remitente en `value.contacts`. Con username, `wa_id` puede faltar. */
interface CloudContact {
  wa_id?: string;
  /** BSUID: id del usuario para este portafolio de negocio. */
  user_id?: string;
  profile?: { name?: string; username?: string };
}

interface CloudMessage {
  from?: string;
  /** BSUID del remitente; único identificador si no se comparte el teléfono. */
  from_user_id?: string;
  id?: string;
  timestamp?: string;
  type?: string;
  text?: { body?: string };
  image?: CloudMedia;
  video?: CloudMedia;
  audio?: CloudMedia;
  document?: CloudMedia;
  sticker?: CloudMedia;
  location?: {
    latitude?: number;
    longitude?: number;
    name?: string;
    address?: string;
  };
  contacts?: {
    name?: { formatted_name?: string };
    phones?: { phone?: string }[];
  }[];
  button?: { text?: string; payload?: string };
  interactive?: {
    type?: string;
    button_reply?: { title?: string };
    list_reply?: { title?: string };
    call_permission_reply?: {
      response?: 'accept' | 'reject';
      is_permanent?: boolean;
      expiration_timestamp?: string;
    };
  };
  reaction?: { emoji?: string; message_id?: string };
  order?: {
    text?: string;
    product_items?: {
      product_retailer_id?: string;
      quantity?: number;
      item_price?: number;
      currency?: string;
    }[];
  };
  system?: { body?: string; type?: string };
  /** Detalle de Meta cuando `type` es "unsupported". */
  errors?: CloudStatusError[];
  /** Qué fue el mensaje no soportado: `edit`, `poll_creation`, `pin`… */
  unsupported?: { type?: string };
  /** Anuncio de origen (Click-to-WhatsApp); solo viene en el primer mensaje. */
  referral?: {
    source_url?: string;
    source_id?: string;
    source_type?: string;
    headline?: string;
    body?: string;
    ctwa_clid?: string;
  };
}

interface CloudStatusError {
  code?: number;
  title?: string;
  message?: string;
  error_data?: { details?: string };
}

/** Evento de la Calling API (campo `calls` del webhook). */
interface CloudCall {
  id?: string;
  from?: string;
  from_user_id?: string;
  to?: string;
  /** `connect` o `terminate`. */
  event?: string;
  /** `USER_INITIATED` o `BUSINESS_INITIATED`. */
  direction?: string;
  timestamp?: string;
  session?: { sdp_type?: 'offer' | 'answer'; sdp?: string };
  status?: string;
  start_time?: string;
  end_time?: string;
  duration?: number | string;
  errors?: CloudStatusError[];
}

interface CloudValue {
  metadata?: { phone_number_id?: string; display_phone_number?: string };
  contacts?: CloudContact[];
  messages?: CloudMessage[];
  calls?: CloudCall[];
  statuses?: {
    id?: string;
    /** `call` en los estados de una llamada saliente (RINGING, ACCEPTED…). */
    type?: string;
    status?: string;
    recipient_id?: string;
    errors?: CloudStatusError[];
    pricing?: { category?: string; type?: string; billable?: boolean };
  }[];
}

interface CloudBody {
  entry?: {
    /** WABA que origina el aviso. */
    id?: string;
    changes?: {
      field?: string;
      value?: CloudValue;
    }[];
  }[];
}
