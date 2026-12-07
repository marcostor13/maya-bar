import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export const DELETION_STATUSES = ['pending', 'done', 'rejected'] as const;
export type DeletionStatus = (typeof DELETION_STATUSES)[number];

/** Pedido de un contacto de la empresa para borrar sus datos (HU105). */
@Schema({ timestamps: true })
export class DataDeletionRequest extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Tenant', required: true, index: true })
  tenantId: Types.ObjectId;

  /** Código de seguimiento que recibe el solicitante. */
  @Prop({ required: true, unique: true })
  code: string;

  /** Teléfono tal como se guarda en contactos (`+51 999 999 999`). */
  @Prop()
  phone?: string;

  /** Solo dígitos: así se identifica la conversación de WhatsApp. */
  @Prop()
  phoneDigits?: string;

  @Prop()
  email?: string;

  @Prop()
  comment?: string;

  @Prop({ type: String, enum: DELETION_STATUSES, default: 'pending' })
  status: DeletionStatus;

  @Prop()
  reason?: string;

  @Prop({ type: Date })
  resolvedAt?: Date;

  /** Correo de quien la resolvió (no un id: borrar al usuario no la deja huérfana). */
  @Prop()
  resolvedBy?: string;

  @Prop({ type: Object })
  deleted?: { contacts: number; conversations: number };

  createdAt?: Date;
  updatedAt?: Date;
}

export const DataDeletionRequestSchema =
  SchemaFactory.createForClass(DataDeletionRequest);
DataDeletionRequestSchema.index({ tenantId: 1, status: 1, createdAt: -1 });
