import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { samePhone } from '../shared/phone';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { createHash, randomBytes } from 'node:crypto';
import { Model, Types } from 'mongoose';
import { AiAgent } from '../ai-agents/ai-agent.schema';
import { AuditService } from '../audit/audit.service';
import {
  decodeHtml,
  normalizeStoreUrl,
} from '../ai-agents/store/woo-store.service';
import { assertPublicHost } from '../shared/network';
import { SecretBox } from '../shared/secret-box';
import {
  type CatalogStatus,
  StoreCatalogService,
} from './store-catalog.service';
import { Tenant } from '../tenants/tenant.schema';
import { WooConnection } from './woo-connection.schema';

const TIMEOUT_MS = 10_000;
const PENDING_MS = 30 * 60_000;
const MAX_ORDERS = 10;
/** Pedidos por página y páginas al leer las ventas de anuncios (HU154). */
const SALES_PAGE = 50;
const SALES_PAGES = 200;
const KEY_RE = /^ck_[a-f0-9]{40}$/i;
const SECRET_RE = /^cs_[a-f0-9]{40}$/i;
const ORDER_FIELDS =
  'id,number,status,date_created_gmt,total,currency,currency_symbol,billing,line_items,shipping_lines';

const STATUS: Record<string, string> = {
  pending: 'Pendiente de pago',
  'on-hold': 'En espera',
  processing: 'En preparación',
  completed: 'Completado',
  cancelled: 'Cancelado',
  refunded: 'Reembolsado',
  failed: 'Pago fallido',
};

export interface WooOrder {
  id: number;
  number?: string;
  status: string;
  date_created_gmt?: string;
  total?: string;
  currency?: string;
  currency_symbol?: string;
  billing?: { phone?: string; email?: string };
  line_items?: { name: string; quantity: number }[];
  shipping_lines?: { method_title?: string }[];
  meta_data?: { key?: string; value?: unknown }[];
}

export interface StoreOrder {
  id: number;
  number: string;
  status: string;
  statusLabel: string;
  date: string | null;
  total: string;
  items: { name: string; quantity: number }[];
  shipping: string | null;
}

export interface StoreStatus {
  connected: boolean;
  storeUrl: string | null;
  connectedAt: Date | null;
  lastError: string | null;
  /** Tienda que ya usa un agente, para no escribirla otra vez. */
  suggestedUrl: string | null;
  /** Agentes publicados que consultan esta tienda. */
  agents: number;
  catalog: CatalogStatus | null;
}

/** Error de la tienda con un mensaje que dice qué hacer. */
class StoreError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, '');
const uses = (a: { storeUrl?: string }, url?: string | null) =>
  !!url && !!a.storeUrl && hostOf(a.storeUrl) === hostOf(url);
const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');
/** Cómo buscarlo en la tienda: seguido y como se suele escribir, en grupos. */
function phoneTerms(phone?: string): string[] {
  const d = (phone ?? '').replace(/\D/g, '');
  if (d.length < 8) return [];
  const nine = d.slice(-9);
  return [d.slice(-8), `${nine.slice(-6, -3)} ${nine.slice(-3)}`];
}
const sameEmail = (a?: string, b?: string) =>
  !!a?.trim() && a.trim().toLowerCase() === b?.trim().toLowerCase();

/**
 * Conexión de solo lectura con la tienda WooCommerce de la empresa (HU134).
 * Los pedidos no se guardan: se consultan cuando alguien los pide.
 */
@Injectable()
export class WooConnectionService {
  private readonly logger = new Logger(WooConnectionService.name);
  private readonly box: SecretBox;

  constructor(
    @InjectModel(WooConnection.name) private conns: Model<WooConnection>,
    @InjectModel(AiAgent.name) private agents: Model<AiAgent>,
    @InjectModel(Tenant.name) private tenants: Model<Tenant>,
    private catalog: StoreCatalogService,
    private audit: AuditService,
    private config: ConfigService,
  ) {
    this.box = new SecretBox(
      config.get<string>('EMAIL_ENCRYPTION_KEY') ||
        config.getOrThrow<string>('JWT_SECRET'),
    );
  }

