import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Cron } from '@nestjs/schedule';
import { randomUUID } from 'node:crypto';
import { Model } from 'mongoose';
import { AiAgent } from '../ai-agents/ai-agent.schema';
import {
  normalizeStoreUrl,
  type StoreProductFull,
  WooStoreService,
} from '../ai-agents/store/woo-store.service';
import { assertPublicHost } from '../shared/network';
import {
  buildIndex,
  keyWord,
  type SearchIndex,
  searchProducts,
  slugOf,
} from './product-search';
import { StoreCatalog, StoreProductDoc } from './store-catalog.schema';

const REFRESH_MS = 6 * 3600_000;
const RETRY_MS = 3600_000;
const LOCK_MS = 15 * 60_000;
/** Cada cuánto se mira si otra lectura renovó la copia. */
const CHECK_MS = 60_000;
const PAGE_SIZE = 100;
/**
 * Precio y stock confirmados que se reutilizan: en una misma charla se pregunta
 * varias veces por lo mismo y cada consulta a la tienda tarda 1 o 2 segundos.
 */
const CONFIRM_TTL_MS = 2 * 60_000;
const CONFIRM_MAX = 5000;
const MAX_PRODUCTS = 10_000;
/** Respiro entre páginas: la tienda es la web en producción del cliente. */
const PAUSE_MS = 300;
/** Medido con 400 productos reales: con 6 se pierde cerca del 3 % de los aciertos. */
const RESULTS = 8;
const MAX_INDEXES = 30;

const textOf = (p: StoreProductFull) => ({
  name: p.nombre,
  tags: p.etiquetas,
  detail: p.detalle,
});
/** Mongo guarda `null` donde el producto no trae el campo: es lo mismo. */
const same = (p: StoreProductFull) =>
  JSON.stringify(p, (_k, v: unknown) => v ?? undefined);
const age = (d?: Date) => (d ? Date.now() - new Date(d).getTime() : Infinity);

interface Loaded {
  syncedAt: number;
  checkedAt: number;
  index: SearchIndex<StoreProductFull>;
}

export interface CatalogStatus {
  count: number;
  syncedAt: Date | null;
  lastError: string | null;
  syncing: boolean;
}

/**
 * Copia del catálogo público de las tiendas para que el agente encuentre un
 * producto aunque el cliente no escriba el nombre exacto (HU133). La copia solo
 * sirve para encontrar: el precio y el stock se confirman en vivo.
 */
@Injectable()
export class StoreCatalogService {
  private readonly logger = new Logger(StoreCatalogService.name);
  private readonly loaded = new Map<string, Loaded>();
  private readonly confirmed = new Map<
    string,
    { at: number; product: StoreProductFull }
  >();
  private refreshing = false;

  constructor(
    @InjectModel(StoreProductDoc.name) private products: Model<StoreProductDoc>,
    @InjectModel(StoreCatalog.name) private catalogs: Model<StoreCatalog>,
    @InjectModel(AiAgent.name) private agents: Model<AiAgent>,
    private woo: WooStoreService,
  ) {}

  // ── Búsqueda ───────────────────────────────────────────────────────────

  async search(storeUrl: string, query: string): Promise<StoreProductFull[]> {
    const base = normalizeStoreUrl(storeUrl);
    const index = await this.indexOf(base);
    if (!index) {
      await this.assertPublic(base);
      this.firstSync(base);
      return this.searchLive(base, query);
    }
    const found = searchProducts(index, query, {
      limit: RESULTS,
      available: (p) => p.disponible,
    });
    // Puede ser un producto publicado después de la última lectura.
    if (!found.length) {
      await this.assertPublic(base);
      return this.woo.search(base, query);
    }
    const match = new Map(found.map((f) => [f.item.id, f.match]));
    const list = await this.confirm(
      base,
      found.map((f) => f.item),
    );
    return list.map((p) => ({ ...p, coincidencia: match.get(p.id) }));
  }

  /** ¿Hay un producto con todas las palabras del mensaje? Solo mira la copia. */
  async hasExact(storeUrl: string, query: string): Promise<boolean> {
    const index = await this.indexOf(normalizeStoreUrl(storeUrl));
    return (
      !!index &&
      searchProducts(index, query, { limit: 1 }).some(
        (f) => f.match === 'exacta',
      )
    );
  }

  /** Producto por el enlace que pegó el cliente. */
  async byUrl(
    storeUrl: string,
    url: string,
  ): Promise<StoreProductFull | undefined> {
    const base = normalizeStoreUrl(storeUrl);
    const slug = slugOf(url);
    if (!slug) return undefined;
    const index = await this.indexOf(base);
    const known = index?.items.find((i) => slugOf(i.item.link) === slug)?.item;
    if (known) return (await this.confirm(base, [known]))[0];
    await this.assertPublic(base);
    const live = await this.woo.bySlug(base, slug);
    // Una tienda que ignore el filtro devolvería un producto cualquiera.
    return live && slugOf(live.link) === slug ? live : undefined;
  }

