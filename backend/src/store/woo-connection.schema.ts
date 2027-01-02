import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

/** Autorización pedida y aún no entregada por WooCommerce. */
export interface PendingWooAuth {
  /** SHA-256 del código: en claro solo viaja a la tienda. */
  hash: string;
  storeUrl: string;
  expiresAt: Date;
  userId: string;
}

/** Tienda WooCommerce de la empresa, con claves de solo lectura (HU134). */
@Schema({ collection: 'woo_connections', timestamps: true })
export class WooConnection extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Tenant', required: true, unique: true })
  tenantId: Types.ObjectId;

  @Prop({ type: String })
  storeUrl?: string;

  /** Cifradas con SecretBox. */
  @Prop({ type: String })
  consumerKey?: string;

  @Prop({ type: String })
  consumerSecret?: string;

  @Prop({ type: Date })
  connectedAt?: Date;

  @Prop({ type: String })
  connectedBy?: string;

  @Prop({ type: String, default: null })
  lastError?: string | null;

  /** Hasta cuándo se leyeron los pedidos que vienen de anuncios (HU154). */
  @Prop({ type: Date })
  salesSyncedTo?: Date;

  @Prop({ type: Date })
  salesClaimedAt?: Date;

  @Prop({ type: Object })
  pending?: PendingWooAuth;
}

export const WooConnectionSchema = SchemaFactory.createForClass(WooConnection);
WooConnectionSchema.index({ 'pending.hash': 1 }, { sparse: true });
