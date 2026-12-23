import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ReferralDocument = HydratedDocument<Referral>;

/**
 * Referido (HU132): una empresa nueva que pagó con el cupón de otra. Uno por
 * sesión de pago (`sessionPublicId` único): un aviso de pago repetido no
 * vuelve a premiar.
 */
@Schema({ collection: 'referrals', timestamps: true })
export class Referral {
  @Prop({ type: Types.ObjectId, ref: 'Tenant', required: true, index: true })
  referrerTenantId: Types.ObjectId;

  /** Única: una empresa recomendada premia una sola vez, aunque pague dos veces. */
  @Prop({ type: Types.ObjectId, ref: 'Tenant', required: true, unique: true })
  referredTenantId: Types.ObjectId;

  @Prop({ required: true, unique: true })
  sessionPublicId: string;

  @Prop({ required: true })
  couponCode: string;

  @Prop()
  plan?: string;

  /** `credited`: se sumó el mes, solo o a mano (`appliedAt`). `pending`: hay que aplicarlo a mano. */
  @Prop({ required: true, enum: ['credited', 'pending'] })
  status: 'credited' | 'pending';

  /** Nuevo fin de periodo de quien recomendó, si se acreditó. */
  @Prop()
  creditedUntil?: Date;

  /** Por qué quedó pendiente. */
  @Prop()
  pendingReason?: string;

  /** Premio aplicado a mano por un SUPERADMIN: cuándo y quién. */
  @Prop()
  appliedAt?: Date;

  @Prop()
  appliedBy?: string;
}

export const ReferralSchema = SchemaFactory.createForClass(Referral);