  // ── Conexión ───────────────────────────────────────────────────────────

  async status(tenantId: string): Promise<StoreStatus> {
    const [conn, agents] = await Promise.all([
      this.find(tenantId),
      this.storeAgents(tenantId),
    ]);
    const storeUrl = conn?.consumerKey ? conn.storeUrl! : null;
    const using = agents.filter((a) => a.published && uses(a, storeUrl));
    return {
      connected: !!storeUrl,
      storeUrl,
      connectedAt: (storeUrl && conn?.connectedAt) || null,
      lastError: (storeUrl && conn?.lastError) || null,
      suggestedUrl: agents[0]?.storeUrl ?? null,
      agents: using.length,
      // La copia se guarda con la dirección que usa el agente.
      catalog: using.length
        ? await this.catalog.status(using[0].storeUrl!)
        : null,
    };
  }

  /** Para el CRM: si hay tienda y cuál, sin más detalle. */
  async enabled(
    tenantId: string,
  ): Promise<{ connected: boolean; storeUrl: string | null }> {
    const conn = await this.find(tenantId);
    return conn?.consumerKey
      ? { connected: true, storeUrl: conn.storeUrl! }
      : { connected: false, storeUrl: null };
  }

  /** URL de la propia tienda donde el dueño aprueba el acceso de lectura. */
  async authorizeUrl(
    tenantId: string,
    userId: string,
    rawUrl: string,
  ): Promise<string> {
    const storeUrl = await this.resolveStore(rawUrl);
    const code = randomBytes(24).toString('base64url');
    const pending = {
      hash: sha256(code),
      storeUrl,
      expiresAt: new Date(Date.now() + PENDING_MS),
      userId,
    };
    await this.conns
      .updateOne(
        { tenantId: new Types.ObjectId(tenantId) },
        { $set: { pending } },
        { upsert: true },
      )
      .exec();
    const env = (k: string) =>
      (this.config.get<string>(k) || '').replace(/\/$/, '');
    const q = new URLSearchParams({
      // El dueño ve en su WordPress para qué empresa aprueba: si no es la suya,
      // no aprueba.
      app_name: `Maya CRM (${await this.companyName(tenantId)})`,
      scope: 'read',
      user_id: code,
      return_url: `${env('FRONTEND_URL')}/settings?woo=return`,
      callback_url: `${env('PUBLIC_API_URL')}/public/store/woocommerce/callback`,
    });
    return `${storeUrl}/wc-auth/v1/authorize?${q}`;
  }

  /**
   * WooCommerce entrega aquí las claves. El código es de un solo uso y se
   * consume en la misma operación que lo comprueba.
   */
  async complete(code: string, key: string, secret: string): Promise<void> {
    if (!KEY_RE.test(key) || !SECRET_RE.test(secret))
      throw new BadRequestException('Claves no válidas');
    const conn = await this.conns
      .findOneAndUpdate(
        {
          'pending.hash': sha256(code),
          'pending.expiresAt': { $gt: new Date() },
        },
        { $unset: { pending: 1 } },
      )
      .lean()
      .exec();
    if (!conn?.pending)
      throw new BadRequestException('Autorización no válida o vencida');
    const tenantId = String(conn.tenantId);
    const { storeUrl, userId } = conn.pending;
    await this.save(tenantId, userId, storeUrl, key, secret);
    // Nadie tiene sesión aquí: se anota a nombre de quien pidió conectar.
    await this.audit.log({
      tenantId,
      userId,
      action: 'store.connected',
      resource: 'woocommerce',
      details: { storeUrl },
    });
    // La tienda espera esta respuesta para seguir: la prueba va después.
    void this.verify(tenantId);
  }

