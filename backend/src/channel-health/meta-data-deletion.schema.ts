import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

/**
 * Solicitud de borrado de datos recibida de Meta (HU117). Se guarda para que el
 * usuario pueda consultar el estado con el código de confirmación.
 */
@Schema({ timestamps: true, collection: 'meta_data_deletions' })
export class MetaDataDeletion extends Document {
  @Prop({ required: true, unique: true })
  confirmationCode: string;

  @Prop({ required: true, enum: ['instagram', 'facebook'] })
  platform: 'instagram' | 'facebook';

  @Prop({ required: true, index: true })
  metaUserId: string;

  @Prop({ required: true, default: 'completed' })
  status: 'completed';

  /** Cuentas de Maya a las que se les quitó el token y los datos de perfil. */
  @Prop({ default: 0 })
  accounts: number;

  createdAt?: Date;
}

export const MetaDataDeletionSchema =
  SchemaFactory.createForClass(MetaDataDeletion);
