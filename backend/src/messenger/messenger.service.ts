import { Injectable, Logger } from '@nestjs/common';
import { MetaGraphClient, MetaApiError } from '../shared/meta-graph.client';
import {
  messengerProfilePayload,
  messengerProfileToDelete,
  productCardMessage,
  quickRepliesMessage,
  type MessengerProfileConfig,
  type ProductCard,
} from '../shared/meta-interactive';

export interface MsConfig {
  pageId?: string; // ID de la Página de Facebook
  pageAccessToken?: string; // Page Access Token (derivado de un token de usuario de larga duración)
}

export interface MsStatus {
  configured: boolean;
  connected: boolean;
  name?: string;
  error?: string;
}

export type MsMediaType = 'image' | 'video' | 'audio' | 'document';

/** Campos del webhook que hacen falta para recibir DMs y sus acks. */
const SUBSCRIBED_FIELDS = [
  'messages',
  'messaging_postbacks',
  'message_echoes',
  'message_reads',
  'message_deliveries',
  'message_reactions',
  'messaging_referrals',
].join(',');

/** Con `leadgen` llegan además los formularios de anuncios (HU60). */
const SUBSCRIBED_FIELDS_WITH_LEADS = `${SUBSCRIBED_FIELDS},leadgen`;

/** Permisos sin los que no se pueden enviar DMs ni suscribir el webhook. */
const REQUIRED_SCOPES = ['pages_messaging', 'pages_manage_metadata'];

/**
 * Messenger (DMs de una Página de Facebook) sobre la Meta Graph API.
 *
 * A diferencia de Instagram, el endpoint de envío cuelga de la Página
 * (`/{page-id}/messages`) y el destinatario es el PSID (Page-Scoped ID) que
 * llega en el webhook.
 */
@Injectable()
export class MessengerService {
  private readonly logger = new Logger(MessengerService.name);

  constructor(private readonly graph: MetaGraphClient) {}

  /** Envía un mensaje de Messenger. `to` es el PSID del contacto. Devuelve el id de Meta. */
  /** @param replyTo `mid` del mensaje citado; Meta lo enlaza en el chat. */
  async sendMessage(
    to: string,
    body: string,
    config: MsConfig,
    mediaUrl?: string,
    mediaType?: MsMediaType,
    replyTo?: string,
  ): Promise<string | undefined> {
    if (!to) {
      this.logger.warn('Skipping Messenger message — missing recipient PSID');
      return undefined;
    }
    if (!config.pageAccessToken || !config.pageId) {
      // En producción no se simula: sería un "enviado" que nadie recibe (HU123).
      if (process.env.NODE_ENV === 'production')
        throw new Error(
          'La Página de Messenger no tiene acceso: vuelve a conectarla con «Conectar con Facebook».',
        );
      this.logger.log(
        `[MOCK MS] To: …${to.slice(-4)} (${body.length} caracteres)`,
      );
      return undefined;
    }

    if (mediaUrl && mediaType) {
      // Los adjuntos de Messenger no llevan pie: el texto va en otro mensaje.
      const id = await this.sendAttachment(to, mediaUrl, mediaType, config);
      if (body.trim())
        await this.post(config, {
          recipient: { id: to },
          messaging_type: 'RESPONSE',
          message: { text: body },
        });
      return id;
    }

    return this.post(config, {
      recipient: { id: to },
      messaging_type: 'RESPONSE',
      message: { text: body },
      ...(replyTo ? { reply_to: { mid: replyTo } } : {}),
    });
  }

  private async sendAttachment(
    to: string,
    mediaUrl: string,
    mediaType: MsMediaType,
    config: MsConfig,
  ): Promise<string | undefined> {
    const type = mediaType === 'document' ? 'file' : mediaType;
    return this.post(config, {
      recipient: { id: to },
      messaging_type: 'RESPONSE',
      message: {
        attachment: { type, payload: { url: mediaUrl, is_reusable: true } },
      },
    });
  }

  /** Texto con botones de respuesta rápida (HU120). */
  async sendOptions(
    to: string,
    body: string,
    options: string[],
    config: MsConfig,
  ): Promise<string | undefined> {
    if (!to || !config.pageAccessToken || !config.pageId) return undefined;
    return this.post(config, {
      recipient: { id: to },
      messaging_type: 'RESPONSE',
      message: quickRepliesMessage(body, options),
    });
  }

