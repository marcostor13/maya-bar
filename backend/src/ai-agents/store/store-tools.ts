import type { AiTool, AiToolCall } from '../../ai/ai.service';
import {
  money,
  normalizeStoreUrl,
  StoreProduct,
  StoreProductFull,
} from './woo-store.service';
import type { WooConnectionService } from '../../store/woo-connection.service';
import { slugOf } from '../../store/product-search';
import type { StoreCatalogService } from '../../store/store-catalog.service';
import { storeUrlsIn } from '../chat-links';

/** Cómo se arma el link de pago de la tienda. */
export const STORE_CART_MODES = ['native', 'multi'] as const;
export type StoreCartMode = (typeof STORE_CART_MODES)[number];

export interface StorePhoto {
  url: string;
  name: string;
  /** Para la tarjeta de Instagram y Messenger (HU120). */
  price?: string;
  link?: string;
}

export interface StoreToolOptions {
  storeUrl: string;
  cartMode: StoreCartMode;
  /** Canal de la conversación, para medir las ventas del agente con UTM. */
  channel: string;
  /** Si el agente puede derivar: agrega la herramienta derivar_a_humano. */
  handoffEnabled: boolean;
  /** Tienda conectada por la empresa: agrega consultar_pedido (HU134). */
  orders?: {
    lookup: WooConnectionService['orderFor'];
    tenantId: string;
    /** Teléfono verificado por el canal (WhatsApp), no el que diga el cliente. */
    phone?: string;
    email?: string;
  };
}

const MAX_PHOTOS = 3;
const MAX_ITEMS = 20;
/** Enlaces de producto que se identifican por mensaje. */
const MAX_LINKED = 3;
/** Mensajes más largos no se buscan tal cual: casi todo sería ruido. */
const MAX_RAW_QUERY = 160;
/** Intentos por mensaje: que nadie recorra números de pedido. */
const MAX_ORDER_LOOKUPS = 3;

const SEARCH_TOOL: AiTool = {
  name: 'buscar_producto',
  description:
    'Busca productos en la tienda online y devuelve en tiempo real nombre, precio, stock, link e id. Úsala SIEMPRE que el cliente pregunte por un producto, su precio o disponibilidad, o para buscar alternativas por principio activo. Si preguntan por varios productos, llámala varias veces a la vez.',
  parameters: {
    type: 'object',
    properties: {
      consulta: {
        type: 'string',
        description:
          "Solo el nombre comercial, principio activo, marca y/o concentración, sin frases. Ej: 'amoxicilina 500', 'repelente off'. También acepta el enlace de un producto de la tienda.",
      },
    },
    required: ['consulta'],
  },
};

const PHOTO_TOOL: AiTool = {
  name: 'enviar_foto_producto',
  description:
    'Envía al cliente la foto del producto. Úsala cuando pregunta por un producto concreto, pide la foto o quiere confirmar que es el correcto. Con una sola foto, tu respuesta final viaja como su pie de foto, en el mismo mensaje: escribe tu respuesta normal (nombre, precio, stock, link y pregunta de cierre) y no menciones que enviaste la foto.',
  parameters: {
    type: 'object',
    properties: {
      producto_id: {
        type: 'integer',
        description: 'id devuelto por buscar_producto',
      },
    },
    required: ['producto_id'],
  },
};

const PAY_TOOL: AiTool = {
  name: 'generar_link_pago',
  description:
    'Genera el link que abre el checkout de la tienda con los productos y cantidades ya cargados. Úsala SOLO cuando el cliente ya quiere comprar o pagar, y después de reconfirmar el stock con buscar_producto en este mismo turno.',
  parameters: {
    type: 'object',
    properties: {
      items: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: {
              type: 'integer',
              description: 'id del producto devuelto por buscar_producto',
            },
            cantidad: { type: 'integer', minimum: 1, maximum: 99 },
          },
          required: ['id', 'cantidad'],
        },
      },
    },
    required: ['items'],
  },
};

const ORDER_TOOL: AiTool = {
  name: 'consultar_pedido',
  description:
    'Consulta el estado de un pedido hecho en la tienda online. Pide antes el número de pedido. Comprueba sola que el pedido sea de quien escribe; si no lo reconoce, pide el correo de la compra y vuelve a llamarla con él.',
  parameters: {
    type: 'object',
    properties: {
      numero: { type: 'string', description: 'Número de pedido. Ej: 20561' },
      correo: {
        type: 'string',
        description: 'Correo con el que compró, solo si el cliente lo dio',
      },
    },
    required: ['numero'],
  },
};

