import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type CouponDocument = HydratedDocument<Coupon>;

/** Cupón de descuento (HU54). `used` cuenta reservas vivas y canjes. */
@Schema({ collection: 'coupons', timestamps: true })
export class Coupon {
  /** En mayúsculas, sin espacios. */
  @Prop({ required: true, unique: true })
  code: string;

  @Prop({ required: true, enum: ['percent', 'fixed'] })
  type: 'percent' | 'fixed';

  /** Porcentaje (1–100) o monto fijo sin IGV en la moneda del cobro. */
  @Prop({ required: true })
  value: number;

  /** Monto fijo: moneda en que vale. */
  @Prop()
  currency?: 'PEN' | 'USD';

  /** Vacío = todos. */
  @Prop({ type: [String], default: [] })
  plans: string[];

  @Prop({ type: [String], default: [] })
  periods: string[];

  /** HU100: qué descuenta. Sin valor = el plan (cupones de HU54). */
  @Prop({ enum: ['plan', 'setup'] })
  appliesTo?: 'plan' | 'setup';

  /** HU100: paquetes de implementación en que vale (vacío = todos). */
  @Prop({ type: [String], default: [] })
  setups: string[];

  @Prop({ required: true, enum: ['once', 'months', 'forever'] })
  duration: 'once' | 'months' | 'forever';

  @Prop()
  durationMonths?: number;

  /** Sin tope si no se indica. */
  @Prop()
  maxUses?: number;

  @Prop({ default: 0 })
  used: number;

  @Prop()
  validFrom?: Date;

  @Prop()
  validUntil?: Date;

  @Prop({ default: true })
  active: boolean;

  /** HU153: retirado por el sistema una sola vez; reactivarlo en el panel lo respeta. */
  @Prop()
  retiredAt?: Date;

  /** Texto público (landing, checkout). */
  @Prop()
  label?: string;

  /** HU132: cupón de referido de esta empresa (uno por empresa). */
  @Prop({ type: Types.ObjectId, ref: 'Tenant' })
  referrerTenantId?: Types.ObjectId;
}

export const CouponSchema = SchemaFactory.createForClass(Coupon);
CouponSchema.index(
  { referrerTenantId: 1 },
  {
    unique: true,
    partialFilterExpression: { referrerTenantId: { $exists: true } },
  },
);
