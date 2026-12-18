import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

/** Eventos del popup de Embedded Signup que se guardan (HU125). */
export const WA_SIGNUP_EVENTS = [
  'OPEN',
  'FINISH',
  'FINISH_ONLY_WABA',
  'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING',
  'NO_CODE',
  'CANCEL',
  'ERROR',
] as const;
export type WaSignupEventName = (typeof WA_SIGNUP_EVENTS)[number];

/** Eventos FINISH: Meta dio el alta por hecha. */
export const WA_FINISH_EVENTS: WaSignupEventName[] = [
  'FINISH',
  'FINISH_ONLY_WABA',
  'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING',
];

/**
 * Lo que pasó en cada alta de WhatsApp con Meta, sin tokens ni códigos
 * (HU125). Sirve para diagnosticar y para retomar un alta sin código.
 */
@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class WaSignupEvent extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Tenant', required: true, index: true })
  tenantId: Types.ObjectId;

  @Prop({ type: Types.ObjectId })
  userId?: Types.ObjectId;

  @Prop({ type: String, required: true, enum: WA_SIGNUP_EVENTS })
  event: WaSignupEventName;

  /** Paso en que se canceló (CANCEL). */
  @Prop() step?: string;
  @Prop() errorMessage?: string;
  @Prop() errorCode?: string;

  @Prop({ index: true }) wabaId?: string;
  @Prop() phoneNumberId?: string;
  @Prop() businessId?: string;
  @Prop() coexistence?: boolean;

  /** Meta confirmó el alta por webhook (`account_update`). */
  @Prop({ type: Date }) metaConfirmedAt?: Date;
  /** La cuenta quedó conectada en Maya. */
  @Prop({ type: Date }) connectedAt?: Date;

  createdAt?: Date;
}

export const WaSignupEventSchema = SchemaFactory.createForClass(WaSignupEvent);
// Solo diagnóstico reciente: 7 días.
WaSignupEventSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: 7 * 24 * 3600 },
);
