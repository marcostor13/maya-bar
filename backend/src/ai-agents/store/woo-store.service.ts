import { assertPublicHost } from '../../shared/network';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';

/** Producto tal como se le entrega al modelo (ya limpio y en soles). */
export interface StoreProduct {
  id: number;
  nombre: string;
  precio: string;
  /** Solo si está en oferta (precio regular mayor al actual). */
  precio_regular: string | null;
  disponible: boolean;
  /** Unidades restantes cuando la tienda avisa de stock bajo. */
  stock_bajo: number | null;
  requiere_receta: boolean;
  link: string;
  tiene_foto: boolean;
  /** Cómo coincide con lo que pidió el cliente (HU133). */
  coincidencia?: 'exacta' | 'parcial' | 'aproximada' | 'relacionada';
  /** false: la tienda no respondió y el precio y el stock son de la última lectura. */
  precio_confirmado?: boolean;
}

/** Datos internos que no viajan al modelo: precio numérico, moneda, foto y ficha. */
export interface StoreProductFull extends StoreProduct {
  precioNum: number;
  moneda: string;
  foto?: string;
  /** Marca y categorías, para buscar. Solo en la copia del catálogo. */
  etiquetas?: string;
  /** Comienzo de la ficha en texto plano, para buscar. Solo en la copia. */
  detalle?: string;
}

interface WooImage {
  src?: string;
  srcset?: string;
}

interface WooProduct {
  id: number;
  name?: string;
  permalink?: string;
  prices?: {
    price?: string;
    regular_price?: string;
    currency_minor_unit?: number;
    currency_symbol?: string;
  };
  is_in_stock?: boolean;
  is_purchasable?: boolean;
  low_stock_remaining?: number | null;
  categories?: { name?: string }[];
  brands?: { name?: string }[];
  short_description?: string;
  description?: string;
  images?: WooImage[];
}

const FIELDS =
  'id,name,permalink,prices,is_in_stock,is_purchasable,low_stock_remaining,categories,images';
/** La lectura del catálogo trae además la ficha; las consultas en vivo no la necesitan. */
const PAGE_FIELDS = `${FIELDS},brands,short_description,description`;
/** Con la ficha entera cada producto pesa el triple y no encuentra más. */
const DETAIL_MAX = 1200;
/** «Requiere receta», «sujeto a receta», «(receta médica)»; no «sin receta». */
const NEEDS_RX =
  /(?<!no )(requiere|sujeto a|bajo|venta con) receta|\(receta m[eé]dica\)/i;
/** Con varias consultas a la vez una tienda modesta pasa de los 4 s (HU133). */
const TIMEOUT_MS = 8000;
/** Una página de 100 productos tarda más que una búsqueda. */
const PAGE_TIMEOUT_MS = 20_000;
/** Consultas simultáneas a una misma tienda: es la web en producción del cliente. */
const MAX_PARALLEL = 2;
/** El stock cambia a cada rato: la caché solo evita repetir la misma búsqueda seguida. */
const CACHE_TTL_MS = 60_000;
const CACHE_MAX = 500;
/** Foto que se envía: nítida en el móvil y por debajo del límite de WhatsApp. */
const PHOTO_WIDTH = 1024;

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

/** WooCommerce devuelve los nombres con entidades HTML (`&#8211;`). */
export function decodeHtml(s = ''): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === '#') {
      const n =
        code[1].toLowerCase() === 'x'
          ? parseInt(code.slice(2), 16)
          : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[code.toLowerCase()] ?? m;
  });
}

