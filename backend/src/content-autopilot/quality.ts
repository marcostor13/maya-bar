import {
  BILLING_PERIODS,
  PLANS,
  SOLD_PLAN_IDS,
  priceFor,
} from '../billing/plans.catalog';
import { SETUP_PACKAGES } from '../billing/setup.catalog';
import type { Derivatives } from './autopilot.schemas';

/**
 * Controles antes de publicar (HU130, R5). Funciones puras: lo que devuelven es
 * la lista de problemas; vacía = se puede publicar sin revisión.
 */

/** Montos que existen en el catálogo (planes en todos los periodos e implementación). */
export function allowedAmounts(): Set<string> {
  const out = new Set<string>();
  const add = (n: number | null | undefined) => {
    if (typeof n !== 'number' || !Number.isFinite(n)) return;
    out.add(String(Math.round(n * 100) / 100));
  };
  for (const id of SOLD_PLAN_IDS) {
    const p = PLANS[id];
    if (!p.monthly) continue;
    add(p.monthly.PEN);
    add(p.monthly.USD);
    for (const period of BILLING_PERIODS) {
      add(priceFor(id, period, 'PEN'));
      add(priceFor(id, period, 'USD'));
    }
  }
  for (const s of Object.values(SETUP_PACKAGES)) {
    add(s.price.PEN);
    add(s.price.USD);
  }
  return out;
}

/** `1.490,50` / `1,490.50` / `1490` → número normalizado como texto. */
function normalizeAmount(raw: string): string {
  let s = raw.trim();
  const lastSep = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
  // Separador decimal solo si le siguen 1 o 2 dígitos al final.
  if (lastSep >= 0 && /^\d{1,2}$/.test(s.slice(lastSep + 1))) {
    s = `${s.slice(0, lastSep).replace(/[.,]/g, '')}.${s.slice(lastSep + 1)}`;
  } else {
    s = s.replace(/[.,]/g, '');
  }
  return String(Math.round(parseFloat(s) * 100) / 100);
}

/** Precios que no salen del catálogo y porcentajes que suenan a estadística inventada. */
export function factProblems(texts: string[]): string[] {
  const allowed = allowedAmounts();
  const out = new Set<string>();
  const money = /(S\/|US\$|USD|\$)\s?(\d[\d.,]*)/g;
  const percent = /(\d+(?:[.,]\d+)?)\s?%/g;
  for (const t of texts) {
    for (const m of t.matchAll(money)) {
      const n = normalizeAmount(m[2].replace(/[.,]$/, ''));
      if (!allowed.has(n))
        out.add(`Precio que no está en el catálogo: ${m[0].trim()}`);
    }
    for (const m of t.matchAll(percent)) {
      // 5 % (trimestral) es el único porcentaje del catálogo.
      if (normalizeAmount(m[1]) !== '5')
        out.add(`Porcentaje sin fuente: ${m[0].trim()}`);
    }
  }
  return [...out];
}

/** Frases que las reglas de marca de Meta no permiten (docs/plan-permisos-meta-web.md). */
const BANNED: { re: RegExp; label: string }[] = [
  { re: /meta\s+business\s+partner/i, label: 'Meta Business Partner' },
  { re: /\b(socio|partner)s?\s+oficial(es)?\b/i, label: 'socio oficial' },
  { re: /certificad[oa]s?\s+por\s+meta/i, label: 'certificado por Meta' },
  { re: /recomendad[oa]s?\s+por\s+meta/i, label: 'recomendado por Meta' },
  { re: /avalad[oa]s?\s+por\s+meta/i, label: 'avalado por Meta' },
  { re: /\[VERIFICAR\]/i, label: '[VERIFICAR]' },
];

export function brandProblems(texts: string[]): string[] {
  const joined = texts.join('\n');
  return BANNED.filter((b) => b.re.test(joined)).map(
    (b) => `Frase no permitida: «${b.label}»`,
  );
}

/** Límites de cada red (caracteres, hashtags, láminas). */
export function limitProblems(d: Derivatives): string[] {
  const out: string[] = [];
  const max = (label: string, s: string, n: number) => {
    if (!s.trim()) out.push(`${label}: vacío`);
    else if (s.length > n)
      out.push(`${label}: ${s.length} caracteres (máximo ${n})`);
  };
  max('LinkedIn', d.linkedin, 3000);
  max('Facebook', d.facebook, 2000);
  const igCaption = `${d.instagram}\n\n${d.hashtags.map((h) => `#${h}`).join(' ')}`;
  max('Instagram', igCaption, 2200);
  if (d.hashtags.length > 30)
    out.push(`Instagram: ${d.hashtags.length} hashtags (máximo 30)`);
  max('Título del video', d.videoTitle, 100);
  max('Descripción del video', d.videoDescription, 4000);
  if (d.slides.length < 3 || d.slides.length > 10)
    out.push(`Carrusel: ${d.slides.length} láminas (entre 3 y 10)`);
  d.slides.forEach((s, i) => {
    if (!s.title.trim()) out.push(`Lámina ${i + 1}: sin título`);
    if (s.title.length > 90) out.push(`Lámina ${i + 1}: título muy largo`);
    if (s.body.length > 260) out.push(`Lámina ${i + 1}: texto muy largo`);
  });
  return out;
}

const words = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9ñ]+/)
    .filter((w) => w.length > 2);

/** Parecido entre dos textos (Jaccard de pares de palabras), de 0 a 1. */
export function similarity(a: string, b: string): number {
  const grams = (s: string) => {
    const w = words(s);
    const out = new Set<string>();
    for (let i = 0; i < w.length - 1; i++) out.add(`${w[i]} ${w[i + 1]}`);
    if (w.length === 1) out.add(w[0]);
    return out;
  };
  const A = grams(a);
  const B = grams(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const g of A) if (B.has(g)) inter++;
  return inter / (A.size + B.size - inter);
}

export const DUPLICATE_THRESHOLD = 0.35;
export const MIN_SCORE = 7;

/** Todo el texto publicable de una pieza (para los controles). */
export function allTexts(d: Derivatives): string[] {
  return [
    d.linkedin,
    d.facebook,
    d.instagram,
    d.videoTitle,
    d.videoDescription,
    ...d.slides.flatMap((s) => [s.title, s.body]),
  ];
}