  /** Alternativa cuando un plugin de seguridad bloquea la autorización. */
  async connectManual(
    tenantId: string,
    userId: string,
    input: { storeUrl: string; consumerKey: string; consumerSecret: string },
  ): Promise<void> {
    const key = input.consumerKey.trim();
    const secret = input.consumerSecret.trim();
    if (!KEY_RE.test(key) || !SECRET_RE.test(secret))
      throw new BadRequestException(
        'Revisa las claves: la del cliente empieza por ck_ y la secreta por cs_.',
      );
    const storeUrl = await this.resolveStore(input.storeUrl);
    try {
      await this.request(storeUrl, key, secret, 'orders', {
        per_page: '1',
        _fields: 'id',
      });
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }
    await this.save(tenantId, userId, storeUrl, key, secret);
  }

  async disconnect(tenantId: string): Promise<void> {
    await this.conns
      .deleteOne({ tenantId: new Types.ObjectId(tenantId) })
      .exec();
  }

  /** Vuelve a leer el catálogo que consulta el agente. */
  async syncCatalog(tenantId: string): Promise<void> {
    const conn = await this.find(tenantId);
    const agent = (await this.storeAgents(tenantId)).find(
      (a) => a.published && uses(a, conn?.storeUrl),
    );
    if (!agent?.storeUrl)
      throw new BadRequestException(
        'Ningún agente publicado usa esta tienda. Configúrala en Agentes IA, pestaña Tienda.',
      );
    this.catalog.syncInBackground(agent.storeUrl);
  }

  // ── Pedidos ────────────────────────────────────────────────────────────

  /** Pedidos de un contacto, por su teléfono o su correo. */
  async ordersOf(
    tenantId: string,
    who: { phone?: string; email?: string },
  ): Promise<StoreOrder[]> {
    const conn = await this.find(tenantId);
    if (!conn?.consumerKey)
      throw new NotFoundException('No hay una tienda conectada');
    const terms = [...phoneTerms(who.phone), who.email?.trim()].filter(
      (t): t is string => !!t,
    );
    try {
      const lists = await Promise.all(
        terms.map((search) =>
          this.fetchOrders<WooOrder[]>(conn, 'orders', {
            search,
            per_page: '20',
          }),
        ),
      );
      const mine = new Map(
        lists
          .flat()
          // La búsqueda de la tienda es amplia: solo valen las coincidencias reales.
          .filter(
            (o) =>
              samePhone(o.billing?.phone, who.phone) ||
              sameEmail(o.billing?.email, who.email),
          )
          .map((o) => [o.id, o]),
      );
      return [...mine.values()]
        .sort((a, b) =>
          (b.date_created_gmt ?? '').localeCompare(a.date_created_gmt ?? ''),
        )
        .slice(0, MAX_ORDERS)
        .map(toOrder);
    } catch (err) {
      throw new BadGatewayException((err as Error).message);
    }
  }

  /** Pedidos creados o cambiados desde una fecha, con su origen (HU154). */
  async ordersSince(
    conn: Parameters<WooConnectionService['fetchOrders']>[0],
    since: Date,
  ): Promise<WooOrder[]> {
    const all: WooOrder[] = [];
    for (let page = 1; page <= SALES_PAGES; page++) {
      const list = await this.fetchOrders<WooOrder[]>(conn, 'orders', {
        modified_after: since.toISOString().slice(0, 19),
        dates_are_gmt: 'true',
        status: 'any',
        per_page: String(SALES_PAGE),
        page: String(page),
        _fields: 'id,status,date_created_gmt,total,currency,billing,meta_data',
      });
      all.push(...list);
      if (list.length < SALES_PAGE) return all;
    }
    this.logger.warn(
      `Tienda de ${String(conn.tenantId)}: más de ${SALES_PAGE * SALES_PAGES} pedidos en una lectura; los más antiguos se omiten.`,
    );
    return all;
  }

  /** Si la tienda del agente es la que conectó la empresa. */
  async covers(tenantId: string, storeUrl: string): Promise<boolean> {
    const conn = await this.find(tenantId);
    return !!conn?.consumerKey && hostOf(conn.storeUrl!) === hostOf(storeUrl);
  }