/** HTML de la ficha a texto corrido. */
function plainText(html = ''): string {
  return decodeHtml(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

/** Del srcset, la versión más grande que no pase de 1024 px; si no hay, el original. */
export function pickPhoto(img?: WooImage): string | undefined {
  if (!img) return undefined;
  const best = (img.srcset ?? '')
    .split(',')
    .map((s) => {
      const [url, w] = s.trim().split(/\s+/);
      return { url, w: parseInt(w, 10) };
    })
    .filter((o) => o.url && o.w <= PHOTO_WIDTH)
    .sort((a, b) => b.w - a.w)[0];
  return best?.url || img.src || undefined;
}

/**
 * Normaliza la URL de la tienda y la rechaza si no es https pública: el
 * servidor la consulta, así que no puede apuntar a la red interna.
 */
export function normalizeStoreUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new BadRequestException('La URL de la tienda no es válida');
  }
  const host = url.hostname.toLowerCase();
  const isIp = /^[\d.]+$/.test(host) || host.includes(':');
  if (
    url.protocol !== 'https:' ||
    isIp ||
    !host.includes('.') ||
    /(^|\.)(localhost|local|internal|lan)$/.test(host)
  ) {
    throw new BadRequestException(
      'La tienda debe ser una dirección pública https, ej. https://mitienda.com',
    );
  }
  return `${url.origin}`;
}

/** "S/ 40.00": símbolo de la tienda, siempre con dos decimales. */
export function money(n: number, symbol = 'S/'): string {
  return `${symbol} ${n.toFixed(2)}`;
}

/**
 * Consulta en vivo una tienda WooCommerce por su Store API pública (sin
 * credenciales): precio, stock, link y foto de cada producto.
 */
@Injectable()
export class WooStoreService {
  private readonly logger = new Logger(WooStoreService.name);
  private readonly cache = new Map<
    string,
    { at: number; data: StoreProductFull[] }
  >();
  /** Turnos por tienda: consultas en curso y las que esperan. */
  private readonly slots = new Map<
    string,
    { running: number; queue: (() => void)[] }
  >();

  async search(storeUrl: string, query: string): Promise<StoreProductFull[]> {
    const base = normalizeStoreUrl(storeUrl);
    const term = query.trim();
    if (!term) return [];
    const key = `${base}|${term.toLowerCase()}`;
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.data;

    const url = `${base}/wp-json/wc/store/v1/products?search=${encodeURIComponent(term)}&per_page=8&_fields=${FIELDS}`;
    const items = await this.fetchWithRetry(url);
    const data = items.map((p) => this.toProduct(p));

    // El Map conserva el orden de inserción: la primera clave es la más vieja.
    if (this.cache.size >= CACHE_MAX) {
      for (const oldest of this.cache.keys()) {
        this.cache.delete(oldest);
        break;
      }
    }
    this.cache.set(key, { at: Date.now(), data });
    return data;
  }

  /** Precio y stock de este momento de productos ya conocidos, en una consulta. */
  async byIds(storeUrl: string, ids: number[]): Promise<StoreProductFull[]> {
    if (!ids.length) return [];
    const base = normalizeStoreUrl(storeUrl);
    const items = await this.fetchWithRetry(
      `${base}/wp-json/wc/store/v1/products?include=${ids.join(',')}&per_page=${ids.length}&_fields=${FIELDS}`,
    );
    return items.map((p) => this.toProduct(p));
  }

  async bySlug(
    storeUrl: string,
    slug: string,
  ): Promise<StoreProductFull | undefined> {
    const base = normalizeStoreUrl(storeUrl);
    const [item] = await this.fetchWithRetry(
      `${base}/wp-json/wc/store/v1/products?slug=${encodeURIComponent(slug)}&_fields=${FIELDS}`,
    );
    return item && this.toProduct(item);
  }

  /** Una página del catálogo, en orden estable. */
  async page(
    storeUrl: string,
    page: number,
    size: number,
    order: 'id' | 'modified' = 'id',
  ): Promise<StoreProductFull[]> {
    const base = normalizeStoreUrl(storeUrl);
    const items = await this.fetchWithRetry(
      `${base}/wp-json/wc/store/v1/products?per_page=${size}&page=${page}&orderby=${order}&order=${order === 'id' ? 'asc' : 'desc'}&_fields=${PAGE_FIELDS}`,
      PAGE_TIMEOUT_MS,
    );
    return items.map((p) => this.toProduct(p));
  }

