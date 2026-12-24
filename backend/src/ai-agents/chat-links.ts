/**
 * Texto del agente listo para un chat (WhatsApp, Instagram, Messenger): esos
 * canales no entienden Markdown, y un `[Pagar](https://…)` llega con los
 * corchetes a la vista. WhatsApp solo enlaza la URL desnuda.
 */
export function formatForChat(text: string): string {
  return (
    tablesToLines(text)
      // [texto](url) → "texto: url" (si el texto es la misma URL, solo la URL)
      .replace(
        /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g,
        (_, label: string, url: string) =>
          label.trim() === url ? url : `${label.trim()}: ${url}`,
      )
      // <https://…> → https://…
      .replace(/<(https?:\/\/[^\s>]+)>/g, '$1')
      // **negrita** / __negrita__ → *negrita* (la negrita de WhatsApp)
      .replace(/\*\*([^*\n]+)\*\*/g, '*$1*')
      .replace(/__([^_\n]+)__/g, '*$1*')
      // ### Título → *Título*
      .replace(/^#{1,6}\s+(.+)$/gm, '*$1*')
      // - punto / * punto → • punto (el guion suelto se ve como texto plano)
      .replace(/^(\s*)[-*]\s+(?=\S)/gm, '$1• ')
  );
}

/**
 * Las tablas Markdown llegan a WhatsApp como `| a | b |` y `|---|`. Cada fila
 * pasa a una línea con viñeta y la cabecera a negrita; el separador se quita.
 */
function tablesToLines(text: string): string {
  const isRow = (l: string) => /^\s*\|.*\|\s*$/.test(l);
  const isSep = (l: string) =>
    /^\s*\|?[\s:|-]+\|?\s*$/.test(l) && l.includes('-');
  const cells = (l: string) =>
    l
      .trim()
      .replace(/^\||\|$/g, '')
      .split('|')
      .map((c) => c.trim())
      .filter(Boolean);
  const lines = text.split('\n');
  return lines
    .map((line, i) => {
      if (!isRow(line)) return line;
      if (isSep(line)) return null;
      const header = i + 1 < lines.length && isSep(lines[i + 1]);
      const row = cells(line).join(' · ');
      return header ? `*${row.replace(/\*/g, '')}*` : `• ${row}`;
    })
    .filter((l): l is string => l !== null)
    .join('\n');
}

/**
 * Reglas de formato que la plataforma añade al prompt en WhatsApp (y en el
 * playground). Van aparte del prompt del cliente: valen para todos los agentes.
 */
export const WHATSAPP_FORMAT_HINT = [
  'FORMATO DE WHATSAPP (obligatorio, lo aplica la plataforma):',
  '- WhatsApp no muestra Markdown: nada de tablas con |, títulos con #, ** ni enlaces [texto](url). Negrita con un solo asterisco (*así*), cursiva con guion bajo (_así_).',
  '- Mensajes cortos y escaneables: máximo unas 8 líneas. Una idea por línea, con un emoji al inicio como viñeta (📚 ⏰ 💰 ✅ 🎁 📅) y una línea en blanco entre bloques.',
  '- Haz UNA sola pregunta por mensaje, al final.',
  '- Cuando el cliente deba elegir entre opciones concretas (2 a 10), NO las numeres en el texto: escribe al final, en su propia línea, [[OPCIONES: Opción 1 | Opción 2 | Opción 3]]. Cada opción de máximo 24 caracteres, sin emojis ni numeración. Con 3 o menos se ven como botones; con más, como lista desplegable. Úsalo solo para elecciones reales (curso, nivel, turno, plan, sí/no), no en cada mensaje.',
  '- Cuando el cliente toque un botón, recibirás el texto de esa opción como su mensaje.',
].join('\n');

/** Botones de respuesta rápida en Instagram y Messenger (HU120). */
export const META_DM_OPTIONS_HINT = [
  'BOTONES EN INSTAGRAM Y MESSENGER:',
  '- Cuando el cliente deba elegir entre opciones concretas (2 a 10), NO las numeres en el texto: escribe al final, en su propia línea, [[OPCIONES: Opción 1 | Opción 2 | Opción 3]]. Cada opción de máximo 20 caracteres, sin emojis ni numeración; se muestran como botones. Úsalo solo para elecciones reales, no en cada mensaje.',
  '- Cuando el cliente toque un botón, recibirás el texto de esa opción como su mensaje.',
].join('\n');

/** Máximo de opciones de una lista de WhatsApp (los botones son 3). */
export const MAX_CHAT_OPTIONS = 10;
/** Largo máximo del título de una fila de lista de WhatsApp. */
export const MAX_OPTION_LENGTH = 24;

/**
 * Saca la marca `[[OPCIONES: a | b | c]]` de la respuesta del agente. Con
 * opciones, WhatsApp las muestra como botones (hasta 3) o como lista (hasta 10).
 */
export function parseOptionsToken(text: string): {
  text: string;
  options: string[];
} {
  const re = /\[\[\s*OPCIONES\s*:([^\]]*)\]\]/gi;
  const options: string[] = [];
  for (const m of text.matchAll(re))
    for (const raw of m[1].split('|')) {
      const o = raw.replace(/\s+/g, ' ').trim();
      if (o && !options.includes(o)) options.push(o);
    }
  return {
    text: text
      .replace(re, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim(),
    options: options.slice(0, MAX_CHAT_OPTIONS),
  };
}

/** Opciones como lista numerada, para los canales sin botones nativos. */
export function optionsAsText(text: string, options: string[]): string {
  if (!options.length) return text;
  const list = options.map((o, i) => `${i + 1}. ${o}`).join('\n');
  return text ? `${text}\n\n${list}` : list;
}

/** Hasta dónde se buscan enlaces en un mensaje, y el largo máximo de uno. */
const MAX_TEXT = 20_000;
const MAX_URL = 1000;

/**
 * URLs del texto que apuntan a `base` (la tienda), sin repetir. Acepta lo que
 * pega un cliente: con o sin www, http o sin protocolo.
 */
export function storeUrlsIn(text: string, base: string): string[] {
  const hostOf = (u: URL) => u.hostname.replace(/^www\./, '');
  const store = hostOf(new URL(base));
  const found = new Set<string>();
  // Por palabras y sin las larguísimas: sobre una tira de 50 KB sin espacios la
  // expresión tarda segundos y bloquearía el servidor para todas las empresas.
  const matches = text
    .slice(0, MAX_TEXT)
    .split(/\s+/)
    .filter((w) => w.includes('/') && w.length <= MAX_URL)
    .flatMap((w) => [
      ...w.matchAll(
        /(?:https?:\/\/)?[a-z0-9-]+(?:\.[a-z0-9-]+)+\/[^\s<>()[\]"'*]+/gi,
      ),
    ]);
  for (const m of matches) {
    // Un punto o coma final es puntuación de la frase, no parte del link.
    const raw = m[0].replace(/[.,;:!?¡¿]+$/, '');
    try {
      const url = new URL(/^https?:/i.test(raw) ? raw : `https://${raw}`);
      if (hostOf(url) === store) found.add(url.href);
    } catch {
      // No era una URL.
    }
  }
  return [...found];
}
