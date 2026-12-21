import { COMPETITORS, GEO_QUESTIONS } from './geo-questions';
import type { GeoAnswer, GscSummary, SeoRun, TechIssue } from './seo.schemas';

/** Funciones puras del monitoreo SEO/GEO (HU103): se prueban sin red. */

export interface SitemapEntry {
  loc: string;
  lastmod?: string;
}

export function parseSitemap(xml: string): SitemapEntry[] {
  return [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)]
    .map((m) => ({
      loc: /<loc>([^<]+)<\/loc>/.exec(m[1])?.[1]?.trim() ?? '',
      lastmod: /<lastmod>([^<]+)<\/lastmod>/.exec(m[1])?.[1]?.trim(),
    }))
    .filter((e) => e.loc);
}

const attr = (tag: string, name: string) =>
  new RegExp(`${name}\\s*=\\s*["']([^"']*)["']`, 'i').exec(tag)?.[1];

/** Revisión técnica de una página (R2). */
export function analyzePage(
  url: string,
  status: number,
  html: string,
): TechIssue[] {
  if (status !== 200)
    return [{ url, code: 'status', detail: `HTTP ${status}` }];
  const issues: TechIssue[] = [];
  const head = html.split(/<\/head>/i)[0] ?? html;
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(head)?.[1]?.trim();
  if (!title) issues.push({ url, code: 'title', detail: 'Sin <title>' });
  const metas = head.match(/<meta\b[^>]*>/gi) ?? [];
  const desc = metas.find((m) => /name\s*=\s*["']description["']/i.test(m));
  if (!desc || !attr(desc, 'content')?.trim())
    issues.push({ url, code: 'description', detail: 'Sin meta descripción' });
  const robots = metas.find((m) => /name\s*=\s*["']robots["']/i.test(m));
  if (robots && /noindex/i.test(attr(robots, 'content') ?? ''))
    issues.push({ url, code: 'noindex', detail: 'La página tiene noindex' });
  const links = head.match(/<link\b[^>]*>/gi) ?? [];
  const canonical = links.find((l) => /rel\s*=\s*["']canonical["']/i.test(l));
  const href = canonical ? attr(canonical, 'href') : undefined;
  const norm = (u: string) => u.replace(/\/$/, '');
  if (!href) issues.push({ url, code: 'canonical', detail: 'Sin canonical' });
  else if (norm(href) !== norm(url))
    issues.push({ url, code: 'canonical', detail: `Canonical a ${href}` });
  if (!/<script[^>]+application\/ld\+json/i.test(html))
    issues.push({ url, code: 'jsonld', detail: 'Sin JSON-LD' });
  // Una página que se entrega sin pintar en el servidor trae metadatos
  // genéricos y el cuerpo vacío: Google quizá la renderice, las IA no.
  const body = html.slice(head.length);
  if (!/<h1[\s>]/i.test(body))
    issues.push({ url, code: 'h1', detail: 'Sin <h1> en el HTML servido' });
  const words = visibleWords(body);
  if (words < MIN_WORDS)
    issues.push({
      url,
      code: 'thin',
      detail: `Solo ${words} palabras en el HTML servido: ¿se pintó en el servidor?`,
    });
  return issues;
}

/** Menos que esto en el HTML servido es una página vacía o casi. */
export const MIN_WORDS = 150;

function visibleWords(html: string): number {
  const text = html
    .replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .trim();
  return text ? text.split(/\s+/).length : 0;
}

/** Rastreadores de IA que no deben quedar bloqueados en robots.txt. */
export const AI_BOTS = [
  'GPTBot',
  'OAI-SearchBot',
  'ClaudeBot',
  'PerplexityBot',
  'Google-Extended',
];

/** Bots de IA bloqueados por completo (`Disallow: /`) en robots.txt. */
export function robotsBlocksAi(robots: string): string[] {
  const groups: { agents: string[]; disallowAll: boolean }[] = [];
  let cur: { agents: string[]; disallowAll: boolean } | null = null;
  let lastWasAgent = false;
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(line);
    if (!m) continue;
    const [, key, value] = m;
    if (key.toLowerCase() === 'user-agent') {
      if (!cur || !lastWasAgent) {
        cur = { agents: [], disallowAll: false };
        groups.push(cur);
      }
      cur.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (cur && key.toLowerCase() === 'disallow' && value.trim() === '/')
        cur.disallowAll = true;
    }
  }
  return AI_BOTS.filter((bot) => {
    const own = groups.find((g) => g.agents.includes(bot.toLowerCase()));
    const g = own ?? groups.find((x) => x.agents.includes('*'));
    return !!g?.disallowAll;
  });
}

const MAYA = /\bmaya\s*crm\b|mayacrm(\.site)?/i;

/** Lectura de una respuesta de un asistente (R4). */
export function analyzeAnswer(
  text: string,
  sources: string[],
): Pick<GeoAnswer, 'mentioned' | 'cited' | 'competitors'> {
  const cited = sources.some((u) => {
    try {
      return new URL(u).hostname.replace(/^www\./, '') === 'mayacrm.site';
    } catch {
      return false;
    }
  });
  return {
    mentioned: MAYA.test(text),
    cited,
    competitors: Object.entries(COMPETITORS)
      .filter(([, re]) => re.test(text))
      .map(([name]) => name),
  };
}

/** Preguntas del día a partir del cursor de rotación. */
export function pickQuestions(cursor: number, n: number) {
  const total = GEO_QUESTIONS.length;
  const count = Math.max(1, Math.min(n, total));
  const start = ((cursor % total) + total) % total;
  return {
    questions: Array.from(
      { length: count },
      (_, i) => GEO_QUESTIONS[(start + i) % total],
    ),
    next: (start + count) % total,
  };
}

const isGsc = (g: SeoRun['gsc']): g is GscSummary => !!g && 'impressions' in g;

/** Hallazgo GEO más reciente de cada pregunta y proveedor (sin errores). */
export function latestGeo(runs: Pick<SeoRun, 'geo'>[]): Map<string, GeoAnswer> {
  const map = new Map<string, GeoAnswer>();
  for (const r of runs)
    for (const a of r.geo ?? []) {
      const k = `${a.questionId}:${a.provider}`;
      if (!a.error && !map.has(k)) map.set(k, a);
    }
  return map;
}

/**
 * Alertas de una corrida frente a lo anterior (R6). `previous` va de la más
 * nueva a la más antigua; para el GEO se compara con la última vez que se hizo
 * la misma pregunta al mismo proveedor.
 */
/**
 * Proveedores del panel GEO que no dieron ni una respuesta válida (clave
 * rechazada, modelo retirado…). Sin esto la corrida quedaba «sin fallas» y el
 * panel pasaba días ciego sin avisar.
 */
export function geoFailure(geo: GeoAnswer[]): string | undefined {
  const byProvider = new Map<string, GeoAnswer[]>();
  for (const a of geo)
    byProvider.set(a.provider, [...(byProvider.get(a.provider) ?? []), a]);
  const down = [...byProvider]
    .filter(([, list]) => list.every((a) => a.error))
    .map(([provider, list]) => `${provider}: ${list[0].error!.slice(0, 160)}`);
  return down.length
    ? `sin respuestas válidas de ${down.join(' | ')}`
    : undefined;
}

export function diffAlerts(
  cur: Pick<SeoRun, 'technical' | 'geo' | 'gsc' | 'failures'>,
  previous: Pick<SeoRun, 'technical' | 'geo' | 'gsc'>[],
): string[] {
  const alerts: string[] = [];
  // La última corrida con revisión técnica: si ayer falló, no se reenvían
  // como nuevos todos los problemas conocidos.
  const prev = previous.find((r) => r.technical);
  const seen = new Set(
    (prev?.technical?.issues ?? []).map((i) => `${i.url}|${i.code}`),
  );
  for (const i of cur.technical?.issues ?? [])
    if (!seen.has(`${i.url}|${i.code}`))
      alerts.push(`Problema técnico nuevo en ${i.url}: ${i.detail}`);

  const before = latestGeo(previous);
  for (const a of cur.geo ?? []) {
    if (a.error) continue;
    const b = before.get(`${a.questionId}:${a.provider}`);
    const who = a.provider === 'claude' ? 'Claude' : 'ChatGPT';
    if (a.mentioned && !b?.mentioned)
      alerts.push(`${who} empezó a mencionar a Maya CRM en: "${a.question}"`);
    if (!a.mentioned && b?.mentioned)
      alerts.push(`${who} dejó de mencionar a Maya CRM en: "${a.question}"`);
    if (a.cited && !b?.cited)
      alerts.push(`${who} empezó a citar mayacrm.site en: "${a.question}"`);
    if (!a.cited && b?.cited)
      alerts.push(`${who} dejó de citar mayacrm.site en: "${a.question}"`);
  }

  const lastGsc = previous.map((r) => r.gsc).find(isGsc);
  if (isGsc(cur.gsc) && lastGsc && lastGsc.impressions >= 20) {
    const drop = 1 - cur.gsc.impressions / lastGsc.impressions;
    if (drop > 0.3)
      alerts.push(
        `Las impresiones en Google (28 días) cayeron ${Math.round(drop * 100)} %: ${lastGsc.impressions} → ${cur.gsc.impressions}`,
      );
  }
  for (const [part, msg] of Object.entries(cur.failures ?? {}))
    alerts.push(`Falló la parte "${part}": ${msg}`);
  return alerts;
}