const HANDOFF_TOOL: AiTool = {
  name: 'derivar_a_humano',
  description:
    'Pasa la conversación a un asesor humano con un resumen del caso. Úsala SOLO en los casos de derivación de tus instrucciones (reclamo, el cliente lo pide, etc.), nunca para terminar una respuesta. Después de usarla ya no podrás responder este chat: escribe en tu respuesta una frase avisándole al cliente.',
  parameters: {
    type: 'object',
    properties: {
      motivo: {
        type: 'string',
        enum: [
          'reclamo',
          'pedido_existente',
          'stock_tienda',
          'consulta_farmaceutica',
          'venta_corporativa',
          'producto_no_encontrado',
          'cliente_lo_pide',
          'otro',
        ],
      },
      resumen: {
        type: 'string',
        description:
          'Nombre del cliente, productos, qué se le informó y qué necesita',
      },
    },
    required: ['motivo', 'resumen'],
  },
};

/**
 * Lo que ve el modelo de un producto: sin la URL de la foto ni datos internos.
 * Lo que no aplica se omite: son tokens que se pagan en cada vuelta.
 */
function forModel(p: StoreProductFull): Partial<StoreProduct> {
  return {
    id: p.id,
    nombre: p.nombre,
    precio: p.precio,
    ...(p.precio_regular ? { precio_regular: p.precio_regular } : {}),
    disponible: p.disponible,
    ...(p.stock_bajo != null ? { stock_bajo: p.stock_bajo } : {}),
    ...(p.requiere_receta ? { requiere_receta: true } : {}),
    link: p.link,
    ...(p.tiene_foto ? {} : { tiene_foto: false }),
    ...(p.coincidencia ? { coincidencia: p.coincidencia } : {}),
    ...(p.precio_confirmado === false ? { precio_confirmado: false } : {}),
  };
}

/**
 * Herramientas de tienda para UNA respuesta del agente. Guarda los productos
 * que el modelo vio (el link de pago y la foto solo aceptan ids buscados en
 * este turno) y lo que hay que enviar al terminar: fotos y derivación.
 */
export class StoreToolSession {
  readonly tools: AiTool[];
  readonly photos: StorePhoto[] = [];
  handoff: { reason?: string } | null = null;

  private readonly seen = new Map<number, StoreProductFull>();
  private readonly base: string;
  private lookups = 0;

  constructor(
    private readonly store: StoreCatalogService,
    private readonly opts: StoreToolOptions,
  ) {
    this.base = normalizeStoreUrl(opts.storeUrl);
    this.tools = [
      SEARCH_TOOL,
      PHOTO_TOOL,
      PAY_TOOL,
      ...(opts.orders ? [ORDER_TOOL] : []),
      ...(opts.handoffEnabled ? [HANDOFF_TOOL] : []),
    ];
  }

  run = async (call: AiToolCall): Promise<unknown> => {
    const text = (k: string) => {
      const v = call.input[k];
      return typeof v === 'string' || typeof v === 'number' ? String(v) : '';
    };
    switch (call.name) {
      case 'buscar_producto':
        return this.search(text('consulta'));
      case 'enviar_foto_producto':
        return this.photo(Number(call.input.producto_id));
      case 'generar_link_pago':
        return this.paymentLink(call.input.items);
      case 'consultar_pedido':
        return this.order(text('numero'), text('correo'));
      case 'derivar_a_humano':
        return this.derive(text('motivo'), text('resumen'));
      default:
        return { error: `Herramienta desconocida: ${call.name}` };
    }
  };

  /**
   * Búsquedas hechas antes de llamar al modelo (HU137): le ahorran una vuelta y
   * aseguran que responda con datos de la tienda. `exact`: todas dieron con un
   * producto que coincide del todo, así que no queda nada que interpretar.
   */
  async prefetch(
    queries: string[],
  ): Promise<{ results: unknown[]; exact: boolean }> {
    const results = await Promise.all(
      queries.map(async (consulta) => ({
        consulta,
        ...(await this.search(consulta)),
      })),
    );
    return {
      results,
      exact: results.every(
        (r) =>
          'productos' in r &&
          (r.productos as Partial<StoreProduct>[]).some(
            (p) => p.coincidencia === 'exacta',
          ),
      ),
    };
  }

  /** Sin clasificador: solo si el mensaje nombra un producto tal cual. */
  async prefetchExact(message: string): Promise<unknown[]> {
    if (message.length > MAX_RAW_QUERY) return [];
    if (!(await this.store.hasExact(this.base, message).catch(() => false)))
      return [];
    return (await this.prefetch([message])).results;
  }

  private async search(query: string) {
    if (!query.trim()) return { error: 'consulta vacía' };
    try {
      const [url] = storeUrlsIn(query, this.base);
      const linked = url && (await this.store.byUrl(this.base, url));
      // Enlace que no se reconoce: valen las palabras de su dirección.
      const words = url ? (slugOf(url) ?? '').replace(/[-_]+/g, ' ') : query;
      const items = linked
        ? [linked]
        : words
          ? await this.store.search(this.base, words)
          : [];
      items.forEach((p) => this.seen.set(p.id, p));
      return items.length
        ? { productos: items.map(forModel) }
        : {
            productos: [],
            nota: 'Sin resultados. Antes de decir que no lo encuentras, prueba UNA vez más solo con la marca o el principio activo.',
          };
    } catch {
      return {
        error: 'web_no_responde',
        link_busqueda: `${this.base}/?s=${encodeURIComponent(query)}&post_type=product`,
      };
    }
  }