  /**
   * Un pedido, solo para quien lo hizo. Si no se puede comprobar devuelve lo
   * mismo que si no existiera: así no se confirma un pedido ajeno. Con solo el
   * correo (que cualquiera puede escribir) no se dicen los productos.
   */
  async orderFor(
    tenantId: string,
    number: string,
    who: { phone?: string; email?: string },
  ): Promise<(Omit<StoreOrder, 'items'> & Partial<StoreOrder>) | null> {
    const conn = await this.find(tenantId);
    const digits = (v: unknown) => String(v).replace(/\D/g, '');
    const wanted = digits(number);
    // Con numeración propia («FC-20561») la tienda se busca por el número entero.
    const term = /[a-z0-9][a-z0-9-]*-\d[a-z0-9-]*/i.exec(number)?.[0] ?? wanted;
    if (!conn?.consumerKey || !wanted || wanted.length > 12) return null;
    const is = (o?: WooOrder) => !!o && digits(o.number ?? o.id) === wanted;
    let order: WooOrder | undefined;
    try {
      order = await this.fetchOrders<WooOrder>(conn, `orders/${wanted}`);
    } catch (err) {
      if (!(err instanceof StoreError) || err.status !== 404) throw err;
    }
    // Con un plugin de numeración, el número no es el id interno.
    if (!is(order)) {
      const found = (
        await this.fetchOrders<WooOrder[]>(conn, 'orders', {
          search: term.slice(0, 30),
          per_page: '20',
        })
      ).filter(is);
      // Dos series pueden compartir dígitos (A-15 y B-15): vale el de quien escribe.
      order =
        found.find((o) => samePhone(o.billing?.phone, who.phone)) ??
        found.find((o) => sameEmail(o.billing?.email, who.email));
    }
    if (!order) return null;
    if (samePhone(order.billing?.phone, who.phone)) return toOrder(order);
    if (!sameEmail(order.billing?.email, who.email)) return null;
    const rest: Partial<StoreOrder> & Omit<StoreOrder, 'items'> =
      toOrder(order);
    delete rest.items;
    return rest;
  }

  // ── Interno ────────────────────────────────────────────────────────────

  private async companyName(tenantId: string) {
    const t = await this.tenants.findById(tenantId, { name: 1 }).lean().exec();
    return (t?.name ?? 'sin nombre').slice(0, 60);
  }

  private storeAgents(tenantId: string) {
    return this.agents
      .find(
        {
          tenantId: { $in: [tenantId, new Types.ObjectId(tenantId)] },
          storeUrl: { $type: 'string', $ne: '' },
        },
        { storeUrl: 1, published: 1 },
      )
      .lean()
      .exec();
  }

  private find(tenantId: string) {
    return this.conns
      .findOne({ tenantId: new Types.ObjectId(tenantId) })
      .lean()
      .exec();
  }

  private async save(
    tenantId: string,
    userId: string,
    storeUrl: string,
    key: string,
    secret: string,
  ) {
    await this.conns
      .updateOne(
        { tenantId: new Types.ObjectId(tenantId) },
        {
          $set: {
            storeUrl,
            consumerKey: this.box.encrypt(key),
            consumerSecret: this.box.encrypt(secret),
            connectedAt: new Date(),
            connectedBy: userId,
            lastError: null,
          },
          // Otra tienda u otra conexión: sus pedidos se leen desde el principio.
          $unset: { pending: 1, salesSyncedTo: 1, salesClaimedAt: 1 },
        },
        { upsert: true },
      )
      .exec();
  }

  private async verify(tenantId: string) {
    try {
      const conn = await this.find(tenantId);
      if (conn?.consumerKey)
        await this.fetchOrders(conn, 'orders', { per_page: '1' });
    } catch (err) {
      this.logger.warn(
        `Tienda de ${tenantId} conectada con aviso: ${(err as Error).message}`,
      );
    }
  }

