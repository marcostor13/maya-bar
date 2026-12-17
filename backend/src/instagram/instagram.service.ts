import { Injectable, Logger } from '@nestjs/common';
import { MetaGraphClient, MetaApiError } from '../shared/meta-graph.client';
import {
  iceBreakersPayload,
  productCardMessage,
  quickRepliesMessage,
  type ProductCard,
} from '../shared/meta-interactive';

export interface IgConfig {
  igBusinessAccountId?: string; // Instagram User ID (IG_ID) de la cuenta profesional
  pageId?: string; // solo informativo si la cuenta viene del flujo clásico ligado a una Página de FB
  pageAccessToken?: string; // Instagram User Access Token (flujo "Instagram API with Instagram Login")
  verifyToken?: string;
}

export interface IgStatus {
  configured: boolean;
  connected: boolean;
  username?: string;
  error?: string;
}

export type IgMediaType = 'image' | 'video' | 'audio' | 'document';

// Instagram API with Instagram Login — no requiere Página de Facebook vinculada.
const IG_HOST = 'https://graph.instagram.com';

@Injectable()
export class InstagramService {
  private readonly logger = new Logger(InstagramService.name);

  constructor(private readonly graph: MetaGraphClient) {}

  /** Envía un DM de Instagram. `to` es el Instagram-Scoped ID (IGSID) del contacto. */
  /** @param replyTo `mid` del mensaje citado; Meta lo enlaza en el chat. */
  async sendMessage(
    to: string,
    body: string,
    config: IgConfig,
    mediaUrl?: string,
    mediaType?: IgMediaType,
    replyTo?: string,
  ): Promise<string | undefined> {
    if (!to) {
      this.logger.warn('Skipping IG message — missing recipient IGSID');
      return undefined;
    }
    if (!config.pageAccessToken || !config.igBusinessAccountId) {
      // En producción no se simula: sería un "enviado" que nadie recibe (HU123).
      if (process.env.NODE_ENV === 'production')
        throw new Error(
          'La cuenta de Instagram no tiene acceso: vuelve a conectarla con «Conectar con Instagram».',
        );
      this.logger.log(
        `[MOCK IG] To: …${to.slice(-4)} (${body.length} caracteres)`,
      );
      return undefined;
    }

    if (mediaUrl && mediaType) {
      const id = await this.sendAttachment(to, mediaUrl, mediaType, config);
      // Los adjuntos de Instagram no llevan pie: el texto va en otro mensaje.
      if (!body.trim()) return id;
    }

    // El message_id vuelve como eco: con él se descarta el duplicado (HU119).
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
    mediaType: IgMediaType,
    config: IgConfig,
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

  private async post(
    config: IgConfig,
    payload: object,
  ): Promise<string | undefined> {
    const data = await this.graph.post<{ message_id?: string }>(
      `/${config.igBusinessAccountId}/messages`,
      {
        host: IG_HOST,
        accessToken: config.pageAccessToken,
        json: payload,
      },
    );
    return data?.message_id;
  }

  /** Texto con botones de respuesta rápida (HU120). */
  async sendOptions(
    to: string,
    body: string,
    options: string[],
    config: IgConfig,
  ): Promise<string | undefined> {
    if (!to || !config.pageAccessToken || !config.igBusinessAccountId)
      return undefined;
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
    config: IgConfig,
  ): Promise<string | undefined> {
    if (!to || !config.pageAccessToken || !config.igBusinessAccountId)
      return undefined;
    return this.post(config, {
      recipient: { id: to },
      messaging_type: 'RESPONSE',
      message: productCardMessage(card, imageUrl),
    });
  }

  /**
   * Preguntas frecuentes que ve quien abre el chat por primera vez (HU120).
   * Sin preguntas se borran en Meta. Lanza el error de Meta.
   */
  async setIceBreakers(config: IgConfig, questions: string[]): Promise<void> {
    if (!config.pageAccessToken) return;
    if (!questions.length) {
      await this.graph.delete('/me/messenger_profile', {
        host: IG_HOST,
        accessToken: config.pageAccessToken,
        json: { fields: ['ice_breakers'], platform: 'instagram' },
      });
      return;
    }
    await this.graph.post('/me/messenger_profile', {
      host: IG_HOST,
      accessToken: config.pageAccessToken,
      json: iceBreakersPayload(questions),
    });
  }

  /** `escribiendo…` en Instagram mientras responde el agente (HU119). Nunca lanza. */
  async setTyping(config: IgConfig, to: string, on: boolean): Promise<void> {
    await this.senderAction(config, to, on ? 'typing_on' : 'typing_off');
  }

  /** Marca como visto el chat en Instagram al abrirlo en la Bandeja (HU119). */
  async markSeen(config: IgConfig, to: string): Promise<void> {
    await this.senderAction(config, to, 'mark_seen');
  }

  private async senderAction(
    config: IgConfig,
    to: string,
    action: 'typing_on' | 'typing_off' | 'mark_seen',
  ): Promise<void> {
    if (!config.pageAccessToken || !config.igBusinessAccountId || !to) return;
    try {
      await this.post(config, { recipient: { id: to }, sender_action: action });
    } catch (err) {
      this.logger.debug(`[IG] sender_action ${action} falló: ${String(err)}`);
    }
  }

  /** Suscribe la cuenta al webhook de la app (obligatorio: Meta no envía eventos hasta que se llama esto). */
  async subscribeWebhook(
    config: IgConfig,
  ): Promise<{ success: boolean; message: string }> {
    if (!config.pageAccessToken)
      return { success: false, message: 'Falta el access token' };
    try {
      await this.graph.post('/me/subscribed_apps', {
        host: IG_HOST,
        accessToken: config.pageAccessToken,
        params: {
          subscribed_fields:
            'messages,messaging_seen,message_reactions,messaging_postbacks,messaging_referral',
        },
      });
      return { success: true, message: 'Webhook suscripto correctamente' };
    } catch (err) {
      return { success: false, message: this.errorMessage(err) };
    }
  }

  /** Quita la suscripción al webhook al borrar la cuenta en Maya (HU117). Nunca lanza. */
  async unsubscribeWebhook(config: IgConfig): Promise<boolean> {
    if (!config.pageAccessToken) return false;
    try {
      await this.graph.delete('/me/subscribed_apps', {
        host: IG_HOST,
        accessToken: config.pageAccessToken,
      });
      return true;
    } catch (err) {
      this.logger.warn(`No se pudo desuscribir IG: ${this.errorMessage(err)}`);
      return false;
    }
  }

  /**
   * Nombre y foto del contacto a partir de su IGSID.
   *
   * Instagram sí lo expone —a diferencia de WhatsApp Cloud API— porque el
   * perfil de Instagram ya es público: la foto se ve entrando a la cuenta, así
   * que dársela a la empresa con la que el usuario está hablando no añade nada.
   *
   * La URL que devuelve lleva firma temporal: hay que volver a pedirla cada
   * cierto tiempo en vez de guardarla para siempre.
   */
  async fetchContactProfile(
    igsid: string,
    config: IgConfig,
  ): Promise<{ name?: string; avatar?: string }> {
    if (!config.pageAccessToken || !igsid) return {};
    try {
      const data = await this.graph.get<{
        name?: string;
        username?: string;
        profile_pic?: string;
      }>(`/${igsid}`, {
        host: IG_HOST,
        accessToken: config.pageAccessToken,
        params: { fields: 'name,username,profile_pic' },
      });
      return {
        // El nombre puede no estar; el usuario siempre sirve de etiqueta.
        name: data.name || (data.username ? `@${data.username}` : undefined),
        avatar: data.profile_pic,
      };
    } catch {
      // El perfil es opcional: sin él la conversación se muestra con el IGSID.
      return {};
    }
  }

  async getStatus(config: IgConfig): Promise<IgStatus> {
    if (!config.igBusinessAccountId || !config.pageAccessToken) {
      return {
        configured: false,
        connected: false,
        error: 'Faltan Instagram User ID o Access Token',
      };
    }
    try {
      const data = await this.graph.get<{ username?: string }>(
        `/${config.igBusinessAccountId}`,
        {
          host: IG_HOST,
          accessToken: config.pageAccessToken,
          params: { fields: 'username' },
        },
      );
      return { configured: true, connected: true, username: data.username };
    } catch (err) {
      return {
        configured: true,
        connected: false,
        error: this.errorMessage(err),
      };
    }
  }

  private errorMessage(err: unknown): string {
    return err instanceof MetaApiError ? err.message : String(err);
  }
}
