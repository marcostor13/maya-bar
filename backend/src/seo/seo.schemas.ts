import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export interface TechIssue {
  url: string;
  /** Código estable para comparar corridas: `status`, `noindex`, `canonical`… */
  code: string;
  detail: string;
}

export interface GeoAnswer {
  questionId: string;
  question: string;
  provider: 'claude' | 'openai';
  model: string;
  /** El texto nombra a Maya CRM. */
  mentioned: boolean;
  /** Entre las fuentes citadas hay una URL de mayacrm.site. */
  cited: boolean;
  competitors: string[];
  sources: string[];
  excerpt: string;
  error?: string;
}

export interface GscRow {
  key: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export interface GscSummary {
  startDate: string;
  endDate: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
  queries: GscRow[];
  pages: GscRow[];
}

export type SeoPart = 'technical' | 'indexnow' | 'geo' | 'gsc';

/** Una corrida diaria del monitoreo SEO/GEO (HU103). Un documento por día. */
@Schema({ collection: 'seo_runs', timestamps: true })
export class SeoRun extends Document {
  /** Día en Lima (AAAA-MM-DD): una sola corrida por día. */
  @Prop({ required: true, unique: true })
  date: string;

  @Prop({ type: String, default: 'running' })
  status: 'running' | 'done';

  @Prop({ type: String, default: 'cron' })
  trigger: 'cron' | 'manual';

  @Prop({ type: Object })
  technical?: {
    checked: number;
    issues: TechIssue[];
    /** `lastmod` de cada URL del sitemap, para IndexNow (R3). */
    lastmods: Record<string, string>;
  };

  @Prop({ type: Object })
  indexnow?: { sent: string[]; status?: number };

  @Prop({ type: [Object], default: [] })
  geo: GeoAnswer[];

  @Prop({ type: Object })
  gsc?: GscSummary | { configured: false };

  /** Partes que fallaron, con el mensaje (sin secretos). */
  @Prop({ type: Object, default: {} })
  failures: Partial<Record<SeoPart, string>>;

  @Prop({ type: [String], default: [] })
  alerts: string[];

  @Prop()
  emailedAt?: Date;

  @Prop()
  finishedAt?: Date;

  createdAt?: Date;
}
export const SeoRunSchema = SchemaFactory.createForClass(SeoRun);

/** Configuración del monitoreo (un único documento, `key: 'main'`). */
@Schema({ collection: 'seo_config', timestamps: true })
export class SeoConfig extends Document {
  @Prop({ required: true, unique: true, default: 'main' })
  key: string;

  @Prop()
  notifyEmail?: string;

  @Prop({ default: 6 })
  questionsPerDay: number;

  /** JSON de la cuenta de servicio de Google, cifrado con SecretBox. */
  @Prop()
  gscCredentials?: string;

  /** Propiedad de Search Console, p. ej. `sc-domain:mayacrm.site`. */
  @Prop({ default: 'sc-domain:mayacrm.site' })
  gscProperty: string;

  /** Siguiente pregunta del banco (rotación). */
  @Prop({ default: 0 })
  geoCursor: number;

  @Prop()
  lastManualRunAt?: Date;

  /** Último borrador pedido a mano (HU104). */
  @Prop()
  lastDraftAt?: Date;
}
export const SeoConfigSchema = SchemaFactory.createForClass(SeoConfig);

export interface GuideSection {
  h2: string;
  paragraphs: string[];
  items: string[];
  steps: string[];
}

export interface GuideFaq {
  q: string;
  a: string;
}

/** Guía con la forma de `ContentPage` del frontend (HU104). */
export interface GuidePage {
  title: string;
  description: string;
  h1: string;
  answer: string;
  sections: GuideSection[];
  faqs: GuideFaq[];
  /** Rutas de páginas existentes, sin barra inicial. */
  related: string[];
}

/** Guía redactada por IA cada semana; solo se publica con aprobación (HU104). */
@Schema({ collection: 'seo_drafts', timestamps: true })
export class SeoDraft extends Document {
  /** Ruta sin barra inicial: `guias/<slug>`. */
  @Prop({ required: true, unique: true })
  slug: string;

  @Prop({ type: String, default: 'draft', index: true })
  status: 'draft' | 'published' | 'rejected';

  /** Palabra clave objetivo y por qué se eligió el tema. */
  @Prop()
  keyword?: string;

  @Prop()
  reason?: string;

  @Prop({ type: Object, required: true })
  page: GuidePage;

  @Prop()
  aiModel?: string;

  @Prop()
  publishedAt?: Date;

  createdAt?: Date;
  updatedAt?: Date;
}
export const SeoDraftSchema = SchemaFactory.createForClass(SeoDraft);
