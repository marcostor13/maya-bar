/**
 * Búsqueda de productos por palabras (HU133). La de WooCommerce solo encuentra
 * la frase exacta: `repelentes` u `OFF repelente` no dan nada aunque el
 * producto exista. Funciones puras, sin red ni base de datos.
 */

/** Palabras sin valor para distinguir un producto. */
const STOP = new Set(
  (
    'a al ante con cual cuanto de del desde el en es esta estoy hay hola la las lo los me mi necesito o para por ' +
    'precio que quiero quisiera se si sin son stock su talla tiene tienen un una unos unas venden vende y ' +
    'algo algun alguna alguno buenas buenos busco buscando contra disponible favor sirve tendra tienes venta ' +
    'pastilla pastillas remedio remedios medicina medicinas medicamento medicamentos ' +
    'cm g gr grs kg l lt mcg mg ml un und unid unidad unidades x'
  ).split(' '),
);
/** Parte mínima de la consulta (ponderada por rareza) que debe coincidir. */
const MIN_MATCH = 0.3;
/** Si el nombre no coincide en nada se exige más: la ficha tiene muchas palabras. */
const MIN_MATCH_DETAIL = 0.6;
/** Cuánto vale una palabra según dónde está: el nombre siempre manda. */
const WEIGHTS = { name: 1, tags: 0.6, detail: 0.35 };
/** Desde este largo se tolera una letra distinta. */
const FUZZY_MIN = 6;

/**
 * exacta: todas las palabras; parcial: algunas; aproximada: corrigiendo una
 * letra; relacionada: no están en el nombre, solo en su marca, categoría o ficha.
 */
export type MatchKind = 'exacta' | 'parcial' | 'aproximada' | 'relacionada';

/** Texto de un producto: nombre, marca y categorías, y ficha. */
export interface SearchText {
  name: string;
  tags?: string;
  detail?: string;
}

export interface SearchIndex<T> {
  /** `words`: las del nombre. `extra`: las demás, con lo que vale cada una. */
  items: { item: T; words: string[]; extra: Map<string, number> }[];
  /** En cuántos productos aparece cada palabra. */
  df: Map<string, number>;
  /** Palabras de los nombres: solo en ellas se completa o corrige lo escrito. */
  names: Set<string>;
}

/** Raíz simple: iguala singular y plural (repelente / repelentes). */
const stem = (w: string) =>
  w.length > 4 && !/\d/.test(w) ? w.replace(/(es|s|e)$/, '') : w;

/** «x50», «50und»: cuántas trae la caja. Se separa de la dosis (50 mcg). */
const PACK =
  /\bx\s*(\d+)(?:un|und|uni|unid|unidad|unidades)?\b|\b(\d+)\s*(?:un|und|uni|unid|unidad|unidades)\b/g;

/**
 * Palabras normalizadas: sin tildes, signos ni palabras vacías; «500mg» → 500
 * y «x50und» → u50.
 */
export function searchWords(text: string): string[] {
  const words = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(PACK, (_, a?: string, b?: string) => ` u${a ?? b} `)
    .replace(/(\d)([a-z])/g, '$1 $2')
    .split(/[^a-z0-9]+/)
    // En «vitamina a» la letra es el producto.
    .filter(
      (w, i, all) =>
        w && (!STOP.has(w) || (w === 'a' && all[i - 1] === 'vitamina')),
    )
    .map(stem);
  return [...new Set(words)];
}

export function buildIndex<T>(
  list: T[],
  text: (item: T) => SearchText,
): SearchIndex<T> {
  const df = new Map<string, number>();
  const names = new Set<string>();
  const items = list.map((item) => {
    const t = text(item);
    const words = searchWords(t.name);
    const extra = new Map<string, number>();
    for (const w of searchWords(t.detail ?? '')) extra.set(w, WEIGHTS.detail);
    for (const w of searchWords(t.tags ?? '')) extra.set(w, WEIGHTS.tags);
    for (const w of words) {
      extra.delete(w);
      names.add(w);
    }
    for (const w of [...words, ...extra.keys()])
      df.set(w, (df.get(w) ?? 0) + 1);
    return { item, words, extra };
  });
  return { items, df, names };
}

