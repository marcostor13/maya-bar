import { ContentPage } from '../content.model';
import { PLAN_FACTS } from '../facts';

/**
 * HU94: más páginas por industria, solo con funciones que el producto tiene
 * (tienda WooCommerce en el agente de IA, plan agencia con marca blanca).
 */
const PUBLISHED = '2026-11-28';
const [inicia, crece] = PLAN_FACTS;
const maya = (p: typeof inicia) => `US$ ${p.usd} (S/ ${p.pen}) al mes con ${p.users} usuarios`;

export const MORE_INDUSTRY_PAGES: ContentPage[] = [
  {
    slug: 'industrias/tiendas-online',
    kind: 'industria',
    title: 'CRM con IA para tiendas online que venden por WhatsApp',
    description: 'Un agente de IA que consulta precio y stock de tu tienda WooCommerce, envía la foto del producto y el link de pago por WhatsApp, las 24 horas.',
    h1: 'CRM para tiendas online: vende por WhatsApp con tu catálogo en vivo',
    answer: `Si tienes una tienda en WooCommerce, el agente de IA de Maya CRM responde por WhatsApp e Instagram con el precio y el stock reales de tu tienda, envía la foto del producto y, cuando el cliente quiere comprar, le manda el link de pago con el carrito ya armado. Funciona las 24 horas y un vendedor puede tomar la conversación cuando quiera. Está disponible desde ${maya(inicia)}.`,
    updated: PUBLISHED,
    published: PUBLISHED,
    sections: [
      {
        h2: 'El problema de vender por WhatsApp con una tienda online',
        items: [
          'Cada consulta de precio o stock obliga a alguien a abrir la tienda y copiar el dato.',
          'De noche y en fin de semana nadie responde, y el cliente compra en otro lado.',
          'El cliente pide la foto, el link y luego el total: cuatro mensajes para una venta que podía ser uno.',
        ],
      },
      {
        h2: 'Cómo lo resuelve Maya CRM',
        steps: [
          'Conectas tu tienda WooCommerce al agente de IA escribiendo la dirección de la tienda: no hacen falta claves, porque el agente lee el catálogo público de la tienda.',
          'El cliente pregunta por un producto: el agente lo busca en la tienda y responde con nombre, precio, stock y link en tiempo real.',
          'Si quiere verlo, el agente envía la foto con la respuesta como pie, en un solo mensaje.',
          'Cuando decide comprar, el agente reconfirma el stock y le envía el link de pago con los productos y cantidades cargados.',
          'La conversación queda en la ficha del cliente para el seguimiento y las campañas de recompra.',
        ],
      },
      {
        h2: 'Qué incluye',
        table: {
          head: ['Función', 'Detalle'],
          rows: [
            ['Precio y stock en vivo', 'Consulta la tienda en cada pregunta; no depende de un catálogo copiado'],
            ['Foto del producto', 'La envía con la respuesta como pie de foto'],
            ['Link de pago', 'De un producto, o de varios con el carrito armado (requiere un fragmento instalado en la tienda)'],
            ['Canales', 'WhatsApp e Instagram desde la misma bandeja'],
            ['Campañas de recompra', `Campañas masivas de WhatsApp desde Crece (${maya(crece)})`],
          ],
        },
      },
    ],
    faqs: [
      { q: '¿Funciona con Shopify?', a: 'Hoy la conexión de la tienda en el agente es con WooCommerce. Con otra plataforma, el agente puede responder con un catálogo en PDF que tú le subes, sin precio ni stock en vivo.' },
      { q: '¿El agente puede vender un producto sin stock?', a: 'No debería: antes de generar el link de pago vuelve a consultar el stock en la tienda.' },
      { q: '¿Necesito un programador?', a: 'Para el link de un solo producto, no. Para el link con varios productos en el carrito hay que instalar un fragmento en la tienda; si quieres, lo dejamos funcionando por ti.' },
      { q: '¿Qué pasa si el cliente pide hablar con una persona?', a: 'El agente pasa la conversación a un vendedor según las reglas que definas, y el vendedor la toma desde la bandeja.' },
    ],
    related: ['agentes-ia-whatsapp', 'guias/agente-ia-whatsapp-ventas', 'campanas-whatsapp', 'crm-whatsapp'],
  },
  {
    slug: 'industrias/agencias',
    kind: 'industria',
    title: 'CRM de marca blanca con WhatsApp e IA para agencias',
    description: 'Para agencias de marketing: gestiona a tus clientes en sub-cuentas de Maya CRM con tu marca, tu logo y tu dominio, con WhatsApp, IA y campañas.',
    h1: 'Para agencias: un CRM con WhatsApp e IA con tu propia marca',
    answer: 'Maya CRM tiene un plan para agencias de marketing y ventas: la agencia administra a sus clientes como sub-cuentas desde un solo panel y puede mostrarlo con su propia marca (nombre, logo, color y dominio). Cada cliente tiene su WhatsApp, sus agentes de IA, sus campañas y su base de contactos, separados del resto. El plan se activa a medida según cuántas sub-cuentas necesites.',
    updated: PUBLISHED,
    published: PUBLISHED,
    sections: [
      {
        h2: 'Para qué agencias sirve',
        items: [
          'Agencias que ya hacen anuncios de clic a WhatsApp para sus clientes y quieren medir qué pasa después del clic.',
          'Agencias que venden la atención por WhatsApp con IA como un servicio mensual.',
          'Consultores que implementan CRM a pymes y quieren una herramienta en español con su marca.',
        ],
      },
      {
        h2: 'Cómo funciona',
        steps: [
          'Activamos el plan agencia con la cantidad de sub-cuentas que necesitas.',
          'Configuras tu marca blanca: nombre, logo, color y, si quieres, tu propio dominio para el panel.',
          'Creas una sub-cuenta por cliente y conectas su WhatsApp, Instagram y formularios.',
          'Configuras sus agentes de IA, campañas y automatizaciones, y le das acceso a su equipo.',
          'Entras a cualquier sub-cuenta desde tu panel de agencia para darle soporte.',
        ],
      },
      {
        h2: 'Qué recibe cada cliente de la agencia',
        table: {
          head: ['Función', 'Detalle'],
          rows: [
            ['Bandeja de WhatsApp, Instagram y Messenger', 'Con varios vendedores en un mismo número'],
            ['Agentes de IA', 'Con sus documentos, agenda y tienda'],
            ['Campañas', 'WhatsApp, email y SMS, con lista de no contactar'],
            ['Origen de cada conversación', 'Qué anuncio o campaña trajo a cada contacto'],
            ['Datos separados', 'Cada sub-cuenta solo ve sus contactos y conversaciones'],
          ],
        },
      },
    ],
    faqs: [
      { q: '¿Cuánto cuesta el plan agencia?', a: 'Se arma a medida según el número de sub-cuentas. Escríbenos por WhatsApp y te enviamos la propuesta.' },
      { q: '¿Mis clientes ven la marca Maya CRM?', a: 'Con la marca blanca, el panel muestra tu nombre, tu logo y tu color, y puede abrirse en tu propio dominio.' },
      { q: '¿Cómo pongo mi dominio?', a: 'Creas un registro CNAME de tu dominio hacia la app y nosotros lo activamos con su certificado de seguridad.' },
      { q: '¿Los mensajes de WhatsApp de mis clientes los pago yo?', a: 'Cada cliente conecta su propia cuenta de WhatsApp Business y Meta cobra los mensajes a esa cuenta, sin recargo de Maya.' },
    ],
    related: ['crm-whatsapp', 'campanas-whatsapp', 'agentes-ia-whatsapp', 'industrias/tiendas-online', 'guias/mejores-crm-whatsapp-peru'],
  },
];
