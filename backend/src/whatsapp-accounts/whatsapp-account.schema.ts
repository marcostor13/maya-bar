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

/** Resultado de dejar el número listo tras el alta (HU125). */
export interface WaSetupState {
  /** Número registrado en Cloud API (en coexistencia no hace falta). */
  registered: boolean;
  registerError?: string;
  /** Meta rechazó el PIN: el número ya tenía otro y hay que pedírselo al usuario. */
  needsPin?: boolean;
  /** Webhook suscrito en la WABA (`subscribed_apps`). */
  webhook: boolean;
  webhookError?: string;
  checkedAt: Date;
}

/** Estado de la cuenta en Meta (HU125): revisión, nombre, calidad, pago. */
export interface WaMetaStatus {
  /** PENDING | APPROVED | REJECTED (revisión de la empresa por política). */
  accountReview?: string;
  /** verified | pending | not_verified… (verificación del negocio). */
  businessVerification?: string;
  /** APPROVED | PENDING_REVIEW | DECLINED… (nombre visible). */
  nameStatus?: string;
  requestedName?: string;
  nameRejection?: string;
  /** GREEN | YELLOW | RED | UNKNOWN. */
  quality?: string;
  /** TIER_250 | TIER_1K… */
  messagingLimit?: string;
  /** Hay método de pago en la WABA (necesario para plantillas). */
  paymentMethod?: boolean;
  updatedAt?: Date;
  error?: string;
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

  /**
   * PIN de verificación en dos pasos con que se registró el número (HU125).
   * Cifrado en reposo; nunca sale en la API salvo pidiéndolo un admin.
   */
  @Prop({ type: String, get: openToken, set: sealToken })
  registrationPin?: string;

  @Prop({ type: Object })
  setup?: WaSetupState;

  @Prop({ type: Object })
  metaStatus?: WaMetaStatus;

  /** Primer mensaje recibido por este número (HU125, paso de prueba). */
  @Prop({ type: Date })
  firstInboundAt?: Date;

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
