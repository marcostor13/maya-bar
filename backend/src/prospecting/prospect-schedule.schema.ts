import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { SEARCH_SOURCES, type SearchSource } from './prospect-search.schema';
import type { GeoArea } from './prospecting-osm';

export const EVERY_UNITS = ['hours', 'days', 'weeks'] as const;
export type EveryUnit = (typeof EVERY_UNITS)[number];

const UNIT_MINUTES: Record<EveryUnit, number> = {
  hours: 60,
  days: 60 * 24,
  weeks: 60 * 24 * 7,
};
export const MIN_INTERVAL_MINUTES = 60;
export const MAX_INTERVAL_MINUTES = UNIT_MINUTES.weeks * 12;

export const intervalMinutes = (value: number, unit: EveryUnit) =>
  value * UNIT_MINUTES[unit];

/**
 * Prospección programada (HU108): el mismo perfil de una búsqueda, que el
 * worker relanza cada `intervalMinutes`. Cada ejecución es una `ProspectSearch`.
 */
@Schema({ timestamps: true })
export class ProspectSchedule extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Tenant', required: true, index: true })
  tenantId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy?: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true })
  services: string;

  @Prop({ default: '' })
  idealCustomer: string;

  @Prop({ default: '' })
  location: string;

  @Prop({ type: Object })
  geo?: GeoArea;

  @Prop({ type: [String], default: [] })
  industries: string[];

  @Prop({ type: [String], default: [] })
  channels: string[];

  @Prop({ default: '' })
  instructions: string;

  @Prop({ type: String, enum: SEARCH_SOURCES, default: 'auto' })
  source: SearchSource;

  /** Empresas a guardar en cada ejecución. */
  @Prop({ default: 20 })
  maxResults: number;

  @Prop({ required: true, min: 1 })
  everyValue: number;

  @Prop({ type: String, enum: EVERY_UNITS, required: true })
  everyUnit: EveryUnit;

  @Prop({ required: true })
  intervalMinutes: number;

  @Prop({ default: true, index: true })
  active: boolean;

  @Prop({ type: Date, index: true })
  nextRunAt: Date;

  @Prop({ type: Date })
  lastRunAt?: Date;

  @Prop({ type: Types.ObjectId, ref: 'ProspectSearch' })
  lastSearchId?: Types.ObjectId;

  @Prop({ default: 0 })
  runs: number;

  @Prop({ default: 0 })
  totalFound: number;

  /** Costo estimado acumulado de todas sus ejecuciones, en US$. */
  @Prop({ default: 0 })
  totalCostUsd: number;

  /** Tope de gasto acumulado: al alcanzarlo la programación se pausa. */
  @Prop()
  maxCostUsd?: number;

  @Prop({ default: 0 })
  consecutiveFailures: number;

  /** Ejecuciones seguidas que no trajeron empresas nuevas. */
  @Prop({ default: 0 })
  consecutiveEmpty: number;

  /** Por qué se pausó o falló la última vez. */
  @Prop()
  lastError?: string;
}

export const ProspectScheduleSchema =
  SchemaFactory.createForClass(ProspectSchedule);
ProspectScheduleSchema.index({ active: 1, nextRunAt: 1 });
