export type SearchStatus = 'searching' | 'done' | 'failed';
export type JobState = 'idle' | 'queued' | 'running' | 'done' | 'failed';
export type ProspectStatus = 'new' | 'qualified' | 'contacted' | 'meeting' | 'converted' | 'discarded';

export const PROSPECT_STATUSES: { key: ProspectStatus; label: string; cls: string }[] = [
  { key: 'new', label: 'Nuevo', cls: 'badge-neutral' },
  { key: 'qualified', label: 'Calificado', cls: 'badge-info' },
  { key: 'contacted', label: 'Contactado', cls: 'badge-brand' },
  { key: 'meeting', label: 'Reunión', cls: 'badge-warning' },
  { key: 'converted', label: 'En seguimiento', cls: 'badge-success' },
  { key: 'discarded', label: 'Descartado', cls: 'badge-danger' },
];

/** Canales por los que se puede contactar a un prospecto (HU106). */
export type ProspectChannel = 'email' | 'whatsapp' | 'instagram' | 'phone';
export const PROSPECT_CHANNELS: { key: ProspectChannel; label: string; hint: string }[] = [
  { key: 'email', label: 'Correo', hint: 'Para mailing' },
  { key: 'whatsapp', label: 'WhatsApp', hint: 'Móvil o enlace wa.me' },
  { key: 'instagram', label: 'Instagram', hint: 'Perfil para escribirle' },
  { key: 'phone', label: 'Contacto directo', hint: 'Teléfono para llamar' },
];
export const channelLabel = (key: string) => PROSPECT_CHANNELS.find(c => c.key === key)?.label ?? key;

export type SearchSource = 'auto' | 'google_places' | 'osm';
export const SEARCH_SOURCES: { key: SearchSource; label: string }[] = [
  { key: 'auto', label: 'Automática (Google Places si está configurado; si no, OpenStreetMap)' },
  { key: 'google_places', label: 'Google Places (de pago, más datos)' },
  { key: 'osm', label: 'OpenStreetMap (gratis)' },
];

/** Zona elegida en el mapa: centro y radio. */
export interface GeoArea { lat: number; lng: number; radiusKm: number; label?: string }
export interface GeoPlace { label: string; lat: number; lng: number; radiusKm: number }

/** Costo estimado de una búsqueda, investigación o material (HU107). */
export interface RunCost {
  aiCalls: number;
  aiInputTokens: number;
  aiOutputTokens: number;
  aiUsd: number;
  placesCalls: number;
  placesUsd: number;
  serperCalls: number;
  serperUsd: number;
  hunterCalls: number;
  osmCalls: number;
  webPages: number;
  totalUsd: number;
}

/** US$ con los decimales justos: los costos de IA suelen ser fracciones de centavo. */
export function formatUsd(n?: number | null): string {
  const v = n ?? 0;
  if (v === 0) return 'US$ 0';
  if (v < 0.01) return `US$ ${v.toFixed(4)}`;
  return `US$ ${v.toFixed(2)}`;
}

/** Desglose legible del costo: qué se llamó y cuánto costó cada cosa. */
export function costBreakdown(c?: RunCost | null): string[] {
  if (!c) return [];
  const calls = (n: number) => `${n} ${n === 1 ? 'llamada' : 'llamadas'}`;
  return [
    c.aiCalls ? `IA: ${formatUsd(c.aiUsd)} (${calls(c.aiCalls)}, ${(c.aiInputTokens + c.aiOutputTokens).toLocaleString('es-PE')} tokens)` : '',
    c.placesCalls ? `Google Places: ${formatUsd(c.placesUsd)} (${calls(c.placesCalls)})` : '',
    c.serperCalls ? `Serper: ${formatUsd(c.serperUsd)} (${calls(c.serperCalls)})` : '',
    c.osmCalls ? `OpenStreetMap: gratis (${calls(c.osmCalls)})` : '',
    c.hunterCalls ? `Hunter: incluido en tu plan (${calls(c.hunterCalls)})` : '',
    c.webPages ? `Webs leídas: gratis (${c.webPages} ${c.webPages === 1 ? 'página' : 'páginas'})` : '',
  ].filter(Boolean);
}

export type EveryUnit = 'hours' | 'days' | 'weeks';
export const EVERY_UNITS: { key: EveryUnit; one: string; many: string }[] = [
  { key: 'hours', one: 'hora', many: 'horas' },
  { key: 'days', one: 'día', many: 'días' },
  { key: 'weeks', one: 'semana', many: 'semanas' },
];
export function everyLabel(value: number, unit: EveryUnit): string {
  const u = EVERY_UNITS.find(x => x.key === unit) ?? EVERY_UNITS[1];
  return value === 1 ? `Cada ${u.one}` : `Cada ${value} ${u.many}`;
}

/** Prospección programada (HU108). */
export interface ProspectSchedule {
  _id: string;
  name: string;
  services: string;
  idealCustomer: string;
  location: string;
  geo?: GeoArea | null;
  industries: string[];
  channels: string[];
  instructions: string;
  source: SearchSource;
  maxResults: number;
  everyValue: number;
  everyUnit: EveryUnit;
  active: boolean;
  nextRunAt: string;
  lastRunAt?: string;
  lastSearchId?: string;
  runs: number;
  totalFound: number;
  totalCostUsd: number;
  maxCostUsd?: number | null;
  lastError?: string;
  createdAt: string;
}

