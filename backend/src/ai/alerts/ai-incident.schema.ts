import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import type { AiFailureKind } from './ai-failure';

/**
 * Una caída de la IA (HU150). Hay un documento por clave, y se reabre: así el
 * índice único evita correos repetidos aunque haya varias instancias. No guarda
 * el texto del proveedor, que puede traer parte de la clave.
 */
@Schema({ collection: 'ai_incidents', timestamps: true })
export class AiIncident extends Document {
  @Prop({ required: true, unique: true })
  key: string;

  @Prop({ type: String, required: true })
  kind: AiFailureKind;

  @Prop({ required: true })
  provider: string;

  @Prop()
  aiModel?: string;

  /** Dueño de la clave: `byok` la empresa; `platform` y `credits`, Maya. */
  @Prop({ type: String, required: true })
  source: 'byok' | 'platform' | 'credits';

  /** Empresas a las que les falló. */
  @Prop({ type: [String], default: [] })
  tenants: string[];

  /** Qué dejó de funcionar: «Agente X», «Campañas y textos»… */
  @Prop({ type: [String], default: [] })
  uses: string[];

  /** A alguien no lo cubrió otro proveedor. */
  @Prop({ default: false })
  uncovered: boolean;

  /** Proveedor que respondió en su lugar en el último fallo. */
  @Prop({ type: String, default: null })
  servedBy: string | null;

  @Prop({ default: true })
  open: boolean;

  @Prop({ required: true })
  openedAt: Date;

  @Prop({ required: true })
  lastFailAt: Date;

  @Prop()
  resolvedAt?: Date;

  /** Falta mandar el correo de «resuelto». */
  @Prop({ default: false })
  resolvedPending: boolean;

  /** Se cerró por llevar un día sin fallar, no por una respuesta correcta. */
  @Prop({ default: false })
  expired: boolean;

  /** Último correo de esta clave, también de caídas anteriores. */
  @Prop({ type: Date, default: null })
  lastMailAt: Date | null;

  /** Último aviso enviado de esta caída. */
  @Prop({ type: Date, default: null })
  notifiedAt: Date | null;

  /** Desde cuándo toca el siguiente correo. */
  @Prop({ required: true, index: true })
  notifyAt: Date;

  /** Intentos y destinatarios ya servidos del correo en curso. */
  @Prop({ default: 0 })
  attempts: number;

  @Prop({ type: [String], default: [] })
  delivered: string[];
}

export const AiIncidentSchema = SchemaFactory.createForClass(AiIncident);