  /** Antes de cada consulta en vivo. La copia se lee sin esto: sirve aunque falle el DNS. */
  private assertPublic(base: string): Promise<unknown> {
    return assertPublicHost(new URL(base).hostname);
  }

  /** Precio y stock de este momento; sin respuesta, los de la copia y se avisa. */
  private async confirm(
    base: string,
    items: StoreProductFull[],
  ): Promise<StoreProductFull[]> {
    try {
      const now = Date.now();
      const live = new Map<number, StoreProductFull>();
      for (const { id } of items) {
        const c = this.confirmed.get(`${base}|${id}`);
        if (c && now - c.at < CONFIRM_TTL_MS) live.set(id, c.product);
      }
      const ask = items.map((i) => i.id).filter((id) => !live.has(id));
      if (ask.length) {
        await this.assertPublic(base);
        if (this.confirmed.size > CONFIRM_MAX) this.confirmed.clear();
        for (const p of await this.woo.byIds(base, ask)) {
          live.set(p.id, p);
          this.confirmed.set(`${base}|${p.id}`, { at: now, product: p });
        }
      }
      // Lo que la tienda ya no devuelve se despublicó.
      return items.flatMap((i) => {
        const p = live.get(i.id);
        // La ficha, donde suele decir que pide receta, solo está en la copia.
        return p
          ? {
              ...p,
              requiere_receta: p.requiere_receta || i.requiere_receta,
            }
          : [];
      });
    } catch {
      return items.map((i) => ({ ...i, precio_confirmado: false }));
    }
  }

  /** Sin copia todavía: la frase tal cual y, si no hay nada, su mejor palabra. */
  private async searchLive(base: string, query: string) {
    const exact = await this.woo.search(base, query);
    const word = keyWord(query);
    if (exact.length || !word) return exact;
    const wide = await this.woo.search(base, word.replace(/s$/i, ''));
    return searchProducts(buildIndex(wide, textOf), query, {
      limit: RESULTS,
      available: (p) => p.disponible,
    }).map((f) => ({ ...f.item, coincidencia: f.match }));
  }

  private async indexOf(
    base: string,
  ): Promise<SearchIndex<StoreProductFull> | null> {
    const now = Date.now();
    const have = this.loaded.get(base);
    if (have && now - have.checkedAt < CHECK_MS) return have.index;
    const cat = await this.catalogs.findOne({ base }).lean().exec();
    if (!cat?.syncedAt || !cat.count) return null;
    const syncedAt = Math.max(
      new Date(cat.syncedAt).getTime(),
      cat.recentAt ? new Date(cat.recentAt).getTime() : 0,
    );
    if (have && have.syncedAt === syncedAt) {
      have.checkedAt = now;
      return have.index;
    }
    const docs = await this.products
      .find({ base }, { data: 1 })
      .sort({ productId: 1 })
      .lean()
      .exec();
    const index = buildIndex(
      docs.map((d) => d.data),
      textOf,
    );
    // El Map conserva el orden de inserción: la primera clave es la más vieja.
    if (!have && this.loaded.size >= MAX_INDEXES)
      this.loaded.delete([...this.loaded.keys()][0]);
    this.loaded.set(base, { syncedAt, checkedAt: now, index });
    return index;
  }

  // ── Lectura del catálogo ───────────────────────────────────────────────

  async status(storeUrl: string): Promise<CatalogStatus> {
    const cat = await this.catalogs
      .findOne({ base: normalizeStoreUrl(storeUrl) })
      .lean()
      .exec();
    return {
      count: cat?.count ?? 0,
      syncedAt: cat?.syncedAt ?? null,
      lastError: cat?.lastError ?? null,
      syncing: !!cat?.lockedUntil && new Date(cat.lockedUntil) > new Date(),
    };
  }

  syncInBackground(storeUrl: string): void {
    void this.sync(storeUrl).catch((err: unknown) =>
      this.logger.warn(`Catálogo de ${storeUrl}: ${String(err)}`),
    );
  }

  /** Tienda sin copia: se lee ya, salvo que acabe de fallar. */
  private firstSync(base: string): void {
    void this.catalogs
      .findOne({ base })
      .lean()
      .exec()
      .then((cat) => {
        if (age(cat?.attemptedAt) >= RETRY_MS) this.syncInBackground(base);
      })
      .catch((err: unknown) => this.logger.warn(String(err)));
  }

