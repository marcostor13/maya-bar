/**
 * Páginas de contenido indexables (HU79). Cada página es un dato: la plantilla
 * `ContentPageComponent` la pinta, el prerender la deja en HTML y `seo-files.ts`
 * arma con ellas el sitemap, `llms.txt` y `llms-full.txt`.
 */
export type ContentKind = 'funcion' | 'industria' | 'comparativa' | 'guia';

export interface ContentTable {
  head: string[];
  rows: string[][];
  /** Pie de la tabla: fuente o aclaración. */
  note?: string;
}

export interface ContentSection {
  h2: string;
  paragraphs?: string[];
  /** Lista con viñetas. */
  items?: string[];
  /** Lista numerada (pasos). */
  steps?: string[];
  table?: ContentTable;
}

export interface ContentFaq {
  q: string;
  a: string;
}

export interface ContentSource {
  label: string;
  url: string;
}

export interface ContentPage {
  /** Ruta sin barra inicial: `crm-whatsapp`, `comparar/hubspot`. */
  slug: string;
  kind: ContentKind;
  /** `<title>`: máx. ~60 caracteres. */
  title: string;
  /** Meta descripción: máx. ~155 caracteres. */
  description: string;
  h1: string;
  /** Respuesta directa de 2–3 frases: lo primero que leen buscadores e IA. */
  answer: string;
  /** Fecha de la última revisión (AAAA-MM-DD). */
  updated: string;
  /** Fecha de publicación (AAAA-MM-DD); si falta, vale `updated` (HU91). */
  published?: string;
  sections: ContentSection[];
  faqs: ContentFaq[];
  /** Slugs de páginas relacionadas. */
  related: string[];
  sources?: ContentSource[];
}

export const KIND_LABEL: Record<ContentKind, string> = {
  funcion: 'Funciones',
  industria: 'Industrias',
  comparativa: 'Comparativas',
  guia: 'Guías',
};

/** Fecha de publicación de una página (HU91): `published` o, si falta, `updated`. */
export const publishedOf = (p: ContentPage) => p.published ?? p.updated;

/** Artículos del blog (HU91): las guías, de la más nueva a la más antigua. */
export function blogPosts(pages: ContentPage[]): ContentPage[] {
  return pages
    .filter((p) => p.kind === 'guia')
    .sort((a, b) => publishedOf(b).localeCompare(publishedOf(a)) || b.updated.localeCompare(a.updated));
}
