import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import type { RunCost } from './prospecting-cost';
import type { GeoArea } from './prospecting-osm';

export const SEARCH_SOURCES = ['auto', 'google_places', 'osm'] as const;
export type SearchSource = (typeof SEARCH_SOURCES)[number];

export const SEARCH_STATUSES = ['searching', 'done', 'failed'] as const;
export type SearchStatus = (typeof SEARCH_STATUSES)[number];

/**
 * Una búsqueda de prospectos: qué vende la empresa y a quién quiere venderle.
 * La IA la convierte en consultas, las fuentes devuelven empresas y la IA las
 * puntúa según encajen con los servicios. El resultado son `Prospect`.
 */
@Schema({ timestamps: true })
export class ProspectSearch extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Tenant', required: true, index: true })
  tenantId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy?: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string;

  /** Descripción completa de los servicios que ofrece la empresa. */
  @Prop({ required: true })
  services: string;

  /** Cliente ideal: sector, tamaño, señales de que nos necesita. */
  @Prop({ default: '' })
  idealCustomer: string;

  /** Ciudad, región o país donde buscar. */
  @Prop({ default: '' })
  location: string;

  @Prop({ type: [String], default: [] })
  industries: string[];

  @Prop({ default: 20 })
  maxResults: number;

  /** Canales pedidos (HU106): vacío = todos, con lo que se encuentre. */
  @Prop({ type: [String], default: [] })
  channels: string[];

  /** Indicaciones del usuario para el agente de IA. */
  @Prop({ default: '' })
  instructions: string;

  /** Fuente preferida; `auto` usa Google Places si hay key y si no OpenStreetMap. */
  @Prop({ type: String, enum: SEARCH_SOURCES, default: 'auto' })
  source: SearchSource;

  /** Zona elegida en el mapa: centro y radio. */
  @Prop({ type: Object })
  geo?: GeoArea;

  /** Programación que la lanzó (HU108). */
  @Prop({ type: Types.ObjectId, ref: 'ProspectSchedule', index: true })
  scheduleId?: Types.ObjectId;

  /** Costo estimado acumulado de la búsqueda (HU107). */
  @Prop({ type: Object })
  cost?: RunCost;

  @Prop({
    type: String,
    enum: SEARCH_STATUSES,
    default: 'searching',
    index: true,
  })
  status: SearchStatus;

  /** Consultas que generó la IA y se lanzaron contra las fuentes. */
  @Prop({ type: [String], default: [] })
  queries: string[];

  /** Perfil de cliente ideal que resumió la IA; se reutiliza en el material. */
  @Prop({ default: '' })
  idealProfile: string;

  /** Fuentes que respondieron: google_places, serper, osm, ai. */
  @Prop({ type: [String], default: [] })
  sources: string[];

  /** Paso en curso, para mostrar el progreso. */
  @Prop({ default: '' })
  progress: string;

  @Prop({ default: 0 })
  found: number;

  @Prop()
  error?: string;

  @Prop({ default: 0 })
  attempts: number;

  @Prop({ type: Date })
  lockedUntil?: Date | null;
}

export const ProspectSearchSchema =
  SchemaFactory.createForClass(ProspectSearch);
ProspectSearchSchema.index({ tenantId: 1, createdAt: -1 });
// Una programación no tiene dos ejecuciones buscando a la vez (HU108).
ProspectSearchSchema.index(
  { scheduleId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: 'searching',
      scheduleId: { $exists: true },
    },
  },
);