  /** Dirección final de la tienda, comprobando que tenga WooCommerce. */
  private async resolveStore(rawUrl: string): Promise<string> {
    let base = normalizeStoreUrl(rawUrl);
    // Una sola redirección, y solo entre la dirección con y sin www.
    for (let hop = 0; hop < 2; hop++) {
      const res = await this.get(
        `${base}/wp-json/wc/store/v1/products?per_page=1&_fields=id`,
      ).catch((err: Error) => {
        throw new BadRequestException(err.message);
      });
      const to = res.headers.get('location');
      if (res.status >= 300 && res.status < 400 && to) {
        const next = new URL(to, base);
        if (next.protocol === 'https:' && hostOf(next.href) === hostOf(base)) {
          base = next.origin;
          continue;
        }
      }
      const body: unknown = res.ok ? await res.json().catch(() => null) : null;
      if (Array.isArray(body)) return base;
      break;
    }
    throw new BadRequestException(
      'No encontramos WooCommerce en esa dirección. Escribe la dirección principal de tu tienda, por ejemplo https://mitienda.com',
    );
  }

  private async get(
    url: string,
    headers: Record<string, string> = {},
  ): Promise<Response> {
    try {
      await assertPublicHost(new URL(url).hostname);
      return await fetch(url, {
        headers: { Accept: 'application/json', ...headers },
        // Las claves no deben seguir una redirección a otro sitio.
        redirect: 'manual',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new StoreError(
        'La tienda no respondió. Revisa la dirección o inténtalo en unos minutos.',
      );
    }
  }

  private async request<T>(
    storeUrl: string,
    key: string,
    secret: string,
    path: string,
    params: Record<string, string> = {},
  ): Promise<T> {
    const q = new URLSearchParams({ _fields: ORDER_FIELDS, ...params });
    const res = await this.get(`${storeUrl}/wp-json/wc/v3/${path}?${q}`, {
      Authorization: `Basic ${Buffer.from(`${key}:${secret}`).toString('base64')}`,
    });
    if (res.status === 401 || res.status === 403)
      throw new StoreError(
        'La tienda rechazó la clave. Vuelve a conectarla; si sigue igual, pide a tu hosting que permita la cabecera Authorization o revisa tu plugin de seguridad.',
        res.status,
      );
    if (res.status === 404)
      throw new StoreError('La tienda no encontró el dato pedido.', 404);
    const body = res.ok ? ((await res.json().catch(() => null)) as T) : null;
    if (!body)
      throw new StoreError(
        `La tienda respondió con un error (HTTP ${res.status}). Inténtalo en unos minutos.`,
        res.status,
      );
    return body;
  }

  private keysOf(conn: Pick<WooConnection, 'consumerKey' | 'consumerSecret'>) {
    try {
      return [conn.consumerKey!, conn.consumerSecret!].map((v) =>
        this.box.decrypt(v),
      );
    } catch {
      throw new StoreError(
        'No se pudieron leer las claves guardadas. Desconecta la tienda y vuelve a conectarla.',
      );
    }
  }

  /** Consulta con las claves guardadas y anota el último error. */
  private async fetchOrders<T>(
    conn: Pick<
      WooConnection,
      'tenantId' | 'storeUrl' | 'consumerKey' | 'consumerSecret' | 'lastError'
    >,
    path: string,
    params?: Record<string, string>,
  ): Promise<T> {
    const note = (lastError: string | null) =>
      this.conns
        .updateOne({ tenantId: conn.tenantId }, { $set: { lastError } })
        .exec();
    try {
      const [key, secret] = this.keysOf(conn);
      const body = await this.request<T>(
        conn.storeUrl!,
        key,
        secret,
        path,
        params,
      );
      if (conn.lastError) await note(null);
      return body;
    } catch (err) {
      // Un pedido que no existe no es un problema de la conexión.
      if (!(err instanceof StoreError && err.status === 404))
        await note((err as Error).message);
      throw err;
    }
  }
}

function toOrder(o: WooOrder): StoreOrder {
  const symbol = decodeHtml(o.currency_symbol || o.currency || '');
  return {
    id: o.id,
    number: String(o.number ?? o.id),
    status: o.status,
    statusLabel: STATUS[o.status] ?? o.status,
    date: o.date_created_gmt ? `${o.date_created_gmt}Z` : null,
    total: `${symbol} ${o.total ?? '0'}`.trim(),
    items: (o.line_items ?? []).map((i) => ({
      name: decodeHtml(i.name),
      quantity: i.quantity,
    })),
    shipping: o.shipping_lines?.[0]?.method_title || null,
  };
}