  /** Todo el catálogo publicado, de 100 en 100 (importar al catálogo de cotizaciones, HU68). */
  async listAll(storeUrl: string, max = 1000): Promise<StoreProductFull[]> {
    const base = normalizeStoreUrl(storeUrl);
    const out: StoreProductFull[] = [];
    for (let page = 1; out.length < max; page++) {
      const items = await this.fetchWithRetry(
        `${base}/wp-json/wc/store/v1/products?per_page=100&page=${page}&_fields=${FIELDS}`,
      );
      out.push(...items.map((p) => this.toProduct(p)));
      if (items.length < 100) break;
    }
    return out.slice(0, max);
  }

  /** Un reintento inmediato; si vuelve a fallar, el agente aplica su plan B. */
  private async fetchWithRetry(
    url: string,
    timeoutMs = TIMEOUT_MS,
  ): Promise<WooProduct[]> {
    let lastErr: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const body = await this.inTurn(new URL(url).host, async () => {
          const res = await this.fetchPublic(url, timeoutMs);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return (await res.json()) as unknown;
        });
        if (!Array.isArray(body)) throw new Error('respuesta inesperada');
        return body as WooProduct[];
      } catch (err) {
        lastErr = err;
      }
    }
    this.logger.warn(`La tienda no respondió (${url}): ${String(lastErr)}`);
    throw new Error('web_no_responde');
  }

  /** Sigue redirecciones (con y sin www) solo hacia direcciones públicas https. */
  private async fetchPublic(url: string, timeoutMs: number): Promise<Response> {
    const signal = AbortSignal.timeout(timeoutMs);
    let target = url;
    for (let hop = 0; hop < 4; hop++) {
      const res = await fetch(target, {
        headers: { Accept: 'application/json' },
        redirect: 'manual',
        signal,
      });
      const to =
        res.status >= 300 && res.status < 400
          ? res.headers.get('location')
          : null;
      if (!to) return res;
      const next = new URL(to, target);
      if (next.protocol !== 'https:') throw new Error('redirección no segura');
      await assertPublicHost(next.hostname);
      target = next.href;
    }
    throw new Error('demasiadas redirecciones');
  }

  /** Espera turno: nunca más de MAX_PARALLEL consultas a la misma tienda. */
  private async inTurn<T>(host: string, job: () => Promise<T>): Promise<T> {
    const slot = this.slots.get(host) ?? { running: 0, queue: [] };
    this.slots.set(host, slot);
    if (slot.running >= MAX_PARALLEL)
      // Quien termina cede su turno sin soltarlo: `running` no cambia.
      await new Promise<void>((go) => slot.queue.push(go));
    else slot.running++;
    try {
      return await job();
    } finally {
      const next = slot.queue.shift();
      if (next) next();
      else if (--slot.running === 0) this.slots.delete(host);
    }
  }

  private toProduct(p: WooProduct): StoreProductFull {
    const div = 10 ** (p.prices?.currency_minor_unit ?? 2);
    const precio = Number(p.prices?.price ?? 0) / div;
    const regular = Number(p.prices?.regular_price ?? 0) / div;
    const foto = pickPhoto(p.images?.[0]);
    const symbol = decodeHtml(p.prices?.currency_symbol) || 'S/';
    const nombre = decodeHtml(p.name);
    const ficha = plainText(
      `${p.short_description ?? ''} ${p.description ?? ''}`,
    );
    const etiquetas = [...(p.brands ?? []), ...(p.categories ?? [])]
      .map((t) => decodeHtml(t.name))
      .join(' ');
    return {
      id: p.id,
      nombre,
      precio: money(precio, symbol),
      precio_regular: regular > precio ? money(regular, symbol) : null,
      disponible: Boolean(p.is_in_stock && p.is_purchasable),
      stock_bajo: p.low_stock_remaining ?? null,
      requiere_receta:
        (p.categories ?? []).some((c) => /receta/i.test(c.name ?? '')) ||
        NEEDS_RX.test(`${nombre} ${ficha}`),
      link: p.permalink ?? '',
      tiene_foto: Boolean(foto),
      precioNum: precio,
      moneda: symbol,
      foto,
      ...(p.description === undefined
        ? {}
        : { etiquetas, detalle: ficha.slice(0, DETAIL_MAX) }),
    };
  }
}
