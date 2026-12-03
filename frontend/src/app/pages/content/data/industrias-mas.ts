import { ContentPage } from '../content.model';
import { PLAN_FACTS } from '../facts';

/**
 * HU94: más páginas por industria, solo con funciones que el producto tiene
 * (tienda WooCommerce en el agente de IA, plan agencia con marca blanca).
 * HU95: respuesta corta y cuerpo largo.
 */
const PUBLISHED = '2026-11-28';
const UPDATED = '2026-12-03';
const [inicia, crece, escala] = PLAN_FACTS;
const maya = (p: typeof inicia) => `US$ ${p.usd} (S/ ${p.pen}) al mes con ${p.users} usuarios`;

export const MORE_INDUSTRY_PAGES: ContentPage[] = [
  {
    slug: 'industrias/tiendas-online',
    kind: 'industria',
    title: 'CRM con IA para tiendas online que venden por WhatsApp',
    description: 'Un agente de IA que consulta precio y stock de tu tienda WooCommerce, envía la foto del producto y el link de pago por WhatsApp, las 24 horas.',
    h1: 'CRM para tiendas online: vende por WhatsApp con tu catálogo en vivo',
    answer: `Un CRM para tiendas online atiende por WhatsApp e Instagram con el precio y el stock reales de tu tienda. En Maya CRM, el agente de IA consulta tu WooCommerce, envía la foto del producto y el link de pago con el carrito armado, las 24 horas. Desde ${maya(inicia)}.`,
    updated: UPDATED,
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
        h2: '¿Cómo vender por WhatsApp las 24 horas sin contratar más vendedores?',
        paragraphs: [
          'Con un agente de IA conectado a la tienda que resuelve las consultas de precio, stock y disponibilidad, y que deja a los vendedores solo las conversaciones que necesitan a una persona.',
          'El agente busca en el catálogo de WooCommerce en cada pregunta, así que no responde con un precio viejo ni ofrece un producto agotado. Cuando el cliente pide algo que el agente no puede resolver, como un cambio, un reclamo o un pedido mayorista, deriva la conversación: pasa a la bandeja y el vendedor la toma con todo el historial.',
          'En las instrucciones del agente defines el tono, qué promociones puede mencionar y qué no debe prometer, como descuentos que no existen o plazos de entrega que no controlas. También le puedes subir en PDF tus políticas de envío, cambios y devoluciones para que las responda.',
        ],
      },
      {
        h2: '¿Qué pasa si mi tienda no está en WooCommerce?',
        paragraphs: [
          'Hoy Maya CRM no se conecta a Shopify ni a otras plataformas de tienda: la consulta en vivo de precio y stock es solo con WooCommerce.',
          'Con otra plataforma, el agente puede responder con un catálogo en PDF que tú le subes, pero sin precio ni stock en vivo y sin armar el link de pago, y hay que volver a subir el PDF cada vez que cambian los precios. Maya tampoco detecta hoy los carritos abandonados de la tienda: el seguimiento se hace a quienes consultaron por WhatsApp o Instagram.',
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
      {
        h2: 'Plantillas de WhatsApp para una tienda online',
        items: [
          'Seguimiento de una consulta sin compra (categoría marketing): "Hola [nombre], el [producto] que viste sigue disponible. ¿Te envío el link de pago?"',
          'Recompra (categoría marketing): "Hola [nombre], ¿ya se te está por acabar el [producto]? Te dejamos el link para pedirlo de nuevo."',
          'Aviso de pedido (categoría utilidad): "Hola [nombre], tu pedido [número] salió hoy. Escríbenos aquí si tienes alguna duda con la entrega."',
          'Meta aprueba cada plantilla y cobra por mensaje entregado según su categoría. Maya no envía los avisos de pedido por sí sola: los manda tu equipo desde la conversación.',
        ],
      },
      {
        h2: '¿Qué medir cuando vendes por WhatsApp?',
        items: [
          'Conversaciones por canal (WhatsApp e Instagram) y por origen, incluido el anuncio de clic a WhatsApp que trajo a cada cliente.',
          'Conversaciones que el agente derivó a un vendedor, para revisar esos casos y mejorar sus instrucciones.',
          'Respuesta a cada campaña de recompra o de nueva colección.',
          'Ventas ganadas por vendedor en el embudo, si registras los pedidos grandes como oportunidades.',
        ],
      },
      {
        h2: 'Errores comunes al vender por WhatsApp con IA',
        items: [
          'Responder con un catálogo en PDF desactualizado y vender productos sin stock.',
          'Dejar al agente sin instrucciones de derivación: el cliente que quiere hablar con una persona se va.',
          'Enviar la misma promoción a toda la base, sin separar por lo que cada cliente compró o consultó.',
          'Escribir a quien pidió no recibir mensajes. La lista de no contactar de Maya los excluye de las campañas.',
        ],
      },
      {
        h2: '¿Qué plan de Maya CRM conviene a una tienda online?',
        paragraphs: [
          `Inicia (${maya(inicia)}) trae ${inicia.aiAgents} agente de IA con ${inicia.aiCredits} créditos de IA al mes y basta para empezar a atender con la tienda conectada. Crece (${maya(crece)}) sube a ${crece.aiAgents} agentes y ${crece.aiCredits} créditos, y añade campañas masivas de WhatsApp y automatizaciones para la recompra. Escala (${maya(escala)}) tiene ${escala.aiCredits} créditos al mes y el asistente de recuperación de clientes, que analiza conversaciones antiguas y prepara campañas para volver a escribirles.`,
        ],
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
    answer: 'Un CRM de marca blanca permite a una agencia administrar a sus clientes como sub-cuentas desde un solo panel, con su propio nombre, logo, color y dominio. En Maya CRM cada cliente tiene su WhatsApp, sus agentes de IA, sus campañas y sus contactos separados. El plan agencia se arma a medida según las sub-cuentas.',
    updated: UPDATED,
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
        h2: '¿Cómo medir lo que pasa después del clic en un anuncio de WhatsApp?',
        paragraphs: [
          'Guardando en cada conversación el anuncio del que vino y siguiendo esa oportunidad por el embudo hasta la venta.',
          'Cuando alguien escribe desde un anuncio de clic a WhatsApp, Maya registra de qué anuncio llegó. La oportunidad avanza por las etapas de la sub-cuenta y, cuando se califica, se agenda o se gana, Maya puede reportar esa conversión a Meta con el identificador del clic, para que la campaña optimice hacia ventas y no solo hacia conversaciones.',
          'Con eso, el informe mensual al cliente deja de ser solo costo por mensaje: muestra cuántas conversaciones de cada anuncio terminaron en una oportunidad ganada.',
        ],
      },
      {
        h2: '¿Cómo ofrecer atención por WhatsApp con IA como servicio mensual?',
        paragraphs: [
          'Configurando en cada sub-cuenta un agente de IA con los documentos y las reglas de derivación del cliente, y encargándote de mantenerlo al día.',
          'En cada sub-cuenta subes los documentos del negocio (catálogo, precios, preguntas frecuentes), defines cuándo el agente pasa la conversación a una persona y, si el cliente vende con WooCommerce, conectas su tienda para que responda precio y stock en vivo. Si el negocio trabaja con citas, el agente puede agendarlas en el calendario de Google o de Outlook del cliente.',
          'Las automatizaciones de seguimiento, el reparto de oportunidades entre vendedores y las campañas se configuran igual en cada sub-cuenta, de modo que puedes repetir lo que funcionó con un cliente en el siguiente.',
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
      {
        h2: 'Qué ve la agencia en su panel',
        items: [
          'La lista de sub-cuentas con su plan y si están activas.',
          'Por cada cliente, sus usuarios, sus contactos y sus conversaciones de los últimos 30 días, para detectar a quien dejó de usar la herramienta.',
          'Cuántas sub-cuentas usa frente a las contratadas.',
          'El acceso a cualquier sub-cuenta para configurarla o darle soporte, sin pedirle la contraseña al cliente.',
        ],
      },
      {
        h2: 'Errores comunes al revender un CRM con WhatsApp',
        items: [
          'Atender a varios clientes con un mismo número de WhatsApp: cada cliente debe conectar su propia cuenta de WhatsApp Business.',
          'Entregar el agente de IA sin reglas de derivación ni documentos actualizados.',
          'Medir solo mensajes y clics, sin registrar qué conversaciones terminaron en venta.',
          'Prometerle al cliente funciones que no existen hoy, como la conexión con Shopify: la tienda en vivo es solo con WooCommerce.',
        ],
      },
      {
        h2: '¿Cuánto cuesta y cómo se paga el plan agencia?',
        paragraphs: [
          'El plan agencia no tiene precio publicado: se arma a medida según el número de sub-cuentas. Las sub-cuentas que creas desde tu panel las paga la agencia y no pasan por la prueba gratuita.',
          `Los mensajes de WhatsApp los cobra Meta a la cuenta de WhatsApp Business de cada cliente, sin recargo de Maya. Si un cliente prefiere contratar por su cuenta, los planes publicados van de Inicia (${maya(inicia)}) a Escala (${maya(escala)}).`,
        ],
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
