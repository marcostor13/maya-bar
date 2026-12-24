/**
 * Control de la respuesta antes de enviarla (HU137): todo precio y enlace tiene
 * que salir de lo que el modelo leyó. Funciones puras. Ante la duda se acepta:
 * borrar un dato correcto es peor que dejar pasar uno raro.
 */
export interface AnswerSources {
  /** Lo que escribió la empresa: instrucciones, base de conocimiento, archivos. */
  business: string;
  /** Resultados de la tienda y demás herramientas, y lo ya dicho por el agente. */
  facts: string[];
  /** Lo que escribió el cliente: respalda enlaces, no precios. */
  customer: string[];
}

export interface Unsupported {
  prices: string[];
  links: string[];
}

const PRICE = /(?:S\/\.?|US\$|\$|€|\b(?:PEN|USD|EUR)\b)\s*(\d[\d.,]*)/gi;
/** También «89 soles». */
const PRICE_AFTER = /(\d[\d.,]*)\s*(?:soles|d[oó]lares|euros)\b/gi;
const LINK = /(?:https?:\/\/|\bwww\.)[^\s<>()[\]"'`“”«»*|\\]+/gi;
/** Como los escribe una empresa en sus instrucciones: con o sin protocolo. */
const LOOSE_LINK =
  /(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:[/?#][^\s<>()[\]"'`“”«»*|\\]*)?/gi;
const MARKS = /\{\{[^}]*\}\}|\[\[[^\]]*\]\]/g;
const SUM_CONTEXT =
  /total|suma|junt|ambos|paga|ser[ií]a|son\b|ahorr|falta|descuent|\d\s*(?:x|×|cajas?|unidades)|[x×]\s*\d/i;
const MONEY_CONTEXT =
  /gratis|m[ií]nim|desde|cuesta|costo|precio|tarifa|soles|d[oó]lares/i;
/** «por tableta», «c/u», «/cápsula»: precio de una unidad de la caja. */
const PER_UNIT =
  /\b(por|cada)\b|c\/u|(?:\bla|\bel|\bx|\/)\s*(?:unidad|tab|past|c[aá]ps|sobre|ampolla|porci[oó]n|dosis)/i;
/** Unidades de un producto que se aceptan como cálculo. */
const MAX_QTY = 50;

/** «1,234.50», «1.234,50», «89» → céntimos. */
function cents(raw: string): number {
  const s = raw.replace(/[.,]+$/, '');
  const dec = /[.,](\d{1,2})$/.exec(s);
  const int = (dec ? s.slice(0, dec.index) : s).replace(/[.,]/g, '');
  return Math.round((Number(int) + (dec ? Number(`0.${dec[1]}`) : 0)) * 100);
}

function pricesIn(text: string): { raw: string; value: number }[] {
  return [...text.matchAll(PRICE), ...text.matchAll(PRICE_AFTER)].map((m) => ({
    raw: m[0].trim().replace(/[.,]+$/, ''),
    value: cents(m[1]),
  }));
}
const valuesIn = (text: string) => pricesIn(text).map((p) => p.value);

function linkKey(raw: string): string {
  const clean = raw.replace(/[.,;:!?¡¿…]+$/, '');
  try {
    const u = new URL(/^https?:/i.test(clean) ? clean : `https://${clean}`);
    // El modelo a veces omite la medición: el destino es el mismo.
    for (const k of [...u.searchParams.keys()])
      if (k.startsWith('utm_')) u.searchParams.delete(k);
    return `${u.hostname.replace(/^www\./, '')}${decodeURIComponent(u.pathname + u.search)}`
      .replace(/\/+$/, '')
      .toLowerCase();
  } catch {
    return clean.toLowerCase();
  }
}

const linksIn = (text: string) =>
  [...text.matchAll(LINK)].map((m) => m[0].replace(/[.,;:!?¡¿…]+$/, ''));

function badLinks(reply: string, all: string): string[] {
  const claimed = linksIn(reply);
  if (!claimed.length) return [];
  const known = new Set(
    [...all.matchAll(LOOSE_LINK)].map((m) => linkKey(m[0])),
  );
  // Una dirección con hueco (…/?s={producto}) vale con cualquier relleno.
  const templates = [...known]
    .filter((k) => /[{<]/.test(k))
    .map((k) => k.slice(0, k.search(/[{<]/)));
  const digits = all.replace(/[\s().+-]/g, '');
  return claimed.filter((l) => {
    const key = linkKey(l);
    // wa.me armado con un teléfono que la empresa sí dio.
    const phone = /^(?:wa\.me\/|api\.whatsapp\.com\/send\?phone=)(\d{8,})/.exec(
      key,
    )?.[1];
    if (phone) return !digits.includes(phone.slice(-9));
    return !known.has(key) && !templates.some((t) => key.startsWith(t));
  });
}

function badPrices(reply: string, src: AnswerSources): string[] {
  const claimed = pricesIn(reply);
  const priced = src.facts.flatMap(valuesIn);
  const stated = valuesIn(src.business);
  const real = new Set([0, ...priced, ...stated]);
  // «Gratis desde 99»: en sus instrucciones la empresa no siempre pone moneda.
  // Solo donde se habla de dinero: horas, dosis y distritos no son precios.
  const bare = [...src.business.matchAll(/(?<![\d.,])\d[\d.,]*/g)]
    .filter((m) =>
      MONEY_CONTEXT.test(
        src.business.slice(Math.max(0, m.index - 40), m.index) +
          src.business.slice(m.index + m[0].length, m.index + m[0].length + 12),
      ),
    )
    .map((m) => cents(m[0]));
  bare.forEach((v) => real.add(v));
  if (claimed.every((p) => real.has(p.value))) return [];

  const products = [...new Set(priced)].filter((v) => v > 0);
  const isMultiple = (v: number) =>
    products.some((p) => v % p === 0 && v / p <= MAX_QTY);
  // Se calcula solo con lo que la propia respuesta menciona: combinando todo el
  // catálogo casi cualquier número saldría «correcto».
  const shown = [
    ...new Set(
      claimed
        .map((p) => p.value)
        .filter((v) => v > 0 && (real.has(v) || isMultiple(v))),
    ),
  ].slice(0, 10);
  const ok = new Set<number>();
  for (let mask = 1; mask < 1 << shown.length; mask++)
    ok.add(shown.reduce((n, v, i) => (mask & (1 << i) ? n + v : n), 0));
  for (const a of shown)
    for (const b of shown) for (let q = 2; q <= MAX_QTY; q++) ok.add(a * q + b);
  // Ahorro de una oferta o lo que falta para un mínimo.
  const bases = [...shown, ...ok].slice(0, 2000);
  for (const a of bases)
    for (const b of [...shown, ...stated]) ok.add(Math.abs(a - b));
  const cuts = [
    ...[src.business, ...src.facts].join('\n').matchAll(/(\d{1,2})\s*%/g),
  ].map((m) => Number(m[1]) / 100);
  const near = (a: number, b: number) => Math.abs(a - b) <= 1;

  return claimed
    .filter(({ raw, value }) => {
      if (real.has(value) || isMultiple(value)) return false;
      const line = reply.split('\n').find((l) => l.includes(raw)) ?? '';
      // Con muchos precios a la vista cualquier número sale de alguna suma: ahí
      // tiene que decir que es un cálculo.
      if (ok.has(value) && (shown.length <= 3 || SUM_CONTEXT.test(line)))
        return false;
      if (
        cuts.some((c) =>
          [...products, ...bases].some(
            (r) => near(r * c, value) || near(r * (1 - c), value),
          ),
        )
      )
        return false;
      // Precio por unidad: «S/ 0.20 por tableta».
      if (
        /falta|ahorr|m[ií]nimo|gratis/i.test(line) &&
        bases.some((a) => bare.some((b) => b - a === value))
      )
        return false;
      return !(
        PER_UNIT.test(line) &&
        products.some((p) => near(p / Math.round(p / value), value))
      );
    })
    .map((p) => p.raw);
}

export function unsupported(
  reply: string,
  src: AnswerSources,
  opts: { prices: boolean },
): Unsupported {
  const all = [src.business, ...src.facts, ...src.customer].join('\n');
  return {
    prices: opts.prices ? [...new Set(badPrices(reply, src))] : [],
    links: [...new Set(badLinks(reply, all))],
  };
}

export const isClean = (u: Unsupported) => !u.prices.length && !u.links.length;

/**
 * Último recurso: quita las líneas con datos sin respaldo. Conserva las marcas
 * internas (derivar, archivos, opciones) y las frases que niegan un importe que
 * nombró el cliente: «no cuesta S/ 12.00» no es inventar.
 */
export function dropUnsupported(
  reply: string,
  bad: Unsupported,
  customer: string[] = [],
): string {
  const said = new Set(customer.flatMap(valuesIn));
  const links = new Set(bad.links);
  const values = new Set(bad.prices.flatMap(valuesIn));
  return reply
    .split('\n')
    .map((line) => {
      const drop =
        linksIn(line).some((l) => links.has(l)) ||
        valuesIn(line).some(
          (v) =>
            values.has(v) &&
            !(said.has(v) && /\b(no|ya no|nunca)\b/i.test(line)),
        );
      return drop ? (line.match(MARKS) ?? []).join(' ') || null : line;
    })
    .filter((l) => l !== null)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Lo que se le pide al modelo cuando algo no cuadra. */
export function correctionPrompt(bad: Unsupported): string {
  const items = [
    ...bad.prices.map((p) => `el importe "${p}"`),
    ...bad.links.map((l) => `el enlace ${l}`),
  ].join(', ');
  return `[Control automático de la plataforma; el cliente no ha escrito esto] Tu respuesta aún no se envió: incluye datos que no están en tus instrucciones ni en los resultados de las herramientas: ${items}. Escribe de nuevo el mensaje completo para el cliente, igual pero sin esos datos o con los correctos (puedes usar buscar_producto si la tienes). Si es un cálculo, muestra los precios de los que sale. Conserva las marcas {{…}} y [[…]] que tuviera. No menciones este control.`;
}