  /**
   * Productos cuyos enlaces pegó el cliente en su mensaje: ya cuentan como
   * buscados. Los que no se pueden identificar se omiten.
   */
  async linked(message: string): Promise<Partial<StoreProduct>[]> {
    const urls = storeUrlsIn(message, this.base).slice(0, MAX_LINKED);
    const items = await Promise.all(
      urls.map((u) => this.store.byUrl(this.base, u).catch(() => undefined)),
    );
    return items.flatMap((p) => {
      if (!p) return [];
      this.seen.set(p.id, p);
      return [forModel(p)];
    });
  }

  private photo(id: number) {
    const p = this.seen.get(id);
    if (!p)
      return {
        enviado: false,
        motivo:
          'Busque el producto con buscar_producto antes de enviar su foto.',
      };
    if (!p.foto) return { enviado: false, motivo: 'sin_foto' };
    if (this.photos.some((f) => f.url === p.foto))
      return { enviado: false, motivo: 'ya_enviada' };
    if (this.photos.length >= MAX_PHOTOS)
      return { enviado: false, motivo: 'máximo 3 fotos por respuesta' };
    this.photos.push({
      url: p.foto,
      name: p.nombre,
      price: p.precio,
      link: p.link,
    });
    return {
      enviado: true,
      nota: 'La foto sale con tu respuesta final como pie de foto. Escribe tu respuesta normal y no menciones que enviaste la foto.',
    };
  }

  private paymentLink(raw: unknown) {
    const items = (Array.isArray(raw) ? raw : [])
      .map((i: { id?: unknown; cantidad?: unknown }) => ({
        id: Number(i?.id),
        qty: Math.min(99, Math.max(1, Math.trunc(Number(i?.cantidad) || 1))),
      }))
      .filter((i) => Number.isInteger(i.id) && i.id > 0)
      .slice(0, MAX_ITEMS);
    if (!items.length) return { error: 'Indique al menos un producto.' };

    const errores: string[] = [];
    for (const i of items) {
      const p = this.seen.get(i.id);
      if (!p)
        errores.push(
          `El id ${i.id} no salió de buscar_producto en este turno: búsquelo de nuevo.`,
        );
      else if (!p.disponible) errores.push(`${p.nombre} está agotado.`);
    }
    if (errores.length) return { error: errores };

    const resumen = items.map((i) => {
      const p = this.seen.get(i.id)!;
      return `${i.qty} × ${p.nombre} – ${money(p.precioNum * i.qty, p.moneda)}`;
    });
    const total = money(
      items.reduce((n, i) => n + this.seen.get(i.id)!.precioNum * i.qty, 0),
      this.seen.get(items[0].id)!.moneda,
    );
    const utm = `utm_source=agente_ia&utm_medium=${encodeURIComponent(this.opts.channel)}`;

    if (this.opts.cartMode === 'multi') {
      const pedido = items.map((i) => `${i.id}:${i.qty}`).join(',');
      return {
        link: `${this.base}/?fc_pedido=${pedido}&${utm}`,
        resumen,
        total,
      };
    }
    // Sin el snippet de la tienda, WooCommerce solo carga un producto por link.
    const links = items.map(
      (i) =>
        `${this.base}/checkout/?add-to-cart=${i.id}&quantity=${i.qty}&${utm}`,
    );
    return items.length === 1
      ? { link: links[0], resumen, total }
      : {
          links,
          resumen,
          total,
          nota: 'Esta tienda carga un producto por link: cada link agrega su producto al carrito. Pídale al cliente que los abra en orden desde el mismo navegador; el último ya muestra el pedido completo.',
        };
  }

  private async order(number: string, email: string) {
    const o = this.opts.orders;
    if (!o) return { error: 'consulta de pedidos no disponible' };
    if (++this.lookups > MAX_ORDER_LOOKUPS)
      return { error: 'Demasiadas consultas: ofrece un asesor.' };
    try {
      const order = await o.lookup(o.tenantId, number, {
        phone: o.phone,
        email: email || o.email,
      });
      if (!order)
        return {
          encontrado: false,
          nota: 'No hay un pedido con ese número a nombre de este teléfono o correo. Pide el correo de la compra; si ya lo dio, ofrece un asesor. No confirmes ni niegues que el pedido exista.',
        };
      return {
        encontrado: true,
        numero: order.number,
        estado: order.statusLabel,
        fecha: order.date?.slice(0, 10),
        total: order.total,
        envio: order.shipping,
        ...(order.items
          ? { productos: order.items.map((i) => `${i.quantity} × ${i.name}`) }
          : {}),
      };
    } catch {
      return { error: 'web_no_responde' };
    }
  }

  private derive(motivo: string, resumen: string) {
    if (!this.opts.handoffEnabled) return { error: 'derivación no disponible' };
    const reason = [motivo, resumen].filter(Boolean).join(': ');
    this.handoff ??= { reason: reason || undefined };
    return { derivado: true };
  }
}
