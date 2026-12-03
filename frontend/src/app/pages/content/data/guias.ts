import { ContentPage } from '../content.model';
import { WA_PERU, fmtNum as num, fmtUsd as usd } from '../facts';
const META_PRICING = { label: 'Meta: precios de WhatsApp Business Platform', url: WA_PERU.source };
const META_LIMITS = {
  label: 'Meta: límites de mensajes',
  url: 'https://developers.facebook.com/documentation/business-messaging/whatsapp/messaging-limits',
};
const META_TEMPLATES = {
  label: 'Meta: categorización de plantillas',
  url: 'https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization',
};
const META_COEXISTENCE = {
  label: 'Meta: registrar usuarios de la app de WhatsApp Business (coexistencia)',
  url: 'https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users',
};

/** Costo de `n` mensajes a una tarifa por mensaje, en el formato de las páginas. */
const cost = (n: number, rate: number) => usd(Math.round(n * rate * 10000) / 10000);
/** Fila de la tabla de ejemplos: volumen y costo por categoría. */
const costRow = (n: number) => [`${num(n)} mensajes`, cost(n, WA_PERU.marketing), cost(n, WA_PERU.utility), cost(n, WA_PERU.authentication)];

/** HU83: guías. Tarifas de `docs/costos-mensajes.md` (fuente oficial de Meta). HU95: respuestas cortas y cuerpos largos. */
export const GUIDE_PAGES: ContentPage[] = [
  {
    slug: 'guias/costo-mensajes-whatsapp-peru',
    kind: 'guia',
    title: 'Cuánto cuesta enviar mensajes de WhatsApp en Perú (2026)',
    description: `Tarifas de Meta para WhatsApp Business API en Perú desde el ${WA_PERU.effective}: marketing, utilidad, autenticación y servicio, con ejemplos de cálculo.`,
    h1: 'Cuánto cuesta enviar mensajes de WhatsApp en Perú en 2026',
    answer: `En Perú, Meta cobra ${usd(WA_PERU.marketing)} por mensaje de marketing entregado y ${usd(WA_PERU.utility)} por mensaje de utilidad o de autenticación, según su tarifa vigente desde el ${WA_PERU.effective}. Los mensajes que escribe el cliente no se cobran y los primeros 1.000 mensajes de servicio al mes por número son gratis.`,
    updated: '2026-12-03',
    published: '2026-11-25',
    sections: [
      {
        h2: '¿Cuánto cuesta un mensaje de WhatsApp de marketing en Perú?',
        paragraphs: [
          `Un mensaje de marketing a un número peruano cuesta ${usd(WA_PERU.marketing)} por mensaje entregado con la API oficial (Cloud API). Es la categoría más cara: la usan las promociones, los lanzamientos, las invitaciones a eventos y los mensajes para reactivar clientes que dejaron de comprar.`,
          `Las otras categorías de plantilla cuestan menos: ${usd(WA_PERU.utility)} los mensajes de utilidad (confirmaciones, recordatorios, estado de un pedido) y ${usd(WA_PERU.authentication)} los de autenticación (códigos de verificación). Las respuestas libres que das mientras la conversación está abierta son mensajes de servicio y tienen un tramo gratuito cada mes.`,
        ],
        table: {
          head: ['Categoría', 'Para qué se usa', 'Precio por mensaje entregado'],
          rows: [
            ['Marketing', 'Promociones, lanzamientos, invitaciones, reactivación', usd(WA_PERU.marketing)],
            ['Utilidad', 'Confirmaciones, recordatorios, estado de un pedido', usd(WA_PERU.utility)],
            ['Autenticación', 'Códigos de verificación', usd(WA_PERU.authentication)],
            ['Servicio', 'Respuestas libres dentro de las 24 h desde el último mensaje del cliente', `${usd(WA_PERU.utility)} (los primeros 1.000 al mes por número, gratis)`],
          ],
          note: `Tarifa de lista de Meta en USD vigente desde el ${WA_PERU.effective}. Meta solo cambia sus tarifas el día 1 de cada trimestre. Los descuentos por volumen no están incluidos.`,
        },
      },
      {
        h2: '¿Qué mensajes de WhatsApp son gratis?',
        paragraphs: [
          'Son gratis los mensajes que te escribe el cliente, los primeros 1.000 mensajes de servicio de cada mes por número y todo lo que envías dentro de la ventana gratuita que abren los anuncios de clic a WhatsApp. Meta lo detalla en su página de precios:',
        ],
        items: [
          'Los mensajes que te envía el cliente.',
          'Los primeros 1.000 mensajes de servicio al mes por cada número.',
          'Las conversaciones que empiezan desde un anuncio de clic a WhatsApp: si respondes dentro de las 24 horas, se abre una ventana gratuita de hasta 7 días.',
        ],
      },
      {
        h2: 'Ejemplos de cálculo',
        items: [
          `Campaña de marketing a 1.000 contactos con número peruano: 1.000 × ${usd(WA_PERU.marketing)} = ${usd(1000 * WA_PERU.marketing)}.`,
          `500 recordatorios de cita (utilidad): 500 × ${usd(WA_PERU.utility)} = ${usd(500 * WA_PERU.utility)}.`,
          'Responder 800 consultas de clientes en el mes dentro de las 24 h: gratis, porque están dentro de los primeros 1.000 mensajes de servicio.',
        ],
        paragraphs: [
          'El precio depende del país del destinatario (por su prefijo), no del tuyo: un mensaje a un número de México se cobra con la tarifa de México.',
          'Para hacer tu propio cálculo con las tarifas de cada país, usa la calculadora del costo de WhatsApp de Maya CRM (mayacrm.site/herramientas/calculadora-costo-whatsapp).',
        ],
      },
      {
        h2: '¿Cuánto cuesta enviar 100, 1.000 o 10.000 mensajes de WhatsApp en Perú?',
        paragraphs: [
          `Enviar 1.000 mensajes de marketing a números peruanos cuesta ${cost(1000, WA_PERU.marketing)}; los mismos 1.000 mensajes como utilidad cuestan ${cost(1000, WA_PERU.utility)}. El costo crece en línea recta con el volumen, porque Meta cobra cada mensaje entregado por separado.`,
          'La tabla multiplica la tarifa de lista por el número de mensajes entregados. No incluye los descuentos por volumen que Meta aplica a utilidad y autenticación cuando una empresa envía muchos mensajes en el mes, así que en volúmenes altos el costo real de esas dos categorías puede ser menor.',
        ],
        table: {
          head: ['Volumen al mes', 'Marketing', 'Utilidad', 'Autenticación'],
          rows: [costRow(100), costRow(1000), costRow(10000)],
          note: `Cálculo con la tarifa de lista de Meta para Perú vigente desde el ${WA_PERU.effective}, sin descuentos por volumen.`,
        },
      },
      {
        h2: '¿Cuánto gasta al mes un negocio que vende por WhatsApp?',
        paragraphs: [
          'Depende de cuántos mensajes inicia la empresa con plantillas: lo que se conversa con clientes que escribieron primero suele quedar dentro del tramo gratuito de servicio. Estos tres perfiles muestran cómo se arma la cuenta mensual con las tarifas de Perú.',
        ],
        items: [
          `Tienda pequeña que solo responde: recibe consultas, contesta dentro de las 24 horas y envía unas 600 respuestas al mes. Costo en Meta: ${usd(0)}, porque no pasa de los 1.000 mensajes de servicio gratis.`,
          `Clínica con recordatorios: además de responder, envía 400 recordatorios de cita (utilidad). Costo: 400 × ${usd(WA_PERU.utility)} = ${cost(400, WA_PERU.utility)} al mes.`,
          `Inmobiliaria con campañas: envía 2.000 mensajes de marketing para presentar un proyecto y 300 de utilidad para confirmar visitas. Costo: ${cost(2000, WA_PERU.marketing)} + ${cost(300, WA_PERU.utility)} = ${cost(1, 2000 * WA_PERU.marketing + 300 * WA_PERU.utility)} al mes.`,
        ],
      },
      {
        h2: '¿Responder a un cliente por WhatsApp tiene costo?',
        paragraphs: [
          'Responder dentro de las 24 horas desde el último mensaje del cliente no cuesta nada mientras el número no pase de 1.000 mensajes de servicio en el mes. Cada mensaje del cliente abre o reinicia esa ventana de 24 horas, y dentro de ella puedes escribir texto libre, enviar fotos o audios sin plantilla.',
          'El tramo gratuito es por número de teléfono del negocio, se reinicia cada mes y lo que no usas no se acumula para el siguiente. Desde el mensaje de servicio 1.001 del mes, Meta cobra la tarifa de servicio. Según Meta, si la cuenta no tiene un método de pago, los mensajes de servicio se entregan mientras dure el tramo gratuito y después dejan de entregarse.',
          'Si la ventana de 24 horas ya se cerró, para volver a escribir al cliente necesitas una plantilla aprobada, y esa plantilla se cobra según su categoría.',
        ],
      },
      {
        h2: '¿Los anuncios de clic a WhatsApp ahorran mensajes?',
        paragraphs: [
          'Sí: cuando un cliente escribe desde un anuncio de clic a WhatsApp en la app de Android o iOS y respondes dentro de las 24 horas, Meta no cobra los mensajes de marketing, utilidad, autenticación ni servicio durante hasta 7 días. Meta llama a este plazo intervalo gratuito desde punto de entrada.',
          'Para aprovecharlo, responde rápido a quienes llegan de los anuncios: si contestas después de las 24 horas, la ventana gratuita no se abre. Dentro de esos días puedes enviar el catálogo, una cotización o una promoción sin pagar por mensaje; lo que sí pagas es el anuncio en Facebook o Instagram.',
        ],
      },
      {
        h2: 'Errores comunes al calcular el costo de WhatsApp',
        paragraphs: [
          'La mayoría de los presupuestos fallan por confundir categorías o por contar mensajes que no se cobran. Revisa estos puntos antes de cerrar tu estimación:',
        ],
        items: [
          'Usar la tarifa de Perú para todos los contactos: cada mensaje se cobra con la tarifa del país del destinatario.',
          'Contar los mensajes que escribe el cliente: esos no se cobran.',
          'Clasificar una promoción como utilidad: Meta revisa la categoría de cada plantilla y puede cambiarla a marketing si su contenido es promocional.',
          'Contar los mensajes que no llegan: Meta cobra por mensaje entregado.',
          'Olvidar el límite de envío: un portafolio nuevo puede escribir con plantillas a 250 personas distintas en 24 horas, y ese límite sube por niveles.',
          'Dejar la cuenta sin método de pago: las plantillas no se envían y las respuestas se cortan cuando se acaba el tramo gratuito de servicio.',
        ],
      },
      {
        h2: 'Cómo pagarlo y controlarlo',
        paragraphs: [
          'Con la API oficial, Meta cobra a la cuenta de WhatsApp Business de tu empresa. En Maya CRM los mensajes se pagan a Meta directamente y Maya no les suma recargo; el panel estima lo que cuesta cada envío según estas tarifas.',
          'Para controlar el gasto, separa las plantillas por categoría, envía las campañas de marketing solo a contactos que aceptaron recibir mensajes y excluye a quienes pidieron no ser contactados. En Maya CRM, las campañas se saltan a los contactos de la lista de no contactar y el administrador ve en el panel el costo estimado de los mensajes del periodo.',
        ],
      },
    ],
    faqs: [
      { q: '¿Cuánto cuesta un mensaje de marketing de WhatsApp en Perú?', a: `${usd(WA_PERU.marketing)} por mensaje entregado, según la tarifa de lista de Meta vigente desde el ${WA_PERU.effective}.` },
      { q: '¿Responder a un cliente tiene costo?', a: 'Las respuestas libres dentro de las 24 horas son mensajes de servicio: los primeros 1.000 al mes por número son gratis y después se cobran como utilidad.' },
      { q: '¿Se cobra si el mensaje no llega?', a: 'No. Meta cobra por mensaje entregado.' },
      { q: '¿Maya CRM cobra algo por mensaje?', a: 'No. Los mensajes de la API oficial los cobra Meta directamente; Maya CRM no les suma recargo.' },
    ],
    related: ['campanas-whatsapp', 'guias/whatsapp-business-a-api-oficial', 'crm-whatsapp', 'comparar/wati'],
    sources: [META_PRICING, META_LIMITS, META_TEMPLATES],
  },
  {
    slug: 'guias/whatsapp-business-a-api-oficial',
    kind: 'guia',
    title: 'De WhatsApp Business a la API oficial: guía paso a paso',
    description: 'Qué cambia al pasar de la app de WhatsApp Business a la API oficial (Cloud API), qué necesitas y cómo hacerlo sin perder clientes.',
    h1: 'Cómo pasar de WhatsApp Business a la API oficial de WhatsApp',
    answer: 'Para pasar de WhatsApp Business a la API oficial, conecta tu número a la Cloud API de Meta desde un CRM, con un portafolio de negocio, un nombre visible aprobado y un método de pago. Puedes conservar el mismo número, incluso seguir usando la app del celular (coexistencia), y pagas a Meta por mensaje entregado.',
    updated: '2026-12-03',
    published: '2026-11-25',
    sections: [
      {
        h2: 'App de WhatsApp Business vs API oficial',
        paragraphs: [
          'La app sirve para que una persona atienda desde su teléfono; la API oficial sirve para que todo un equipo atienda el mismo número desde un sistema, con plantillas, campañas y automatizaciones. La diferencia práctica está en estas filas:',
        ],
        table: {
          head: ['', 'App de WhatsApp Business', 'API oficial (Cloud API)'],
          rows: [
            ['Quién atiende', 'Un teléfono y dispositivos vinculados', 'Todo el equipo desde un CRM'],
            ['Plantillas para escribir primero', 'No', 'Sí, aprobadas por Meta'],
            ['Campañas masivas', 'Listas de difusión limitadas', 'Sí, con plantillas'],
            ['Agente de IA e integraciones', 'Respuestas rápidas básicas', 'Sí'],
            ['Costo por mensaje', 'Sin costo', 'Tarifa de Meta por mensaje entregado'],
          ],
        },
      },
      {
        h2: '¿Cuándo conviene pasar a la API oficial?',
        paragraphs: [
          'Conviene pasar cuando más de una persona necesita atender el mismo número, cuando quieres escribir primero a tus clientes con plantillas o cuando las consultas llegan más rápido de lo que alcanzas a responder. Mientras un solo vendedor atienda pocas conversaciones al día, la app suele bastar.',
        ],
        items: [
          'Varios vendedores comparten un celular o se pasan el teléfono para responder.',
          'Los clientes esperan horas porque nadie ve el mensaje a tiempo.',
          'No sabes qué vendedor habló con qué cliente ni en qué quedó cada conversación.',
          'Quieres enviar recordatorios, confirmaciones o promociones a cientos de contactos.',
          'Quieres que un agente de IA responda las preguntas frecuentes fuera de horario.',
        ],
      },
      {
        h2: 'Qué necesitas',
        items: [
          'Un portafolio de negocio en Meta (Business Manager), idealmente verificado.',
          'Un número de teléfono que vaya a usar la API.',
          'Un nombre visible que cumpla las políticas de Meta.',
          'Un método de pago en la cuenta de WhatsApp Business para los mensajes.',
        ],
      },
      {
        h2: 'Pasos',
        steps: [
          'Crea o elige tu portafolio de negocio en Meta y, si puedes, verifica la empresa.',
          'Conecta el número a la Cloud API desde tu CRM (en Maya CRM, desde la configuración de WhatsApp).',
          'Define el nombre visible y espera su aprobación.',
          'Crea tus primeras plantillas (bienvenida, seguimiento, recordatorio) y envíalas a aprobación.',
          'Agrega el método de pago en Meta y prueba enviando mensajes a tu equipo.',
          'Avisa a tus clientes: siguen escribiendo al mismo número y ahora los atiende todo el equipo.',
        ],
      },
      {
        h2: '¿Pierdo mi número si paso a la API?',
        paragraphs: [
          'No: puedes conectar a la API el mismo número que hoy usas en la app de WhatsApp Business, y tus clientes siguen escribiendo al mismo contacto. Hay dos caminos y conviene elegir antes de empezar.',
          'Con la coexistencia, el número sigue funcionando en la app del celular y además queda conectado a la Cloud API. Meta la ofrece desde el registro insertado para la versión 2.24.17 o posterior de la app, y permite sincronizar los contactos y los chats individuales de los últimos seis meses. Tiene límites: los chats en grupo no pasan a la API, los mensajes temporales se desactivan y el número queda con un rendimiento fijo de 20 mensajes por segundo.',
          'Sin coexistencia, el número se registra directamente en la Cloud API y el equipo lo atiende desde el sistema. En Maya CRM puedes elegir cualquiera de los dos: "Conectar con WhatsApp" para un número que irá solo a la API y "Conectar número de la app WhatsApp Business" para mantenerlo también en el celular.',
        ],
      },
      {
        h2: '¿Cuánto tarda la migración?',
        paragraphs: [
          'La conexión técnica se hace desde el CRM con el registro insertado de Meta (Embedded Signup), una ventana de Meta que guía el proceso con tu cuenta de Facebook. Lo que puede tardar más depende de Meta y no del CRM: la aprobación del nombre visible, la de las plantillas y la verificación del negocio, que Meta revisa por su cuenta.',
          'Mientras esperas esas aprobaciones ya puedes responder a los clientes que te escriban, porque las respuestas dentro de las 24 horas no necesitan plantilla. Lo que no puedes hacer hasta tener plantillas aprobadas es escribir primero ni enviar campañas.',
        ],
      },
      {
        h2: '¿Qué cambia en el día a día después de migrar?',
        paragraphs: [
          'El cambio principal es que las conversaciones dejan de depender de un teléfono: el equipo atiende desde el CRM, cada chat queda asignado a un vendedor y el historial se guarda junto a la ficha del cliente.',
        ],
        items: [
          'Respuestas libres solo dentro de las 24 horas desde el último mensaje del cliente; después, hace falta una plantilla.',
          'Escribir primero a un contacto siempre requiere una plantilla aprobada por Meta.',
          `Meta cobra por mensaje entregado: en Perú, ${usd(WA_PERU.marketing)} por marketing y ${usd(WA_PERU.utility)} por utilidad, con 1.000 mensajes de servicio gratis al mes por número.`,
          'El límite de envío con plantillas empieza en 250 personas distintas cada 24 horas por portafolio y sube por niveles.',
          'Meta mide la calidad de lo que envías: si muchos clientes bloquean o reportan tus mensajes, puede limitar tus envíos.',
        ],
      },
      {
        h2: '¿Cómo funcionan las plantillas en la API oficial?',
        paragraphs: [
          'Una plantilla es un mensaje que Meta revisa y aprueba antes de que puedas usarlo para escribir primero o para retomar una conversación después de 24 horas. Cada plantilla tiene una categoría (marketing, utilidad o autenticación) que define su precio.',
          'En Maya CRM las plantillas se crean desde el propio sistema, con su categoría e idioma, y se envían a Meta para aprobación; el estado (pendiente, aprobada o rechazada) se ve en la lista. Empieza con pocas plantillas útiles: una bienvenida, un seguimiento para quien no respondió, un recordatorio de cita y una promoción. Escribe cada una con lenguaje claro y variables para el nombre del cliente o la fecha, y evita contenido promocional en plantillas de utilidad, porque Meta puede reclasificarlas como marketing.',
        ],
      },
      {
        h2: '¿Necesito verificar mi empresa en Meta?',
        paragraphs: [
          'No es obligatorio para empezar, pero la verificación del negocio es el camino directo para subir el límite de envío. Un portafolio nuevo puede escribir con plantillas a 250 personas distintas en 24 horas; verificar el negocio es uno de los recorridos que Meta acepta para subirlo a 2.000. Desde ahí el límite sube de forma automática a 10.000, 100.000 e ilimitado según la calidad de tus envíos.',
        ],
      },
      {
        h2: 'Errores comunes al migrar',
        items: [
          'Migrar sin acordar con el equipo dónde se responde: si unos contestan desde el celular y otros desde el CRM sin coordinarse, un cliente puede recibir dos respuestas o ninguna.',
          'Crear plantillas promocionales como utilidad para pagar menos: Meta puede reclasificarlas y cobrarlas como marketing.',
          'Enviar la primera campaña a toda la base sin consentimiento: los bloqueos y reportes bajan la calidad del número.',
          'No agregar un método de pago: sin él, las plantillas no se envían y las respuestas se cortan al acabarse los 1.000 mensajes de servicio gratis.',
          'Esperar que los chats en grupo pasen a la API: Meta no los sincroniza.',
        ],
      },
      {
        h2: 'Si no quieres hacerlo solo',
        paragraphs: [
          'La Implementación Pro de Maya CRM, de pago único, incluye conectar la API oficial, verificar tu negocio en Meta y entrenar al agente de IA.',
        ],
      },
    ],
    faqs: [
      { q: '¿Pierdo mi número al pasar a la API?', a: 'No necesariamente: puedes conectar el mismo número a la API. Revisa en Meta las condiciones de tu número antes de migrar.' },
      { q: '¿Cuánto cuesta la API oficial?', a: `Meta cobra por mensaje entregado según el país y la categoría; en Perú, desde ${usd(WA_PERU.utility)} por mensaje de utilidad. Los mensajes que escribe el cliente son gratis.` },
      { q: '¿Necesito verificar mi empresa en Meta?', a: 'La verificación del negocio es recomendable y Meta la pide para ampliar límites de envío y ciertos permisos.' },
    ],
    related: ['guias/costo-mensajes-whatsapp-peru', 'crm-whatsapp', 'campanas-whatsapp', 'agentes-ia-whatsapp'],
    sources: [
      META_PRICING,
      { label: 'Meta: WhatsApp Cloud API', url: 'https://developers.facebook.com/docs/whatsapp/cloud-api' },
      META_COEXISTENCE,
      META_LIMITS,
      META_TEMPLATES,
    ],
  },
];
