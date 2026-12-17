import type { AwayMessage } from '../shared/away-message';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { hideTokens, openToken, sealToken } from '../shared/token-crypt';
import { CHANNEL_HEALTH, type ChannelHealth } from '../shared/channel-health';

@Schema({ timestamps: true })
export class InstagramAccount extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Tenant', required: true, index: true })
  tenantId: Types.ObjectId;

  @Prop({ required: true })
  label: string; // nombre legible de la cuenta

  @Prop()
  username?: string; // @usuario visible (informativo)

  // Instagram API with Instagram Login (Meta Graph API) — no requiere Página de FB
  @Prop() igBusinessAccountId?: string; // Instagram User ID (IG_ID)
  @Prop() pageId?: string; // solo informativo, flujo clásico ligado a Página (legacy)
  // Instagram User Access Token (largo plazo), cifrado en reposo (HU116).
  @Prop({ type: String, get: openToken, set: sealToken })
  pageAccessToken?: string;
  @Prop() verifyToken?: string; // token de verificación del webhook (Meta)

  @Prop({ type: Date })
  tokenExpiresAt?: Date; // vencimiento del access token (solo cuentas conectadas vía OAuth)

  /** Respuesta fuera de horario (HU122). */
  @Prop({ type: Object })
  awayMessage?: AwayMessage;

  @Prop({ default: true })
  active: boolean;

  @Prop({ default: false })
  isDefault: boolean; // cuenta usada por defecto para envíos salientes

  /** `user_id` del canje OAuth (app-scoped): llega en la desautorización (HU117). */
  @Prop({ index: true, sparse: true })
  oauthUserId?: string;

  /** Preguntas frecuentes publicadas en Instagram (ice breakers, HU120). */
  @Prop({ type: [String], default: undefined })
  iceBreakers?: string[];

  // Salud del acceso (HU116): needs_reconnect = el token ya no sirve.
  @Prop({ type: String, enum: CHANNEL_HEALTH, default: 'ok' })
  health: ChannelHealth;

  @Prop() lastError?: string;
  @Prop({ type: Date }) lastErrorAt?: Date;
  /** Cuándo se avisó a los admin del incidente actual (un aviso por incidente). */
  @Prop({ type: Date }) healthNotifiedAt?: Date;
}

export const InstagramAccountSchema =
  SchemaFactory.createForClass(InstagramAccount);
InstagramAccountSchema.set('toJSON', { transform: hideTokens });
