import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

/** Redes donde se publica. `blog` es la guía en mayacrm.site/guias. */
export const CHANNELS = [
  'blog',
  'linkedin',
  'facebook',
  'instagram',
  'tiktok',
  'youtube',
] as const;
export type Channel = (typeof CHANNELS)[number];
export type SocialChannel = Exclude<Channel, 'blog'>;

/** Pilares del calendario: rotan para no repetir siempre el mismo tipo de pieza. */
export const PILLARS = {
  'ventas-whatsapp': 'Consejos para vender por WhatsApp',
  industria:
    'Caso por industria (academias, clínicas, inmobiliarias, tiendas…)',
  funcion: 'Una función de Maya CRM explicada con un caso real',
  'costos-meta': 'Costos y reglas de WhatsApp e Instagram (Meta)',
  'agentes-ia': 'Agentes de IA que atienden y venden',
  comparativa: 'Cómo elegir un CRM: criterios y comparaciones honestas',
} as const;
export type Pillar = keyof typeof PILLARS;

/** Resultado de «Comprobar conexión» (HU138): solo lecturas, nunca publica. */
export interface ChannelCheck {
  /** `error`: la red no respondió; no dice nada de la conexión. */
  state: 'ok' | 'missing' | 'error';
  /** Permisos, cuenta o aprobaciones que faltan para publicar. */
  missing: string[];
  /** Avisos que no impiden publicar (vencimiento, privacidad…). */
  notes: string[];
  at: Date;
}

/** Si la publicación aceptada por la red de verdad salió (HU138). */
export interface PostVerification {
  /**
   * `processing` se vuelve a consultar; `limited` existe pero falta un paso o no
   * es pública; `unverifiable` no se pudo confirmar.
   */
  state: 'processing' | 'verified' | 'limited' | 'unverifiable';
  detail: string;
  checkedAt?: Date;
}

/** Credenciales de una red, cifradas con SecretBox (nunca en claro). */
export interface ChannelSettings {
  enabled: boolean;
  /** Hora local de Lima (HH:mm) a la que se publica. */
  time: string;
  /** Página de Facebook, usuario de Instagram, URN de LinkedIn o canal de YouTube. */
  accountId?: string;
  /** Nombre legible de la cuenta conectada (lo pone «Conectar»). */
  accountName?: string;
  /** JSON cifrado con los secretos de la red (token, refresh token, client secret…). */
  secret?: string;
  /** TikTok: `direct` publica; `inbox` lo deja en borradores de la app. */
  tiktokMode?: 'direct' | 'inbox';
  /** TikTok sin auditoría solo admite `SELF_ONLY`. */
  privacy?: string;
  /** Instagram: además del carrusel, publica el video como reel. */
  reel?: boolean;
  /** Último error de credenciales (token vencido, permiso faltante). */
  authError?: string;
  check?: ChannelCheck;
}

export type ChannelMap = Record<Channel, ChannelSettings>;

export const DEFAULT_TIMES: Record<Channel, string> = {
  blog: '08:00',
  linkedin: '08:30',
  facebook: '12:00',
  instagram: '12:00',
  tiktok: '19:00',
  youtube: '19:00',
};

/** Configuración única del piloto automático (HU130). */
@Schema({ collection: 'content_config', timestamps: true })
export class ContentConfig extends Document {
  @Prop({ required: true, unique: true, default: 'main' })
  key: string;

  /** Apagado por defecto: el superadmin lo enciende cuando lo revisó. */
  @Prop({ default: false })
  enabled: boolean;

  /** `review`: solo se publica lo aprobado. `auto`: se publica salvo rechazo. */
  @Prop({ type: String, default: 'review' })
  mode: 'review' | 'auto';

  /** Días con pieza (0 = domingo … 6 = sábado). */
  @Prop({ type: [Number], default: [1, 2, 3, 4, 5, 6] })
  days: number[];

  /** Redes que publican el sábado (el resto, solo de lunes a viernes). */
  @Prop({ type: [String], default: ['blog', 'instagram'] })
  saturdayChannels: Channel[];

  @Prop({ type: [String], default: Object.keys(PILLARS) })
  pillars: Pillar[];

  @Prop({ type: Object, default: {} })
  channels: Partial<ChannelMap>;