/** A lo sumo una letra cambiada, añadida, quitada o intercambiada. */
export function oneEditApart(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const ra = a.slice(i);
  const rb = b.slice(i);
  return (
    ra.slice(1) === rb.slice(1) ||
    ra.slice(1) === rb ||
    ra === rb.slice(1) ||
    (ra.length > 1 &&
      ra[0] === rb[1] &&
      ra[1] === rb[0] &&
      ra.slice(2) === rb.slice(2))
  );
}

const isNumber = (w: string) => /^u?\d+$/.test(w);

export function searchProducts<T>(
  index: SearchIndex<T>,
  query: string,
  opts: { limit?: number; available?: (item: T) => boolean } = {},
): { item: T; match: MatchKind }[] {
  const total = index.items.length;
  const words = searchWords(query);
  if (!total || !words.some((w) => !isNumber(w))) return [];

  const terms = words.map((word) => {
    // Desde 4 letras vale el principio de la palabra (amoxi → amoxicilina).
    let forms = [...index.names].filter(
      (v) => v === word || (word.length >= 4 && v.startsWith(word)),
    );
    if (index.df.has(word) && !index.names.has(word)) forms.push(word);
    let fuzzy = false;
    if (!forms.length && word.length >= FUZZY_MIN && !/\d/.test(word)) {
      // La primera letra no se corrige: «cólico» no es «fólico».
      forms = [...index.names].filter(
        (v) =>
          v.length >= FUZZY_MIN - 1 &&
          v[0] === word[0] &&
          oneEditApart(word, v),
      );
      fuzzy = forms.length > 0;
    }
    const seen = forms.reduce((n, f) => n + (index.df.get(f) ?? 0), 0);
    // Una palabra que nadie tiene pesa como la más rara: sin ella no se conforma.
    const weight = Math.log(1 + total / Math.max(1, seen));
    return {
      word,
      forms: new Set(forms),
      fuzzy,
      weight,
      number: isNumber(word),
    };
  });
  const text = terms.filter((t) => !t.number);
  // Las que nadie tiene cuentan como una sola: «repelente para mosquitos niños»
  // no se descarta por sumar detalles que no están en ningún nombre.
  const textWeight =
    text.filter((t) => t.forms.size).reduce((n, t) => n + t.weight, 0) +
    Math.max(0, ...text.filter((t) => !t.forms.size).map((t) => t.weight));

  return index.items
    .map(({ item, words: have, extra }) => {
      const named = new Set(
        terms.filter((t) => have.some((w) => t.forms.has(w))),
      );
      const hit = terms.filter((t) => named.has(t) || extra.has(t.word));
      const score = hit.reduce(
        (n, t) =>
          n +
          t.weight * (named.has(t) ? WEIGHTS.name : (extra.get(t.word) ?? 0)),
        0,
      );
      const byName = hit.some((t) => !t.number && named.has(t));
      // Los números (500, x30) ordenan, pero no bastan para coincidir.
      const base = hit
        .filter((t) => !t.number)
        .reduce((n, t) => n + t.weight, 0);
      const match: MatchKind = hit.some((t) => t.fuzzy)
        ? 'aproximada'
        : terms.every((t) => have.includes(t.word))
          ? 'exacta'
          : byName
            ? 'parcial'
            : 'relacionada';
      const min = byName ? MIN_MATCH : MIN_MATCH_DETAIL;
      return { item, match, score, ok: base / textWeight >= min, have };
    })
    .filter((r) => r.ok)
    .sort(
      (a, b) =>
        b.score - a.score ||
        Number(opts.available?.(b.item) ?? 0) -
          Number(opts.available?.(a.item) ?? 0) ||
        a.have.length - b.have.length,
    )
    .slice(0, opts.limit ?? 8)
    .map(({ item, match }) => ({ item, match }));
}

/** La palabra más larga: la que mejor distingue cuando no hay catálogo copiado. */
export function keyWord(query: string): string | undefined {
  return query
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 2 && searchWords(w).length && !/^\d/.test(w))
    .sort((a, b) => b.length - a.length)[0];
}

/** Último tramo de la ruta: /product/dolopak/ → dolopak. */
export function slugOf(url: string): string | undefined {
  try {
    const parts = new URL(url).pathname.split('/').filter(Boolean);
    return parts.length
      ? decodeURIComponent(parts[parts.length - 1]).toLowerCase()
      : undefined;
  } catch {
    return undefined;
  }
}