export interface ProspectSearch {
  _id: string;
  name: string;
  services: string;
  idealCustomer: string;
  location: string;
  industries: string[];
  maxResults: number;
  channels?: string[];
  instructions?: string;
  source?: SearchSource;
  geo?: GeoArea | null;
  scheduleId?: string;
  cost?: RunCost;
  status: SearchStatus;
  queries: string[];
  idealProfile: string;
  sources: string[];
  progress: string;
  found: number;
  error?: string;
  createdAt: string;
  total?: number;
  researched?: number;
  converted?: number;
  prospects?: Prospect[];
}

export interface ProspectPerson {
  name: string;
  role?: string;
  email?: string;
  phone?: string;
  linkedin?: string;
  source?: string;
  notes?: string;
  customerId?: string;
}

export interface ResearchStep {
  key: string;
  label: string;
  status: 'ok' | 'skipped' | 'failed';
  detail?: string;
}

export interface PageSpeedResult {
  strategy: 'mobile' | 'desktop';
  performance?: number;
  accessibility?: number;
  bestPractices?: number;
  seo?: number;
  metrics: Record<string, string>;
  opportunities: { title: string; savings?: string }[];
}

export interface WebsiteReport {
  url: string;
  finalUrl?: string;
  reachable: boolean;
  https: boolean;
  responseMs?: number;
  title?: string;
  description?: string;
  hasViewport: boolean;
  hasOpenGraph: boolean;
  hasSchemaOrg: boolean;
  hasFavicon: boolean;
  h1Count: number;
  images: number;
  imagesWithoutAlt: number;
  wordCount: number;
  copyrightYear?: number;
  technologies: string[];
  hasContactForm: boolean;
  hasBlog: boolean;
  hasEcommerce: boolean;
  pagesVisited: string[];
  error?: string;
}

export interface ResearchAi {
  summary?: string;
  industry?: string;
  sizeEstimate?: string;
  yearsActive?: string | null;
  valueProposition?: string;
  digitalMaturity?: number;
  fitScore?: number;
  fitReason?: string;
  strengths?: string[];
  weaknesses?: string[];
  painPoints?: string[];
  opportunities?: string[];
  reviewsInsight?: string | null;
  socialPresence?: string;
  decisionMakers?: string;
  approach?: string;
  talkingPoints?: string[];
  risks?: string[];
}

export interface ProspectResearch {
  state: JobState;
  queuedAt?: string;
  startedAt?: string;
  finishedAt?: string;
  error?: string;
  steps?: ResearchStep[];
  cost?: RunCost;
  place?: {
    rating?: number;
    reviewsCount?: number;
    openingHours?: string[];
    summary?: string;
    reviews?: { rating?: number; text: string; when?: string }[];
  } | null;
  website?: WebsiteReport | null;
  pageSpeed?: { mobile?: PageSpeedResult; desktop?: PageSpeedResult } | null;
  social?: { network: string; url: string }[];
  searchResults?: { title: string; link: string; snippet?: string }[];
  emails?: string[];
  phones?: string[];
  people?: ProspectPerson[];
  ai?: ResearchAi;
}

export interface DiagnosisArea {
  area: string;
  score?: number;
  status?: 'good' | 'warning' | 'critical';
  findings?: string[];
  recommendations?: string[];
}

export interface ProspectMaterial {
  state: JobState;
  instructions?: string;
  error?: string;
  generatedAt?: string;
  cost?: RunCost;
  diagnosis?: { score?: number; headline?: string; summary?: string; areas?: DiagnosisArea[] };
  plan?: {
    vision?: string;
    quickWins?: string[];
    initiatives?: { title: string; description?: string; impact?: string; effort?: string; timeline?: string }[];
    kpis?: string[];
    suggestedServices?: { service: string; why?: string; outcome?: string }[];
    extraIdeas?: string[];
  };
  outreach?: {
    emailSubject?: string;
    email?: string;
    whatsapp?: string;
    linkedin?: string;
    callScript?: string;
    followUps?: string[];
  };
}

export interface Prospect {
  _id: string;
  searchId?: string;
  name: string;
  website?: string;
  domain?: string;
  phone?: string;
  email?: string;
  whatsapp?: string;
  instagram?: string;
  channels?: string[];
  address?: string;
  industry?: string;
  description?: string;
  source: string;
  placeId?: string;
  rating?: number;
  reviewsCount?: number;
  mapsUrl?: string;
  fitScore: number;
  fitReason?: string;
  status: ProspectStatus;
  research: ProspectResearch;
  material: ProspectMaterial;
  notes: string;
  tags: string[];
  customerId?: string;
  leadId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProspectingIntegrations {
  places: boolean;
  pageSpeed: boolean;
  serper: boolean;
  hunter: boolean;
  osm?: boolean;
  ai: boolean;
}

export function isBusy(state?: JobState): boolean {
  return state === 'queued' || state === 'running';
}