  /** Lee todo el catálogo. Si falla a medias, la copia anterior no se toca. */
  async sync(storeUrl: string, pauseMs = PAUSE_MS): Promise<boolean> {
    const base = normalizeStoreUrl(storeUrl);
    if (!(await this.lock(base))) return false;
    const started = Date.now();
    try {
      await this.assertPublic(base);
      const items = new Map<number, StoreProductFull>();
      for (let page = 1; page <= MAX_PRODUCTS / PAGE_SIZE; page++) {
        const before = items.size;
        const list = await this.woo.page(base, page, PAGE_SIZE);
        list.forEach((p) => items.set(p.id, p));
        // Termina cuando no llega nada nuevo: una página corta puede no ser la
        // última y una caché que ignora `page` repite siempre la misma.
        if (items.size === before) break;
        await new Promise((r) => setTimeout(r, pauseMs));
      }
      if (!items.size) throw new Error('la tienda no devolvió productos');
      // Una página vacía a medias parece el final: no se borra medio catálogo.
      const before = await this.products.countDocuments({ base }).exec();
      if (before > 200 && items.size < before / 2)
        throw new Error(
          `la tienda devolvió ${items.size} productos de ${before}`,
        );
      const run = randomUUID();
      await this.products.bulkWrite(
        [...items.values()].map((data) => ({
          updateOne: {
            filter: { base, productId: data.id },
            update: { $set: { data, run } },
            upsert: true,
          },
        })),
        { ordered: false },
      );
      await this.products.deleteMany({ base, run: { $ne: run } }).exec();
      await this.release(base, {
        count: items.size,
        syncedAt: new Date(),
        lastError: null,
      });
      this.loaded.delete(base);
      this.logger.log(
        `Catálogo de ${base}: ${items.size} productos en ${Math.round((Date.now() - started) / 1000)} s`,
      );
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(`Catálogo de ${base} no se pudo leer: ${msg}`);
      await this.release(base, {
        lastError:
          msg === 'web_no_responde'
            ? 'La tienda no respondió. Se reintentará en una hora.'
            : `No se pudo leer el catálogo: ${msg.slice(0, 200)}`,
      });
      return false;
    }
  }

  /**
   * Los últimos productos tocados en la tienda, en una sola consulta: lo nuevo
   * se encuentra sin esperar a la lectura completa. No borra nada; lo que se
   * despublica lo descarta la confirmación en vivo.
   */
  async syncRecent(storeUrl: string): Promise<number> {
    const base = normalizeStoreUrl(storeUrl);
    await this.assertPublic(base);
    const list = await this.woo.page(base, 1, PAGE_SIZE, 'modified');
    const have = new Map(
      (
        await this.products
          .find({ base, productId: { $in: list.map((p) => p.id) } })
          .lean()
          .exec()
      ).map((d) => [d.productId, same(d.data)]),
    );
    const changed = list.filter((p) => have.get(p.id) !== same(p));
    if (!changed.length) return 0;
    await this.products.bulkWrite(
      changed.map((data) => ({
        updateOne: {
          filter: { base, productId: data.id },
          update: { $set: { data }, $setOnInsert: { run: 'reciente' } },
          upsert: true,
        },
      })),
      { ordered: false },
    );
    await this.catalogs
      .updateOne({ base }, { $set: { recentAt: new Date() } })
      .exec();
    this.logger.log(`Catálogo de ${base}: ${changed.length} cambios recientes`);
    return changed.length;
  }

  private async lock(base: string): Promise<boolean> {
    const now = new Date();
    try {
      await this.catalogs
        .findOneAndUpdate(
          {
            base,
            $or: [{ lockedUntil: null }, { lockedUntil: { $lt: now } }],
          },
          {
            $set: {
              lockedUntil: new Date(now.getTime() + LOCK_MS),
              attemptedAt: now,
            },
          },
          { upsert: true },
        )
        .exec();
      return true;
    } catch (err) {
      // Ya existe y está bloqueada: el upsert choca con el índice único.
      if ((err as { code?: number }).code === 11000) return false;
      throw err;
    }
  }

  private async release(base: string, set: Partial<StoreCatalog>) {
    await this.catalogs
      .updateOne({ base }, { $set: { ...set, lockedUntil: null } })
      .exec();
  }

  /** Renueva, de una en una, las tiendas de los agentes publicados. */
  @Cron('*/15 * * * *')
  async refreshDue(): Promise<void> {
    if (this.refreshing) return;
    this.refreshing = true;
    try {
      const urls = await this.agents
        .distinct('storeUrl', {
          published: true,
          storeUrl: { $type: 'string' },
        })
        .exec();
      for (const url of urls.filter(Boolean)) {
        const cat = await this.catalogs.findOne({ base: url }).lean().exec();
        if (age(cat?.syncedAt) < REFRESH_MS)
          await this.syncRecent(url).catch((err: unknown) =>
            this.logger.warn(`Recientes de ${url}: ${String(err)}`),
          );
        else if (age(cat?.attemptedAt) >= RETRY_MS) await this.sync(url);
      }
    } catch (err) {
      this.logger.warn(`Renovación de catálogos: ${String(err)}`);
    } finally {
      this.refreshing = false;
    }
  }
}
