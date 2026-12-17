import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { hideTokens, openToken, sealToken } from '../shared/token-crypt';

/** Ajustes locales de las llamadas (lo que vive en Meta se lee de su API). */
export interface CallingPrefs {
  /** Segundos que suena antes de darla por perdida (15–60). */
  ringTimeoutSec: number;
  /** Responder por WhatsApp a las llamadas perdidas. */
  missedReplyEnabled: boolean;
  missedReplyText?: string;
  /** Agente de IA que contesta por voz (HU73). */
  voiceAgent?: VoiceAgentPrefs;
}

export interface VoiceAgentPrefs {
  enabled: boolean;
  agentId?: string;
  /**
   * `fallback`: si nadie contesta en el tiempo de timbre.
   * `outside_hours`: al instante fuera del horario (dentro, suena para el equipo).
   * `always`: siempre contesta el agente.
   */
  mode: 'fallback' | 'outside_hours' | 'always';
  /** Horario de atención humano, hora de Lima (0–24) y días (0 = domingo). */
  hoursFrom: number;
  hoursTo: number;
  days: number[];
  /** Avisar al empezar que la llamada se transcribe. */
  announce: boolean;
}

/**
 * Envío de conversiones a Meta Ads (HU109): API de conversiones para
 * mensajería, contra el dataset de la WABA de esta cuenta.
 */
export interface MetaConversionsPrefs {
  enabled: boolean;
  datasetId?: string;
  enabledAt?: Date;
  /** Eventos aceptados por Meta desde que se activó. */
  sent?: number;
  lastSentAt?: Date;
  /** Último rechazo de Meta, para que el usuario sepa qué arreglar. */
  lastError?: string;
  lastErrorAt?: Date;
}

/**
 * Público personalizado de compradores en Meta Ads (HU113): teléfonos con
 * hash de los contactos con una venta, en la cuenta publicitaria elegida.
 */
export interface MetaAudiencePrefs {
  enabled: boolean;
  /** Id numérico de la cuenta publicitaria, sin `act_`. */
  adAccountId: string;
  adAccountName?: string;
  audienceId?: string;
  /** Teléfonos subidos en la última sincronización. */
  uploaded?: number;
  lastSyncAt?: Date;
  lastError?: string;
  lastErrorAt?: Date;
}

export const DEFAULT_CALLING_PREFS: CallingPrefs = {
  ringTimeoutSec: 30,
  missedReplyEnabled: false,
};

@Schema({ timestamps: true })
export class WhatsAppAccount extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Tenant', required: true, index: true })
  tenantId: Types.ObjectId;

  @Prop({ required: true })
  label: string; // nombre legible de la cuenta

  @Prop({ required: true, enum: ['cloudapi'] })
  provider: string;

  @Prop()
  phoneNumber?: string; // número visible (informativo)

  // WhatsApp Cloud API
  @Prop() waPhoneNumberId?: string;
  // Cifrado en reposo (HU116); nunca sale en la API.
  @Prop({ type: String, get: openToken, set: sealToken })
  waAccessToken?: string;
  @Prop() waBusinessAccountId?: string;
  @Prop() waVerifyToken?: string; // token de verificación del webhook (Meta)
  /**
   * Secreto de la app de Meta propia de la empresa (solo cuentas con URL de
   * webhook por cuenta). Firma los webhooks; nunca sale en la API.
   */
  @Prop({ select: false }) waAppSecret?: string;

  @Prop({ type: Object })
  calling?: CallingPrefs;

  @Prop({ type: Object })
  metaConversions?: MetaConversionsPrefs;

  @Prop({ type: Object })
  metaAudience?: MetaAudiencePrefs;

  @Prop({ type: Date })
  tokenExpiresAt?: Date; // vencimiento del access token (solo cuentas conectadas vía OAuth)

  @Prop({ default: true })
  active: boolean;

  @Prop({ default: false })
  isDefault: boolean; // cuenta usada por campañas y demás envíos salientes
}

export const WhatsAppAccountSchema =
  SchemaFactory.createForClass(WhatsAppAccount);
WhatsAppAccountSchema.set('toJSON', { transform: hideTokens });
