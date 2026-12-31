/**
 * El prompt es un solo texto; para editarlo por partes se corta en sus títulos
 * («# Precios»). `joinPrompt(splitPrompt(t))` devuelve exactamente `t` (solo pasa
 * los saltos de Windows a `\n`, como hace el cuadro de texto): abrir el editor no
 * cambia nada que la persona no haya tocado.
 */
export interface PromptSection {
  id: number;
  /** Marca del título con sus espacios («# », «## »…). Vacía en el texto anterior al primer título. */
  mark: string;
  title: string;
  body: string;
  /** Espacios que rodean al texto: no se enseñan, pero se conservan. */
  lead: string;
  trail: string;
}

export const UNTITLED = 'Sección sin título';
const HEADING = /^(#{1,6})([ \t]+)(\S.*)$/;

let seq = 0;

function section(mark: string, title: string, raw: string): PromptSection {
  const body = raw.trim();
  const at = body ? raw.indexOf(body) : raw.length;
  return { id: ++seq, mark, title, body, lead: raw.slice(0, at), trail: raw.slice(at + body.length) };
}

/** Nivel de título que separa secciones: el más alto que se repite. */
function splitLevel(marks: string[]): string {
  const levels = [...new Set(marks)].sort((a, b) => a.length - b.length);
  return levels.find(m => marks.filter(x => x === m).length > 1) ?? levels[0] ?? '';
}

export function splitPrompt(source: string): PromptSection[] {
  const text = source.replace(/\r\n/g, '\n');
  const heads: { level: string; mark: string; title: string; from: number; to: number }[] = [];
  let at = 0;
  let fenced = false;
  for (const line of text.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    const h = fenced ? null : HEADING.exec(line);
    if (h) heads.push({ level: h[1], mark: h[1] + h[2], title: h[3], from: at, to: at + line.length });
    at += line.length + 1;
  }
  const level = splitLevel(heads.map(h => h.level));
  const cuts = heads.filter(h => h.level === level);
  const out: PromptSection[] = [];
  const intro = text.slice(0, cuts[0]?.from ?? text.length);
  if (intro.trim() || !cuts.length) out.push(section('', '', intro));
  cuts.forEach((h, i) => {
    const s = section(h.mark, h.title, text.slice(h.to, cuts[i + 1]?.from ?? text.length));
    // Líneas en blanco antes del primer título: se guardan con él.
    if (i === 0 && !out.length && intro) s.mark = intro + s.mark;
    out.push(s);
  });
  return out;
}

export function joinPrompt(list: PromptSection[]): string {
  return list
    .map((s, i) => {
      const last = i === list.length - 1;
      const head = s.mark ? s.mark + (s.title.trim() ? s.title : UNTITLED) : '';
      const lead = head && s.body && !s.lead.includes('\n') ? '\n\n' : s.lead;
      // Al mover o añadir, la siguiente tiene que empezar en su propia línea.
      const trail = !last && !(lead + s.body + s.trail).endsWith('\n') ? `${s.trail}\n\n` : s.trail;
      return head + lead + s.body + trail;
    })
    .join('');
}

export function newSection(list: PromptSection[], title: string, body = ''): PromptSection {
  const mark = `${list.find(s => s.mark)?.mark.trim() || '#'} `;
  return { id: ++seq, mark, title, body, lead: '\n\n', trail: '\n\n' };
}

/** Alias de los archivos que el texto manda enviar. */
export function fileAliases(text: string): string[] {
  return [...new Set([...text.matchAll(/\{\{SEND_FILE:([a-zA-Z0-9_-]+)\}\}/g)].map(m => m[1]))];
}

const plain = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Búsqueda sin tildes ni mayúsculas en el título y el texto. */
export function matches(s: PromptSection, q: string): boolean {
  const needle = plain(q.trim());
  return !needle || plain(`${s.title}\n${s.body}`).includes(needle);
}
