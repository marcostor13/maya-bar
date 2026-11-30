import { ContentPage } from '../content.model';
import { COMPETITORS as C, COMPETITORS_REVIEWED, PLAN_FACTS, WA_PERU, fmtUsd as usd } from '../facts';

/**
 * HU91: guías del blog con intención de compra. Cada dato de terceros va con
 * su fuente oficial; lo que no se pudo verificar no se publica.
 */
const PUBLISHED = '2026-11-28';
const [inicia, crece, escala] = PLAN_FACTS;
const maya = (p: typeof inicia) => `US$ ${p.usd} (S/ ${p.pen}) al mes con ${p.users} usuarios`;

const META_TEMPLATES = {
  label: 'Meta: revisión de plantillas de WhatsApp',
  url: 'https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-review/',
};
const META_LIMITS = {
  label: 'Meta: límites de mensajes de WhatsApp Business Platform',
  url: 'https://developers.facebook.com/documentation/business-messaging/whatsapp/messaging-limits',
};
const META_PRICING = { label: 'Meta: precios de WhatsApp Business Platform', url: WA_PERU.source };
const HBR = {
  label: 'Harvard Business Review (2011): The Short Life of Online Sales Leads',
  url: 'https://hbr.org/2011/03/the-short-life-of-online-sales-leads',
};
const REVIEWED_LONG = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
  new Date(`${COMPETITORS_REVIEWED}T00:00:00Z`),
);
/** Precio por usuario de Kommo, leído del texto revisado en `COMPETITORS`. */
const KOMMO_USER_USD = Number(/US\$ (\d+)/.exec(C.kommo.price)?.[1] ?? 0);
const REVIEW_NOTE = `Datos de la competencia tomados de sus páginas oficiales el ${REVIEWED_LONG}. Los precios cambian; confírmalos en su web antes de decidir.`;

