import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

/**
 * Qué se le reporta a la plataforma de anuncios:
 * - `conversation`: llegó un chat desde un anuncio (solo a Meta, HU109).
 * - `lead`: la oportunidad se calificó (hay intención real).
 * - `schedule`: se agendó una cita o una reserva.
 * - `purchase`: se cobró (oportunidad ganada).
 */
export const CONVERSION_EVENTS = [
  'conversation',
  'lead',
  'schedule',
  'purchase',
] as const;
export type ConversionEventType = (typeof CONVERSION_EVENTS)[number];

/** Objeto de negocio que dispara la conversión; junto al id, deduplica. */
export const CONVERSION_REF_TYPES = [
  'lead',
  'reservation',
  'manual',
  'conversation',
  // Compra pagada en el checkout de la plataforma (HU111).
  'checkout',
  // Pedido pagado en la tienda WooCommerce de la empresa (HU154).
  'store_order',
] as const;
export type ConversionRefType = (typeof CONVERSION_REF_TYPES)[number];

/**
 * A quién se avisa (ADR 0006): un documento por destino, cada uno con su
 * estado y sus reintentos.
 * - `ignia`: sistema de atribución externo (`CONVERSIONS_URL`).
 * - `meta`: API de conversiones de Meta para mensajería, al dataset de la WABA.
 */
export const CONVERSION_DESTINATIONS = ['ignia', 'meta'] as const;
export type ConversionDestination = (typeof CONVERSION_DESTINATIONS)[number];

export const CONVERSION_STATUSES = ['pending', 'sent', 'failed'] as const;
export type ConversionStatus = (typeof CONVERSION_STATUSES)[number];

/**
 * Conversión pendiente de avisar (o ya avisada) al sistema de atribución.
 *
 * Se guarda en Mongo antes de salir a la red: si el destino está caído o el
 * proceso se muere en mitad de un despliegue, el evento sigue ahí y se
 * reintenta. Un cobro que no se reporta es dinero que la campaña no se anota.
 */
@Schema({ timestamps: true })
export class ConversionEvent extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Tenant', required: true, index: true })
  tenantId: Types.ObjectId;

  @Prop({ type: String, required: true, enum: CONVERSION_EVENTS })
  event: ConversionEventType;

  @Prop({ type: String, required: true, enum: CONVERSION_REF_TYPES })
  refType: ConversionRefType;

  @Prop({ required: true })
  refId: string;

  @Prop({ type: String, enum: CONVERSION_DESTINATIONS, default: 'ignia' })
  destination: ConversionDestination;

  /** Cuenta de WhatsApp por la que se manda a Meta (destino `meta`). */
  @Prop({ type: Types.ObjectId })
  waAccountId?: Types.ObjectId;

  /** Página de Messenger por la que se manda a Meta (HU121). */
  @Prop({ type: Types.ObjectId })
  msAccountId?: Types.ObjectId;

  /** Id del cliente en esa Página (PSID): con él Meta casa el chat del anuncio. */
  @Prop() psid?: string;

  // --- Atribución (de dónde salió el cliente) ---
  @Prop() ctwaClid?: string;
  @Prop() adId?: string;
  @Prop() sourceUrl?: string;

  // --- Contacto, tal como se manda ---
  @Prop() contactName?: string;
  @Prop() phone?: string;
  @Prop() email?: string;

  @Prop({ default: 0 })
  value: number;

  @Prop({ default: 'PEN' })
  currency: string;

  @Prop()
  notes?: string;

  @Prop({ type: Date, default: Date.now })
  occurredAt: Date;

  // --- Entrega ---
  @Prop({
    type: String,
    enum: CONVERSION_STATUSES,
    default: 'pending',
    index: true,
  })
  status: ConversionStatus;

  @Prop({ default: 0 })
  attempts: number;

  @Prop()
  lastError?: string;

  @Prop({ type: Date, default: Date.now, index: true })
  nextAttemptAt: Date;

  @Prop({ type: Date })
  sentAt?: Date;
}

export const ConversionEventSchema =
  SchemaFactory.createForClass(ConversionEvent);

// Una conversión por hecho de negocio y destino: mover una oportunidad a
// "Calificado", sacarla y volverla a meter no puede reportarse dos veces.
ConversionEventSchema.index(
  { tenantId: 1, event: 1, refType: 1, refId: 1, destination: 1 },
  { unique: true },
);
/** Índice anterior a HU109 (sin destino): se elimina al arrancar. */
export const LEGACY_UNIQUE_INDEX = 'tenantId_1_event_1_refType_1_refId_1';
ConversionEventSchema.index({ tenantId: 1, createdAt: -1 });
