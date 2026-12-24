import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import type { StoreProductFull } from '../ai-agents/store/woo-store.service';

/** Producto público de una tienda, para buscarlo por palabras (HU133). */
@Schema({ collection: 'store_products' })
export class StoreProductDoc extends Document {
  /** Origen de la tienda: https://mitienda.com. Se comparte: es información pública. */
  @Prop({ required: true })
  base: string;

  @Prop({ required: true })
  productId: number;

  @Prop({ type: Object, required: true })
  data: StoreProductFull;

  /** Lectura que lo vio por última vez: lo que no aparece en ella se borra. */
  @Prop({ required: true })
  run: string;
}
export const StoreProductSchema = SchemaFactory.createForClass(StoreProductDoc);
StoreProductSchema.index({ base: 1, productId: 1 }, { unique: true });

/** Estado de la copia del catálogo de una tienda (HU133). */
@Schema({ collection: 'store_catalogs', timestamps: true })
export class StoreCatalog extends Document {
  @Prop({ required: true, unique: true })
  base: string;

  @Prop({ default: 0 })
  count: number;

  @Prop({ type: Date })
  syncedAt?: Date;

  /** Último cambio que entró por la lectura de recientes (HU137). */
  @Prop({ type: Date })
  recentAt?: Date;

  /** Último intento, haya terminado bien o no. */
  @Prop({ type: Date })
  attemptedAt?: Date;

  /** Mientras no venza, otra lectura no empieza. */
  @Prop({ type: Date, default: null })
  lockedUntil?: Date | null;

  @Prop({ type: String, default: null })
  lastError?: string | null;
}
export const StoreCatalogSchema = SchemaFactory.createForClass(StoreCatalog);