export const SALES_GUIDE_PAGES: ContentPage[] = [
  {
    slug: 'guias/alternativas-kommo',
    kind: 'guia',
    title: 'Alternativas a Kommo para vender por WhatsApp (2026)',
    description: 'Si Kommo te sale caro por usuario o no quieres pagar 6 meses por adelantado: Maya CRM, Leadsales, Wati y HubSpot comparados, con precios y fuentes.',
    h1: 'Alternativas a Kommo: qué CRM usar si vendes por WhatsApp',
    answer: `Las alternativas a Kommo más usadas en Latinoamérica son Maya CRM, Leadsales, Wati y HubSpot. Kommo cobra por usuario (${C.kommo.price}); con 5 vendedores son US$ ${5 * KOMMO_USER_USD} al mes. Maya CRM cobra por equipo: el plan ${crece.name} cuesta ${maya(crece)}, sin permanencia, e incluye la API oficial de WhatsApp y agentes de IA. Leadsales cobra por cuenta, Wati se centra en envíos por la API y HubSpot conviene si vendes sobre todo por email.`,
    updated: PUBLISHED,
    published: PUBLISHED,
    sections: [
      {
        h2: 'Por qué la gente busca una alternativa a Kommo',
        items: [
          'El precio sube con cada vendedor, porque Kommo cobra por usuario.',
          'Kommo pide un periodo mínimo de 6 meses en su página de precios.',
          'Algunos equipos necesitan en el mismo lugar formularios, eventos con registro o campañas de email, además del chat.',
        ],
      },
      {
        h2: 'Las alternativas, una por una',
        table: {
          head: ['CRM', 'Cómo cobra', 'WhatsApp', 'Conviene si…'],
          rows: [
            ['Maya CRM', `Por equipo: ${maya(inicia)}; ${maya(crece)}; ${maya(escala)}`, 'API oficial, en todos los planes', 'Quieres un precio fijo para el equipo, sin permanencia, con IA, formularios, eventos y campañas'],
            [C.leadsales.name, C.leadsales.price, C.leadsales.whatsapp, 'Buscas un CRM de WhatsApp por cuenta y no necesitas IA'],
            [C.wati.name, C.wati.price, C.wati.whatsapp, 'Lo principal son los envíos masivos por la API'],
            [C.hubspot.name, C.hubspot.price, C.hubspot.whatsapp, 'Tu venta es por email y web y usas sus integraciones'],
          ],
          note: REVIEW_NOTE,
        },
      },
      {
        h2: 'Cuánto pagarías con 5 vendedores',
        table: {
          head: ['', 'Al mes', 'Compromiso'],
          rows: [
            [`${C.kommo.name} (Base)`, `US$ ${5 * KOMMO_USER_USD}`, '6 meses mínimo'],
            [`Maya CRM ${crece.name}`, `US$ ${crece.usd}`, 'Mes a mes'],
          ],
          note: `${REVIEW_NOTE} En los dos casos, Meta cobra aparte los mensajes de WhatsApp que envías.`,
        },
      },
      {
        h2: 'Cómo cambiarte sin perder clientes',
        steps: [
          'Exporta tus contactos de Kommo a un archivo CSV.',
          'Crea tu cuenta, importa el CSV y arma las etapas de tu embudo.',
          'Conecta tu número a la API oficial desde Maya CRM. Si ese número ya está en la API con Kommo, primero desconéctalo de allí.',
          'Prueba la demo sin registrarte para ver la bandeja y los agentes de IA antes de mover el número.',
        ],
      },
    ],
    faqs: [
      { q: '¿Cuál es la alternativa más barata a Kommo?', a: `Para un equipo pequeño, Maya CRM: ${maya(inicia)}, por equipo y sin permanencia.` },
      { q: '¿Puedo usar el mismo número de WhatsApp?', a: 'Sí. Un número solo puede estar conectado a la API oficial desde una plataforma a la vez, así que primero lo desconectas de Kommo y luego lo conectas en Maya CRM.' },
      { q: '¿Pierdo mis contactos al cambiarme?', a: 'No, si los exportas de Kommo a CSV y los importas en el nuevo CRM. El historial de chats anterior se queda en Kommo.' },
    ],
    related: ['comparar/kommo', 'guias/mejores-crm-whatsapp-peru', 'crm-whatsapp', 'agentes-ia-whatsapp'],
    sources: [{ label: 'Kommo: precios', url: C.kommo.url }, { label: 'Leadsales: precios', url: C.leadsales.url }, { label: 'Wati: precios', url: C.wati.url }, { label: 'HubSpot: CRM Starter', url: C.hubspot.url }],
  },
  {
    slug: 'guias/mejores-crm-whatsapp-peru',
    kind: 'guia',
    title: 'Mejores CRM con WhatsApp para pymes en Perú (2026)',
    description: 'Comparamos Maya CRM, Kommo, HubSpot, Leadsales y Wati: precio, API oficial de WhatsApp, IA y para quién conviene cada uno. Con fuentes.',
    h1: 'Los mejores CRM con WhatsApp para pymes en Perú en 2026',
    answer: `Para una pyme de Perú que vende por WhatsApp, las opciones más usadas son Maya CRM, Kommo, HubSpot, Leadsales y Wati. Maya CRM cobra por equipo desde ${maya(inicia)} e incluye agentes de IA; Kommo cobra por usuario y pide 6 meses mínimos; HubSpot es el más completo pero su WhatsApp empieza en planes Professional; Leadsales parte de US$ 97 por cuenta; Wati se centra en la API oficial y cobra por contactos activos. La mejor depende de cuántos vendedores tienes y de si necesitas IA, campañas o solo una bandeja compartida.`,
    updated: PUBLISHED,
    published: PUBLISHED,
    sections: [
      {
        h2: 'Comparación rápida',
        table: {
          head: ['CRM', 'Precio de entrada', 'WhatsApp', 'Conviene si…'],
          rows: [
            ['Maya CRM', maya(inicia), 'API oficial, en todos los planes', 'Vendes por WhatsApp con un equipo pequeño y quieres IA, formularios, eventos y campañas en un solo lugar'],
            [C.kommo.name, C.kommo.price, C.kommo.whatsapp, 'Quieres un embudo visual muy probado y no te pesa pagar por usuario ni el periodo mínimo'],
            [C.hubspot.name, C.hubspot.price, C.hubspot.whatsapp, 'Tu venta es sobre todo por email y web y necesitas su ecosistema de integraciones'],
            [C.leadsales.name, C.leadsales.price, C.leadsales.whatsapp, 'Buscas un CRM mexicano para WhatsApp con varios agentes en una cuenta'],
            [C.wati.name, C.wati.price, C.wati.whatsapp, 'Lo principal son los envíos masivos y la atención por la API, más que el CRM'],
          ],
          note: REVIEW_NOTE,
        },
      },
      {
        h2: 'Qué mirar antes de elegir',
        steps: [
          'API oficial o conexión no oficial: la API oficial permite plantillas, campañas y varios agentes sin riesgo de bloqueo; las conexiones por QR o vía web dependen de una sesión del celular y Meta no las autoriza para empresas.',
          'Cómo cobra: por usuario (sube con cada vendedor) o por equipo (precio fijo hasta un número de usuarios).',
          'Permanencia: si puedes pagar mes a mes o te piden un periodo mínimo.',
          'IA incluida o aparte: si el agente que responde solo está en el plan o se cobra como complemento.',
          'Mensajes de Meta: si la plataforma les suma recargo o los pagas a Meta al precio de lista.',
          'Soporte en español y en tu horario.',
        ],
      },
      {
        h2: 'Cuánto pagarías con 5 vendedores',
        paragraphs: [
          `Con 5 vendedores, Maya CRM Crece cuesta ${maya(crece)}: el precio no cambia por vendedor hasta ese límite. En Kommo, con su precio de entrada por usuario, serían 5 × US$ 25 = US$ 125 al mes, con el periodo mínimo de 6 meses. En HubSpot Starter, 5 asientos a precio de lista son US$ 100 al mes, pero sin el canal de WhatsApp, que empieza en Professional.`,
          'Además, con la API oficial pagas a Meta por los mensajes que tú envías según su categoría; lo que te escriben los clientes no se cobra y los primeros 1.000 mensajes de servicio al mes por número son gratis.',
        ],
      },
      {
        h2: 'Nuestra recomendación honesta',
        items: [
          'Si eres un negocio de 1 a 12 vendedores que cierra ventas por WhatsApp en Perú, prueba la demo de Maya CRM y compárala con Kommo: son los más parecidos.',
          'Si ya usas HubSpot para email y web, conectarle WhatsApp puede tener más sentido que migrar.',
          'Si solo necesitas campañas masivas por la API, Wati es una opción directa.',
        ],
      },
    ],
    faqs: [
      { q: '¿Cuál es el CRM con WhatsApp más barato en Perú?', a: `Entre los revisados, Maya CRM tiene el precio de entrada más bajo por equipo (${maya(inicia)}). Kommo empieza en US$ 25, pero por cada usuario.` },
      { q: '¿Necesito la API oficial de WhatsApp?', a: 'Para campañas masivas, plantillas y varios agentes en un mismo número, sí. Maya CRM trabaja solo con la API oficial y te ayuda a crear la cuenta si aún no la tienes.' },
      { q: '¿Qué CRM tiene IA que responda por WhatsApp?', a: 'Maya CRM incluye agentes de IA en todos sus planes. Kommo incluye IA por créditos y Leadsales vende su agente aparte, según sus páginas de precios.' },
      { q: '¿Puedo probar Maya CRM antes de pagar?', a: 'Sí. Puedes abrir la demo con datos de ejemplo sin registrarte, o pedir una demo en vivo por WhatsApp.' },
    ],
    related: ['comparar/kommo', 'comparar/hubspot', 'comparar/leadsales', 'comparar/wati', 'crm-whatsapp'],
    sources: [
      { label: 'Kommo: precios', url: C.kommo.url },
      { label: 'HubSpot: Starter Customer Platform', url: C.hubspot.url },
      { label: 'Leadsales: precios', url: C.leadsales.url },
      { label: 'Wati: precios', url: C.wati.url },
      META_PRICING,
    ],
  },
  {
    slug: 'guias/plantillas-whatsapp-aprobadas',
    kind: 'guia',
    title: 'Plantillas de WhatsApp: cómo lograr que Meta las apruebe',
    description: 'Qué son las plantillas de WhatsApp, sus tres categorías, por qué Meta las rechaza y cómo escribirlas para que se aprueben a la primera.',
    h1: 'Plantillas de WhatsApp: categorías, rechazos y cómo hacer que Meta las apruebe',
    answer: 'Una plantilla de WhatsApp es un mensaje aprobado por Meta que una empresa usa para escribir primero a un cliente o para escribirle cuando ya pasaron 24 horas desde su último mensaje. Cada plantilla lleva una categoría —marketing, utilidad o autenticación— que debe coincidir con su contenido. Meta las rechaza sobre todo por variables mal puestas, por pedir datos sensibles, por duplicar otra plantilla o porque la categoría no coincide con el texto.',
    updated: PUBLISHED,
    published: PUBLISHED,
    sections: [
      {
        h2: 'Las tres categorías',
        table: {
          head: ['Categoría', 'Para qué sirve', 'Ejemplo'],
          rows: [
            ['Marketing', 'Promociones, lanzamientos, invitaciones, reactivar clientes', '"Hola {{1}}, este sábado tenemos 20 % en blanqueamiento. ¿Te reservo una hora?"'],
            ['Utilidad', 'Algo que el cliente ya pidió o compró: confirmaciones, recordatorios, estado del pedido', '"Hola {{1}}, te recordamos tu cita del {{2}} a las {{3}}."'],
            ['Autenticación', 'Códigos de un solo uso para verificar una cuenta', '"Tu código de verificación es {{1}}."'],
          ],
          note: `En Perú, marketing cuesta ${usd(WA_PERU.marketing)} por mensaje entregado y utilidad ${usd(WA_PERU.utility)}, según la tarifa de lista de Meta vigente desde el ${WA_PERU.effective}.`,
        },
      },
      {
        h2: 'Por qué Meta rechaza una plantilla',
        items: [
          'Demasiadas variables para lo corto del texto, o una variable al inicio o al final del mensaje.',
          'Variables mal escritas: llaves sin cerrar, números saltados ({{1}} y luego {{3}}) o símbolos dentro de la variable.',
          'Pedir datos sensibles: números de tarjeta, documentos de identidad completos o contraseñas.',
          'El mismo texto que otra plantilla que ya tienes.',
          'Categoría o idioma que no coincide con el contenido.',
        ],
      },
      {
        h2: 'Cómo escribirla para que se apruebe',
        steps: [
          'Elige la categoría por lo que hace el mensaje, no por lo que cuesta.',
          'Escribe una frase completa alrededor de cada variable y no empieces ni termines con una.',
          'Numera las variables en orden y da un ejemplo realista de cada una al enviarla a revisión.',
          'Di quién escribe y por qué: el cliente debe reconocer a tu negocio en la primera línea.',
          'Añade una salida clara en las de marketing, por ejemplo un botón para dejar de recibir mensajes.',
          'Si la rechazan, lee el motivo, corrige y envíala con otro nombre, o apela si crees que es un error.',
        ],
      },
      {
        h2: 'Plantillas en Maya CRM',
        paragraphs: [
          'En Maya CRM creas la plantilla, la envías a revisión de Meta y ves su estado sin salir del panel. Una vez aprobada la usas en una conversación, en una campaña masiva o en una automatización, con las variables llenadas desde la ficha del contacto.',
        ],
      },
    ],
    faqs: [
      { q: '¿Cuánto tarda Meta en aprobar una plantilla?', a: 'Meta indica que la revisión puede tardar hasta 24 horas. Si la rechaza, puedes apelar desde el administrador de WhatsApp.' },
      { q: '¿Necesito plantilla para responder a un cliente?', a: 'No, si te escribió en las últimas 24 horas: dentro de esa ventana respondes con texto libre. Fuera de ella, sí necesitas una plantilla aprobada.' },
      { q: '¿Puedo cambiar una plantilla aprobada?', a: 'Puedes editarla, pero vuelve a revisión. Para cambios grandes conviene crear una nueva.' },
      { q: '¿Qué pasa si los clientes bloquean mis mensajes?', a: 'Meta baja la calificación de calidad del número y puede limitar tus envíos. Escribe solo a quien aceptó recibir tus mensajes y ofrece siempre cómo darse de baja.' },
    ],
    related: ['campanas-whatsapp', 'guias/ventana-24-horas-whatsapp', 'guias/costo-mensajes-whatsapp-peru', 'guias/limites-envio-whatsapp-api'],
    sources: [META_TEMPLATES, META_PRICING],
  },
  {
    slug: 'guias/ventana-24-horas-whatsapp',
    kind: 'guia',
    title: 'La ventana de 24 horas de WhatsApp: qué es y cómo usarla',
    description: 'Cuándo puedes responder con texto libre por WhatsApp, cuándo necesitas una plantilla y cómo funciona la ventana gratuita de los anuncios.',
    h1: 'La ventana de 24 horas de WhatsApp Business explicada',
    answer: 'La ventana de 24 horas es el plazo que abre cada mensaje de un cliente en la API oficial de WhatsApp: durante las 24 horas siguientes la empresa puede responderle con mensajes libres, sin plantilla. Pasado ese plazo, solo puede escribirle con una plantilla aprobada por Meta. Si el cliente llegó desde un anuncio de clic a WhatsApp y la empresa responde dentro de las 24 horas, se abre además una ventana gratuita de hasta 7 días.',
    updated: PUBLISHED,
    published: PUBLISHED,
    sections: [
      {
        h2: 'Qué puedes enviar en cada momento',
        table: {
          head: ['Situación', 'Qué puedes enviar', 'Costo en Perú'],
          rows: [
            ['El cliente te escribió hace menos de 24 h', 'Texto libre, fotos, documentos, audios y plantillas', `Servicio: los primeros 1.000 al mes por número, gratis; después ${usd(WA_PERU.utility)}`],
            ['Pasaron más de 24 h', 'Solo plantillas aprobadas', `Marketing ${usd(WA_PERU.marketing)}; utilidad ${usd(WA_PERU.utility)}`],
            ['Llegó desde un anuncio de clic a WhatsApp y respondiste en menos de 24 h', 'Cualquier mensaje mientras dure la ventana gratuita; texto libre solo con las 24 h abiertas', 'Gratis, hasta 7 días'],
          ],
          note: `Tarifas de lista de Meta para números de Perú, vigentes desde el ${WA_PERU.effective}.`,
        },
      },
      {
        h2: 'Cómo aprovecharla para vender',
        steps: [
          'Responde rápido: cada minuto que pasa es tiempo de la ventana que pierdes y un cliente que se enfría.',
          'Haz las preguntas clave mientras la ventana está abierta: qué necesita, para cuándo y cuál es su presupuesto.',
          'Antes de que se cierre, deja un siguiente paso: una cita, un link de pago o una cotización.',
          'Si se cierra sin respuesta, retoma con una plantilla de utilidad (si hay algo pendiente) o de marketing.',
        ],
      },
      {
        h2: 'Cómo te ayuda Maya CRM',
        items: [
          'Cada conversación de WhatsApp muestra cuánto tiempo le queda a la ventana.',
          'Cuando la ventana está cerrada, el panel te pide elegir una plantilla en lugar de dejarte escribir un mensaje que Meta no entregaría.',
          'El agente de IA responde al instante, también de noche, para que la ventana no se pierda esperando a un vendedor.',
        ],
      },
    ],
    faqs: [
      { q: '¿La ventana se reinicia con cada mensaje del cliente?', a: 'Sí. Cada mensaje nuevo del cliente abre otras 24 horas desde ese momento.' },
      { q: '¿Se aplica a la app de WhatsApp Business?', a: 'No. La ventana y las plantillas son reglas de la API oficial (WhatsApp Business Platform). La app del celular no las tiene, pero tampoco permite plantillas ni campañas oficiales.' },
      { q: '¿Qué pasa si escribo texto libre con la ventana cerrada?', a: 'Meta no lo entrega. Por eso hace falta una plantilla aprobada.' },
      { q: '¿La ventana gratuita de hasta 7 días aplica a todos los clientes?', a: 'No. Solo a quienes te escriben desde un anuncio de clic a WhatsApp en la app del celular, y siempre que respondas dentro de las 24 horas.' },
    ],
    related: ['guias/plantillas-whatsapp-aprobadas', 'guias/costo-mensajes-whatsapp-peru', 'agentes-ia-whatsapp', 'crm-whatsapp'],
    sources: [META_PRICING],
  },
  {
    slug: 'guias/limites-envio-whatsapp-api',
    kind: 'guia',
    title: 'Límites de envío de WhatsApp API: cómo subir de nivel',
    description: 'Cuántos clientes nuevos puedes contactar al día con la API oficial de WhatsApp, cómo sube el límite y cómo cuidar la calidad para no bajar.',
    h1: 'Límites de envío de la API de WhatsApp: cuántos mensajes puedes mandar y cómo subir',
    answer: 'La API oficial de WhatsApp limita cuántos clientes distintos puede contactar una empresa con plantillas en 24 horas. El límite es del portafolio de negocio, no de cada número: un portafolio nuevo empieza en 250 y puede subir a 2.000, 10.000, 100.000 e ilimitado. Sube cuando usas buena parte de tu límite con buena calidad, y responder a quien te escribe no cuenta para el límite.',
    updated: PUBLISHED,
    published: PUBLISHED,
    sections: [
      {
        h2: 'Los niveles',
        table: {
          head: ['Nivel', 'Clientes distintos por día (con plantilla)'],
          rows: [
            ['Inicial', '250'],
            ['Siguiente', '2.000'],
            ['Siguiente', '10.000'],
            ['Siguiente', '100.000'],
            ['Máximo', 'Ilimitado'],
          ],
          note: 'Según la documentación de Meta revisada el 28 de noviembre de 2026. El límite lo comparten todos los números del portafolio. Meta ha anunciado cambios en esta escala; confirma tu nivel en el administrador de WhatsApp.',
        },
      },
      {
        h2: 'Cómo subir de nivel',
        steps: [
          'Verifica tu negocio en el portafolio de Meta.',
          'Envía con regularidad: el límite sube cuando usas una buena parte del actual durante varios días.',
          'Cuida la calificación de calidad que Meta muestra para tu número en el administrador de WhatsApp.',
          'No mandes de golpe a una base antigua: empieza por los contactos más recientes y crece por tandas.',
        ],
      },
      {
        h2: 'Cómo cuidar la calidad',
        items: [
          'Escribe solo a quien aceptó recibir tus mensajes (un formulario, una compra, una conversación previa).',
          'Personaliza: nombre, lo que consultó, su ciudad. Los mensajes genéricos se bloquean más.',
          'Ofrece siempre cómo darse de baja y respeta la lista de no contactar.',
          'Segmenta: no le mandes la promoción de un curso a quien compró hace una semana.',
        ],
      },
      {
        h2: 'Campañas por tandas en Maya CRM',
        paragraphs: [
          `Las campañas masivas de WhatsApp de Maya CRM (desde el plan Crece, ${maya(crece)}) se envían en segundo plano por lotes, saltan a los contactos que pidieron no recibir mensajes y muestran qué se envió, qué falló y a quién se saltó, destinatario por destinatario.`,
        ],
      },
    ],
    faqs: [
      { q: '¿El límite cuenta mensajes o personas?', a: 'Cuenta clientes distintos a los que escribes con plantilla en 24 horas. A una misma persona puedes enviarle varios mensajes.' },
      { q: '¿Responder a clientes que me escriben consume el límite?', a: 'No. El límite aplica a las conversaciones que inicia la empresa con plantillas.' },
      { q: '¿Qué pasa si baja mi calidad?', a: 'Meta puede impedir que subas de nivel o limitar tus envíos. Pausa las campañas, revisa a quién y qué estás enviando, y retoma con contactos más interesados.' },
      { q: '¿Puedo tener varios números para enviar más?', a: 'El límite es del portafolio, así que varios números del mismo portafolio comparten el mismo límite.' },
    ],
    related: ['campanas-whatsapp', 'guias/plantillas-whatsapp-aprobadas', 'guias/whatsapp-business-a-api-oficial', 'guias/costo-mensajes-whatsapp-peru'],
    sources: [META_LIMITS],
  },
  {
    slug: 'guias/responder-leads-rapido',
    kind: 'guia',
    title: 'Cómo responder a tus leads en minutos y vender más',
    description: 'Por qué la velocidad de respuesta decide la venta, cuánto tardan las empresas y cómo responder a cada lead de anuncios y formularios en minutos.',
    h1: 'Cómo responder a tus leads en minutos (y por qué eso decide la venta)',
    answer: 'Un lead se enfría muy rápido: un estudio publicado en Harvard Business Review en 2011, con 1,25 millones de leads de 2.241 empresas de Estados Unidos, encontró que las que respondían en la primera hora tenían casi 7 veces más probabilidad de calificar al lead que las que tardaban más, y que muchas empresas nunca respondían. Para responder en minutos hace falta que el lead llegue a un solo lugar, que alguien —una persona o un agente de IA— conteste al instante y que se reparta solo entre los vendedores.',
    updated: PUBLISHED,
    published: PUBLISHED,
    sections: [
      {
        h2: 'Por qué se pierden los leads',
        items: [
          'Llegan por canales distintos (anuncios, formularios, Instagram, llamadas) y nadie ve todos.',
          'Llegan de noche o en fin de semana, cuando no hay nadie.',
          'No está claro a qué vendedor le toca, así que cada uno espera que otro responda.',
          'El vendedor responde, pero no hay seguimiento si el cliente no contesta.',
        ],
      },
      {
        h2: 'El flujo para responder en minutos',
        steps: [
          'Junta todo en una bandeja: WhatsApp, Instagram, Messenger y los formularios de tu web.',
          'Que la primera respuesta sea inmediata: un agente de IA saluda, responde lo básico y pregunta lo que necesitas saber.',
          'Reparte el lead automáticamente entre los vendedores disponibles, por turnos.',
          'Avisa al vendedor en el celular con una notificación.',
          'Programa un seguimiento si el cliente no responde en un día.',
          'Mide el tiempo de primera respuesta cada semana.',
        ],
      },
      {
        h2: 'Cómo lo hace Maya CRM',
        table: {
          head: ['Paso', 'Función de Maya CRM'],
          rows: [
            ['Un solo lugar', 'Bandeja unificada de WhatsApp, Instagram y Messenger; formularios que crean el contacto'],
            ['Respuesta inmediata', `Agente de IA con tus documentos, en todos los planes (${PLAN_FACTS.map((p) => `${p.name}: ${p.aiAgents}`).join('; ')})`],
            ['Reparto', 'Asignación automática por turnos entre los vendedores'],
            ['Aviso', 'Notificaciones en el celular (Android)'],
            ['Seguimiento', 'Automatizaciones y secuencias de mensajes'],
          ],
        },
      },
    ],
    faqs: [
      { q: '¿Cuál es un buen tiempo de respuesta a un lead?', a: 'Lo antes posible: minutos, no horas. El estudio de HBR comparó la primera hora contra plazos más largos y la diferencia fue grande.' },
      { q: '¿El agente de IA reemplaza al vendedor?', a: 'No. Responde al instante y recoge los datos; el vendedor toma la conversación cuando quiere y cierra la venta.' },
      { q: '¿Funciona con leads de anuncios de Meta?', a: 'Sí. Las conversaciones de anuncios de clic a WhatsApp llegan a la bandeja con el anuncio y la campaña de origen registrados; las de Instagram y Messenger también llegan a la bandeja.' },
      { q: '¿Cómo mido mi tiempo de respuesta?', a: 'Empieza por lo simple: cada día, revisa cuántas conversaciones nuevas quedaron sin respuesta en la bandeja y cuánto tardó la primera respuesta de las que sí la tuvieron.' },
    ],
    related: ['bandeja-unificada', 'agentes-ia-whatsapp', 'formularios', 'guias/agente-ia-whatsapp-ventas'],
    sources: [HBR],
  },
  {
    slug: 'guias/agente-ia-whatsapp-ventas',
    kind: 'guia',
    title: 'Cómo crear un agente de IA que venda por WhatsApp',
    description: 'Paso a paso para crear un agente de IA para WhatsApp que responda con tu información, agende citas y pase al vendedor en el momento justo.',
    h1: 'Cómo crear un agente de IA que venda por WhatsApp, paso a paso',
    answer: 'Un agente de IA para vender por WhatsApp es un asistente que responde a tus clientes las 24 horas con la información real de tu negocio, hace las preguntas para calificar al cliente y lo deja listo para cerrar: agenda una cita, comparte el producto o pasa la conversación a un vendedor. Para que funcione bien necesita instrucciones claras, tus documentos, reglas de cuándo pasar a una persona y pruebas antes de publicarlo.',
    updated: PUBLISHED,
    published: PUBLISHED,
    sections: [
      {
        h2: 'Paso a paso',
        steps: [
          'Define su trabajo en una frase: por ejemplo, "responder consultas de tratamientos y agendar la evaluación".',
          'Escribe sus instrucciones: qué vende tu negocio, cómo habla (tú o usted), qué nunca debe prometer y qué datos debe pedir (nombre, necesidad, fecha).',
          'Súbele tus documentos: lista de precios, servicios, horarios, ubicación, políticas de pago y preguntas frecuentes.',
          'Define cuándo pasa a una persona: cuando el cliente lo pide, cuando hay una queja o cuando está listo para pagar.',
          'Conéctale la agenda si vendes citas: el agente consulta la disponibilidad y agenda en Google Calendar u Outlook.',
          'Si vendes productos, conéctale tu tienda: el agente consulta precio y stock, envía la foto y comparte el link de pago.',
          'Pruébalo con 20 preguntas reales de tus clientes antes de publicarlo y corrige las instrucciones.',
          'Publícalo en tu número de WhatsApp y revisa sus conversaciones la primera semana.',
        ],
      },
      {
        h2: 'Errores comunes',
        items: [
          'Instrucciones vagas ("sé amable y vende"): el agente no sabe qué datos pedir ni cuándo parar.',
          'Documentos desactualizados: el agente repetirá el precio viejo.',
          'No definir cuándo pasar a una persona: el cliente que quiere pagar se queda hablando con la IA.',
          'No revisar las primeras conversaciones: los errores se corrigen en las instrucciones, no esperando.',
        ],
      },
      {
        h2: 'Agentes de IA en Maya CRM',
        table: {
          head: ['', ...PLAN_FACTS.map((p) => p.name)],
          rows: [
            ['Agentes de IA', ...PLAN_FACTS.map((p) => p.aiAgents)],
            ['Créditos de IA al mes', ...PLAN_FACTS.map((p) => p.aiCredits)],
            ['Precio mensual', ...PLAN_FACTS.map((p) => `US$ ${p.usd} · S/ ${p.pen}`)],
          ],
          note: 'Eliges el modelo de cada agente: Claude, OpenAI, Gemini o DeepSeek. Las respuestas consumen créditos del plan; si se agotan, hay recargas.',
        },
      },
    ],
    faqs: [
      { q: '¿Necesito saber programar?', a: 'No. En Maya CRM el agente se configura con texto y documentos desde el panel.' },
      { q: '¿El agente puede equivocarse?', a: 'Sí, como todo modelo de lenguaje. Por eso se le dan documentos, un mensaje de respaldo cuando no sabe y reglas para pasar a una persona; conviene revisar sus respuestas al inicio.' },
      { q: '¿Puede agendar citas?', a: 'Sí. Conectado a Google Calendar u Outlook, consulta los horarios libres y agenda la cita en la conversación.' },
      { q: `¿Cuántos agentes puedo tener?`, a: `Depende del plan: ${inicia.name}, ${inicia.aiAgents}; ${crece.name}, ${crece.aiAgents}; ${escala.name}, ${escala.aiAgents}.` },
    ],
    related: ['agentes-ia-whatsapp', 'guias/responder-leads-rapido', 'industrias/clinicas', 'guias/ventana-24-horas-whatsapp'],
  },
];