  /** Tarjeta de producto con imagen y botón (HU120). */
  async sendCard(
    to: string,
    card: ProductCard,
    imageUrl: string | undefined,
    config: MsConfig,
  ): Promise<string | undefined> {
    if (!to || !config.pageAccessToken || !config.pageId) return undefined;
    return this.post(config, {
      recipient: { id: to },
      messaging_type: 'RESPONSE',
      message: productCardMessage(card, imageUrl),
    });
  }

  /**
   * Saludo, "Empezar" y menú de la Página (HU120). Publica lo que tiene valor y
   * borra en Meta lo que quedó vacío. Lanza el error de Meta.
   */
  async setProfile(
    config: MsConfig,
    cfg: MessengerProfileConfig,
  ): Promise<void> {
    if (!config.pageAccessToken || !config.pageId) return;
    const payload = messengerProfilePayload(cfg);
    const remove = messengerProfileToDelete(cfg);
    // El menú se borra antes que "Empezar": Meta no deja quitarlo con menú.
    if (remove.length)
      await this.graph.delete('/me/messenger_profile', {
        accessToken: config.pageAccessToken,
        json: { fields: remove },
      });
    if (Object.keys(payload).length)
      await this.graph.post('/me/messenger_profile', {
        accessToken: config.pageAccessToken,
        json: payload,
      });
  }

  /**
   * Dataset de la Página para la API de conversiones de mensajería (HU121):
   * el que ya tenga o uno nuevo. Lanza el error de Meta tal cual.
   */
  async pageDataset(config: MsConfig): Promise<string> {
    type DatasetRes = { id?: string; data?: { id?: string }[] };
    const idOf = (r: DatasetRes) => r.id ?? r.data?.[0]?.id;
    const opts = { accessToken: config.pageAccessToken };
    const existing = idOf(
      await this.graph.get<DatasetRes>(`/${config.pageId}/dataset`, opts),
    );
    if (existing) return existing;
    const created = idOf(
      await this.graph.post<DatasetRes>(`/${config.pageId}/dataset`, opts),
    );
    if (!created) throw new Error('Meta no devolvió el dataset de la Página');
    return created;
  }

  /** Burbuja de "escribiendo…" en el chat del cliente. Nunca rompe el envío. */
  async setTyping(config: MsConfig, to: string, on: boolean): Promise<void> {
    if (!config.pageAccessToken || !config.pageId || !to) return;
    try {
      await this.post(config, {
        recipient: { id: to },
        sender_action: on ? 'typing_on' : 'typing_off',
      });
    } catch (err) {
      this.logger.warn(`No se pudo marcar typing en Messenger: ${String(err)}`);
    }
  }

  /** Marca el chat como visto en Messenger (doble check del cliente). */
  async markSeen(config: MsConfig, to: string): Promise<void> {
    if (!config.pageAccessToken || !config.pageId || !to) return;
    try {
      await this.post(config, {
        recipient: { id: to },
        sender_action: 'mark_seen',
      });
    } catch (err) {
      this.logger.warn(
        `No se pudo marcar como leído en Messenger: ${String(err)}`,
      );
    }
  }

  private async post(
    config: MsConfig,
    payload: object,
  ): Promise<string | undefined> {
    const data = await this.graph.post<{ message_id?: string }>(
      `/${config.pageId}/messages`,
      { accessToken: config.pageAccessToken, json: payload },
    );
    return data?.message_id;
  }

  /** Suscribe la Página al webhook de la app: sin esto Meta no envía ningún evento. */
  async subscribeWebhook(
    config: MsConfig,
  ): Promise<{ success: boolean; message: string }> {
    if (!config.pageAccessToken || !config.pageId)
      return { success: false, message: 'Faltan Page ID o access token' };
    try {
      // Sin Lead Ads activado no se pide `leadgen` (permiso aún sin aprobar).
      if (process.env.META_LEAD_ADS_ENABLED !== 'true') {
        await this.graph.post(`/${config.pageId}/subscribed_apps`, {
          accessToken: config.pageAccessToken,
          params: { subscribed_fields: SUBSCRIBED_FIELDS },
        });
        return { success: true, message: 'Webhook suscripto correctamente' };
      }
      try {
        await this.graph.post(`/${config.pageId}/subscribed_apps`, {
          accessToken: config.pageAccessToken,
          params: { subscribed_fields: SUBSCRIBED_FIELDS_WITH_LEADS },
        });
        return { success: true, message: 'Webhook suscripto correctamente' };
      } catch {
        // Sin `leads_retrieval` Meta rechaza `leadgen`: los mensajes siguen.
        await this.graph.post(`/${config.pageId}/subscribed_apps`, {
          accessToken: config.pageAccessToken,
          params: { subscribed_fields: SUBSCRIBED_FIELDS },
        });
        return {
          success: true,
          message:
            'Webhook suscripto (sin Lead Ads: falta el permiso leads_retrieval)',
        };
      }
    } catch (err) {
      return { success: false, message: this.errorMessage(err) };
    }
  }

