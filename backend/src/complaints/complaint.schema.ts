import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export const COMPLAINT_TYPES = ['reclamo', 'queja'] as const;
export type ComplaintType = (typeof COMPLAINT_TYPES)[number];
export const DOC_TYPES = ['DNI', 'CE', 'PASAPORTE', 'RUC'] as const;
export type DocType = (typeof DOC_TYPES)[number];
export const GOOD_TYPES = ['servicio', 'producto'] as const;
export type GoodType = (typeof GOOD_TYPES)[number];

export interface ComplaintProvider {
  legalName: string;
  ruc: string;
  address: string;
  /** Código de identificación del establecimiento (Anexo I). */
  code: string;
}

export interface ComplaintConsumer {
  name: string;
  docType: DocType;
  docNumber: string;
  address: string;
  email: string;
  phone?: string;
  /** Padre, madre o representante, si es menor de edad. */
  guardian?: { name: string; address: string; phone: string; email: string };
}

export interface ComplaintGood {
  type: GoodType;
  description: string;
  amount?: number;
  currency?: 'PEN' | 'USD';
}

/**
 * Hoja de Reclamación del Libro de Reclamaciones virtual de Maya CRM (HU136),
 * con los campos del Anexo I del D.S. 011-2011-PCM. No es de ninguna empresa
 * cliente: es el libro de la plataforma como proveedor. Nunca se borra: la
 * norma obliga a conservarla dos años como mínimo.
 */
@Schema({ timestamps: true, collection: 'complaint_sheets' })
export class ComplaintSheet extends Document {
  @Prop({ required: true })
  year: number;

  /** Correlativo dentro del año, sin huecos. */
  @Prop({ required: true })
  number: number;

  @Prop({ type: String, enum: COMPLAINT_TYPES, required: true })
  type: ComplaintType;

  /** Copia de los datos del proveedor al registrar la hoja. */
  @Prop({ type: Object, required: true })
  provider: ComplaintProvider;

  @Prop({ type: Object, required: true })
  consumer: ComplaintConsumer;

  @Prop({ type: Object, required: true })
  good: ComplaintGood;

  @Prop({ required: true })
  detail: string;

  @Prop()
  request?: string;

  /** Reemplaza la firma: el consumidor confirmó los términos de su hoja. */
  @Prop({ type: Date, required: true })
  acceptedAt: Date;

  /** Fecha límite de respuesta (15 días hábiles). */
  @Prop({ type: Date, required: true })
  dueAt: Date;

  @Prop({ type: String, enum: ['open', 'answered'], default: 'open' })
  status: 'open' | 'answered';

  /** Observaciones y acciones adoptadas por el proveedor. */
  @Prop()
  response?: string;

  @Prop({ type: Date })
  answeredAt?: Date;

  @Prop()
  answeredBy?: string;

  /** Cuándo salió la copia al consumidor; vacío si el envío falló. */
  @Prop({ type: Date })
  copySentAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

export const ComplaintSheetSchema =
  SchemaFactory.createForClass(ComplaintSheet);
ComplaintSheetSchema.index({ year: 1, number: 1 }, { unique: true });
ComplaintSheetSchema.index({ status: 1, createdAt: -1 });
