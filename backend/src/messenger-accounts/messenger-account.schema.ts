import type { AwayMessage } from '../shared/away-message';
import type { MessengerProfileConfig } from '../shared/meta-interactive';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { hideTokens, openToken, sealToken } from '../shared/token-crypt';
import { CHANNEL_HEALTH, type ChannelHealth } from '../shared/channel-health';
import type { MetaConversionsPrefs } from '../whatsapp-accounts/whatsapp-account.schema';

@Schema({ timestamps: true })
export class MessengerAccount extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Tenant', required: true, index: true })
  tenantId: Types.ObjectId;

  @Prop({ required: true })
  label: string; // nombre legible de la cuenta

  @Prop()
  username?: string; // @usuario de la Página (informativo)

  // Messenger Platform (Meta Graph API) — los DMs cuelgan de una Página de Facebook
  @Prop({ index: true })
  pageId?: string; // ID de la Página de Facebook

  @Prop()
  pageName?: string; // nombre de la Página tal como lo devuelve Meta

  // Page Access Token (no caduca si viene de un token de usuario largo), cifrado en reposo (HU116).
  @Prop({ type: String, get: openToken, set: sealToken })
  pageAccessToken?: string;

  @Prop({ type: Date })
  tokenExpiresAt?: Date; // vencimiento del token de usuario que originó el de Página

  /** ID app-scoped del usuario de Facebook que autorizó: llega en la desautorización (HU117). */
  @Prop({ index: true, sparse: true })
  oauthUserId?: string;

  /** Saludo, "Empezar" y menú publicados en Messenger (HU120). */
  @Prop({ type: Object })
  messengerProfile?: MessengerProfileConfig;

  /** Envío de conversiones a Meta Ads con el dataset de la Página (HU121). */
  @Prop({ type: Object })
  metaConversions?: MetaConversionsPrefs;

  /** Respuesta fuera de horario (HU122). */
  @Prop({ type: Object })
  awayMessage?: AwayMessage;

  @Prop({ default: true })
  active: boolean;

  @Prop({ default: false })
  isDefault: boolean; // cuenta usada por defecto para envíos salientes

  // Salud del acceso (HU116): needs_reconnect = el token ya no sirve.
  @Prop({ type: String, enum: CHANNEL_HEALTH, default: 'ok' })
  health: ChannelHealth;

  @Prop() lastError?: string;
  @Prop({ type: Date }) lastErrorAt?: Date;
  /** Cuándo se avisó a los admin del incidente actual (un aviso por incidente). */
  @Prop({ type: Date }) healthNotifiedAt?: Date;
}

export const MessengerAccountSchema =
  SchemaFactory.createForClass(MessengerAccount);
MessengerAccountSchema.set('toJSON', { transform: hideTokens });