  /** Quita la suscripción de la Página al borrarla en Maya (HU117). Nunca lanza. */
  async unsubscribeWebhook(config: MsConfig): Promise<boolean> {
    if (!config.pageAccessToken || !config.pageId) return false;
    try {
      await this.graph.delete(`/${config.pageId}/subscribed_apps`, {
        accessToken: config.pageAccessToken,
      });
      return true;
    } catch (err) {
      this.logger.warn(
        `No se pudo desuscribir la Página: ${this.errorMessage(err)}`,
      );
      return false;
    }
  }

  /**
   * Valida el token con /debug_token usando el propio token como llave: no pide
   * permisos de la Página (leerla exige pages_read_engagement, error #100) y
   * sirve también con tokens generados en otra app de Meta.
   */
  async getStatus(config: MsConfig): Promise<MsStatus> {
    if (!config.pageId || !config.pageAccessToken) {
      return {
        configured: false,
        connected: false,
        error: 'Faltan Page ID o Access Token',
      };
    }
    try {
      const { data } = await this.graph.get<{
        data?: {
          is_valid?: boolean;
          type?: string;
          application?: string;
          profile_id?: string;
          scopes?: string[];
          error?: { message?: string };
        };
      }>('/debug_token', {
        params: {
          input_token: config.pageAccessToken,
          access_token: config.pageAccessToken,
        },
      });
      if (!data?.is_valid)
        return {
          configured: true,
          connected: false,
          error:
            data?.error?.message ||
            'El token de la Página no es válido. Vuelve a conectar con Facebook.',
        };
      // /{page-id}/messages solo acepta tokens de Página: con uno de usuario o de
      // usuario del sistema Meta responde "(#100) El identificador de la página
      // de la solicitud no coincide…" y no sale ningún mensaje.
      if (data.type && data.type !== 'PAGE')
        return {
          configured: true,
          connected: false,
          error: `El token es de tipo ${data.type}, no de Página: así no se pueden enviar mensajes. Genera el token de la Página (Messenger > Configuración de la API > Generar tokens de acceso) y pégalo aquí.`,
        };
      if (data.profile_id && data.profile_id !== config.pageId)
        return {
          configured: true,
          connected: false,
          error: `El token es de otra Página (${data.profile_id}), no de ${config.pageId}.`,
        };
      const missing = REQUIRED_SCOPES.filter(
        (s) => !(data.scopes ?? []).includes(s),
      );
      if (missing.length)
        return {
          configured: true,
          connected: false,
          error: `Al token${data.application ? ` (app "${data.application}")` : ''} le faltan permisos: ${missing.join(', ')}. Vuelve a conectar con Facebook y acepta todos los permisos.`,
        };
      return { configured: true, connected: true };
    } catch (err) {
      return {
        configured: true,
        connected: false,
        error: this.errorMessage(err),
      };
    }
  }

  /** Nombre y foto del contacto a partir de su PSID (si la Página tiene el permiso). */
  async fetchContactProfile(
    psid: string,
    config: MsConfig,
  ): Promise<{ name?: string; avatar?: string }> {
    if (!config.pageAccessToken || !psid) return {};
    try {
      const data = await this.graph.get<{
        name?: string;
        first_name?: string;
        last_name?: string;
        profile_pic?: string;
      }>(`/${psid}`, {
        accessToken: config.pageAccessToken,
        params: { fields: 'name,first_name,last_name,profile_pic' },
      });
      const name =
        data.name ||
        [data.first_name, data.last_name].filter(Boolean).join(' ').trim();
      return { name: name || undefined, avatar: data.profile_pic };
    } catch {
      // El perfil es opcional: si Meta no lo da, el chat se muestra con el PSID.
      return {};
    }
  }

  private errorMessage(err: unknown): string {
    return err instanceof MetaApiError ? err.message : String(err);
  }
}
