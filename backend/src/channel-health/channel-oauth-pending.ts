import { Injectable } from '@nestjs/common';
import { InjectModel, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Model, Types } from 'mongoose';
import { openToken, sealToken } from '../shared/token-crypt';

/**
 * Paso intermedio de una conexión por OAuth (HU118): las Páginas a elegir o la
 * confirmación de "Mover a esta empresa". Guarda los tokens cifrados unos
 * minutos y se borra solo (índice TTL).
 */
@Schema({ timestamps: true, collection: 'channel_oauth_pending' })
export class ChannelOAuthPending extends Document {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  tenantId: Types.ObjectId;

  @Prop({ required: true, enum: ['instagram', 'messenger'] })
  channel: 'instagram' | 'messenger';

  /** JSON cifrado con los datos del OAuth (incluye tokens). */
  @Prop({ required: true })
  payload: string;

  @Prop({ type: Date, required: true, expires: 0 })
  expiresAt: Date;
}

export const ChannelOAuthPendingSchema =
  SchemaFactory.createForClass(ChannelOAuthPending);

const TTL_MS = 15 * 60_000;

@Injectable()
export class ChannelOAuthPendingService {
  constructor(
    @InjectModel(ChannelOAuthPending.name)
    private model: Model<ChannelOAuthPending>,
  ) {}

  async create<T>(
    tenantId: string,
    channel: 'instagram' | 'messenger',
    data: T,
  ): Promise<string> {
    const doc = await this.model.create({
      tenantId: new Types.ObjectId(tenantId),
      channel,
      payload: sealToken(JSON.stringify(data)),
      expiresAt: new Date(Date.now() + TTL_MS),
    });
    return String(doc._id);
  }

  /** Lee el paso pendiente de esta empresa; null si no existe o venció. */
  async get<T>(
    id: string,
    tenantId: string,
    channel: 'instagram' | 'messenger',
  ): Promise<T | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    const doc = await this.model
      .findOne({
        _id: new Types.ObjectId(id),
        tenantId: new Types.ObjectId(tenantId),
        channel,
        expiresAt: { $gt: new Date() },
      })
      .exec();
    const json = doc ? openToken(doc.payload) : undefined;
    return json ? (JSON.parse(json) as T) : null;
  }

  async remove(id: string): Promise<void> {
    if (Types.ObjectId.isValid(id))
      await this.model.deleteOne({ _id: new Types.ObjectId(id) }).exec();
  }
}