  /** Correo de avisos; vacío = el del monitor SEO. */
  @Prop({ default: '' })
  notifyEmail: string;

  /** Tope diario de llamadas a la IA (generación + evaluación + plan). */
  @Prop({ default: 12 })
  maxAiCallsPerDay: number;

  @Prop({ type: Object, default: {} })
  aiCalls: { day?: string; count?: number };

  /** Credenciales de la app de cada red para «Conectar» (secreto cifrado). */
  @Prop({ type: Object, default: {} })
  apps: Partial<
    Record<
      'linkedin' | 'tiktok' | 'youtube',
      { clientId: string; clientSecret: string }
    >
  >;
}
export const ContentConfigSchema = SchemaFactory.createForClass(ContentConfig);

/** Tema de un día del calendario editorial. */
@Schema({ collection: 'content_topics', timestamps: true })
export class ContentTopic extends Document {
  /** Día en Lima (AAAA-MM-DD). */
  @Prop({ required: true, unique: true })
  day: string;

  @Prop({ type: String, required: true })
  pillar: Pillar;

  @Prop({ required: true })
  topic: string;

  @Prop({ default: '' })
  angle: string;

  @Prop({ default: '' })
  keyword: string;

  /** `plan` lo eligió la IA; `manual` lo escribió el superadmin. */
  @Prop({ type: String, default: 'plan' })
  source: 'plan' | 'manual';
}
export const ContentTopicSchema = SchemaFactory.createForClass(ContentTopic);

export interface Slide {
  title: string;
  body: string;
}

export interface Derivatives {
  linkedin: string;
  facebook: string;
  instagram: string;
  hashtags: string[];
  slides: Slide[];
  videoTitle: string;
  videoDescription: string;
}

export interface PostMetrics {
  likes?: number;
  comments?: number;
  shares?: number;
  views?: number;
  reach?: number;
  /** Empresas registradas con utm_source = la red y utm_campaign = la pieza. */
  signups?: number;
}

export type PostStatus =
  | 'pending'
  | 'publishing'
  | 'published'
  | 'failed'
  | 'skipped';

export interface ContentPost {
  channel: Channel;
  status: PostStatus;
  scheduledFor: Date;
  attempts: number;
  url?: string;
  externalId?: string;
  error?: string;
  publishedAt?: Date;
  verification?: PostVerification;
  /** Falló un extra que no impide la publicación (el reel de Instagram). */
  warning?: string;
  metrics?: PostMetrics;
  metricsAt?: Date;
}

export type PieceStatus =
  | 'generating'
  | 'needs_review'
  | 'ready'
  | 'approved'
  | 'rejected'
  | 'failed'
  | 'done';

/** La pieza del día: la guía del blog y sus versiones para cada red. */
@Schema({ collection: 'content_pieces', timestamps: true })
export class ContentPiece extends Document {
  /** Día en Lima: una pieza por día. */
  @Prop({ required: true, unique: true })
  day: string;

  @Prop({ type: String, default: 'generating' })
  status: PieceStatus;

  @Prop({ type: String })
  pillar?: Pillar;

  @Prop({ default: '' })
  topic: string;

  /** Borrador de guía (`seo_drafts`) que se publica como entrada del blog. */
  @Prop({ type: Types.ObjectId })
  draftId?: Types.ObjectId;

  @Prop({ default: '' })
  slug: string;

  @Prop({ default: '' })
  title: string;

  @Prop({ type: Object })
  derivatives?: Derivatives;

  /** URL públicas de las láminas: `feed` 1080×1350 (JPEG) y `story` 1080×1920. */
  @Prop({ type: Object, default: {} })
  assets: { feed?: string[]; story?: string[]; video?: string };

  @Prop({ type: Number })
  score?: number;

  @Prop({ default: '' })
  scoreNotes: string;

  /** Lo que impide publicar sin revisión (datos, marca, límites, duplicado, puntaje). */
  @Prop({ type: [String], default: [] })
  problems: string[];

  @Prop({ type: [Object], default: [] })
  posts: ContentPost[];

  @Prop({ default: '' })
  error: string;

  @Prop()
  approvedAt?: Date;

  createdAt?: Date;
  updatedAt?: Date;
}
export const ContentPieceSchema = SchemaFactory.createForClass(ContentPiece);
