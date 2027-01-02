import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type AdSaleDocument = HydratedDocument<AdSale>;

/**
 * Pedido pagado de la tienda que llegó por un enlace del agente desde un
 * anuncio (HU154). Sin nombre, teléfono ni correo del comprador.
 */
@Schema({ collection: 'ad_sales', timestamps: true })
export class AdSale {
  @Prop({ type: Types.ObjectId, ref: 'Tenant', required: true })
  tenantId: Types.ObjectId;

  /** Dominio de la tienda: dos tiendas pueden repetir número de pedido. */
  @Prop({ required: true })
  store: string;

  @Prop({ required: true })
  orderId: string;

  @Prop({ required: true })
  adId: string;

  /** Canal del chat (`utm_medium`). */
  @Prop()
  channel?: string;

  @Prop({ required: true })
  amount: number;

  @Prop({ required: true })
  currency: string;

  @Prop({ required: true })
  orderedAt: Date;
}

export const AdSaleSchema = SchemaFactory.createForClass(AdSale);
AdSaleSchema.index({ tenantId: 1, store: 1, orderId: 1 }, { unique: true });
AdSaleSchema.index({ tenantId: 1, orderedAt: -1 });
