import { ContentPage } from '../content.model';
import CATALOG from '../../../shared/catalog.generated.json';
import { COMPETITORS as C, COMPETITORS_REVIEWED, EXTRA_USER_USD, PLAN_FACTS, WA_PERU, fmtNum, fmtUsd as usd } from '../facts';

/**
 * HU91: guías del blog con intención de compra. Cada dato de terceros va con
 * su fuente oficial; lo que no se pudo verificar no se publica.
 * HU95: respuesta directa de 25–60 palabras y cuerpo de más de 1.000 palabras.
 */
const PUBLISHED = '2026-11-28';
const UPDATED = '2026-12-03';
const [recepcion, clinica] = PLAN_FACTS;
const maya = (p: typeof recepcion) => `US$ ${p.usd} (S/ ${p.pen}) al mes con ${p.users} usuarios`;

/** Planes con precio publicado, en el orden del catálogo. */
const PRICED = CATALOG.plans.filter((p) => !p.custom && p.prices);
/** Primer plan que incluye una función del catálogo (p. ej. `lead-routing`). */
const planWith = (feature: string) => PRICED.find((p) => (p.features as string[]).includes(feature))?.name ?? '';
/** Plan más barato que admite `n` usuarios. */
const planFor = (n: number) => PRICED.find((p) => p.limits.users === null || p.limits.users >= n) ?? PRICED[PRICED.length - 1];
const ROUTING_PLAN = planWith('lead-routing');
const AUTOMATIONS_PLAN = planWith('automations');
const CAMPAIGNS_PLAN = planWith('whatsapp-campaigns');
const RECOVERY_PLAN = planWith('recovery');
/** Recarga de créditos de IA más pequeña del catálogo: "1.000 créditos de IA por US$ 15". */
const CREDITS_TOPUP = (() => {
  const a = CATALOG.addons.find((x) => x.id === 'credits_1000');
  return a ? `${a.name} por US$ ${a.price.USD}` : 'créditos';
})();

const META_TEMPLATES = {
  label: 'Meta: revisión de plantillas de WhatsApp',
  url: 'https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-review/',
};
const META_CATEGORIES = {
  label: 'Meta: categorización de plantillas',
  url: 'https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization',
};
const META_QUALITY = {
  label: 'Meta: calificación de calidad de la plantilla',
  url: 'https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-quality',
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

/** Fila "n vendedores": Kommo Base contra el plan de Maya CRM que alcanza. */
const teamRow = (n: number) => {
  const p = planFor(n);
  return [
    `${n} ${n === 1 ? 'vendedor' : 'vendedores'}`,
    `US$ ${fmtNum(n * KOMMO_USER_USD)} al mes; US$ ${fmtNum(n * KOMMO_USER_USD * 6)} por los 6 meses mínimos`,
    `${p.name}: US$ ${fmtNum(p.prices?.USD?.monthly ?? 0)} al mes, mes a mes`,
  ];
};

export const SALES_GUIDE_PAGES: ContentPage[] = [
  {
    slug: 'guias/alternativas-kommo',
    kind: 'guia',
    title: 'Alternativas a Kommo para vender por WhatsApp (2026)',
    description: 'Si Kommo te sale caro por usuario o no quieres pagar 6 meses por adelantado: Maya CRM, Leadsales, Wati y HubSpot comparados, con precios y fuentes.',
    h1: 'Alternativas a Kommo: qué CRM usar si vendes por WhatsApp',
    answer: `Las alternativas a Kommo más usadas en Latinoamérica para vender por WhatsApp son Maya CRM, Leadsales, Wati y HubSpot. Kommo cobra por usuario y pide 6 meses mínimos; Maya CRM cobra por equipo (${recepcion.name}: ${maya(recepcion)}), sin permanencia y con la API oficial y agentes de IA incluidos.`,
    updated: UPDATED,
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
            ['Maya CRM', `Por equipo: ${maya(recepcion)}; ${maya(clinica)}`, 'API oficial, en todos los planes', 'Quieres un precio fijo para el equipo, sin permanencia, con IA, formularios y eventos; campañas de WhatsApp en Clínica'],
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
            [`Maya CRM ${recepcion.name}, con agente de IA`, `US$ ${recepcion.usd}`, 'Mes a mes'],
          ],
          note: `${REVIEW_NOTE} En los dos casos, Meta cobra aparte los mensajes de WhatsApp que envías.`,
        },
      },
      {
        h2: '¿Cuánto cuesta Kommo para un equipo de ventas?',
        paragraphs: [
          `Kommo cuesta lo que marca su plan por cada usuario: según su página de precios, ${C.kommo.price.charAt(0).toLowerCase()}${C.kommo.price.slice(1)}. Eso significa que el costo mensual se multiplica por el número de vendedores y que te comprometes por medio año aunque el equipo cambie.`,
          `En Maya CRM el precio es por equipo: pagas el plan y todos los usuarios que incluye usan el mismo número de WhatsApp, la misma bandeja y los mismos agentes de IA. Si te pasas del límite de usuarios, puedes subir de plan o sumar usuarios adicionales a US$ ${EXTRA_USER_USD} al mes cada uno. La tabla compara el precio de entrada de Kommo con el plan de Maya CRM que alcanza para cada tamaño de equipo.`,
        ],
        table: {
          head: ['Equipo', `${C.kommo.name} (Base)`, 'Maya CRM'],
          rows: [1, 2, 3, 5, 8, 12].map(teamRow),
          note: `${REVIEW_NOTE} Precios de Maya CRM sin IGV. En ambos casos, los mensajes de WhatsApp los cobra Meta aparte.`,
        },
      },
      {
        h2: '¿Qué debe tener una alternativa a Kommo si vendes por WhatsApp?',
        paragraphs: [
          'Una buena alternativa a Kommo debe conectarse a la API oficial de WhatsApp, dejar que varios vendedores atiendan el mismo número sin pisarse y mostrar cada oportunidad en un embudo. Lo demás depende de cómo vendes, pero estos son los puntos que conviene revisar en cada demo:',
        ],
        items: [
          'API oficial de WhatsApp: sin ella no hay plantillas aprobadas por Meta, campañas oficiales ni un número que puedan usar varias personas desde el CRM.',
          'Bandeja compartida con asignación: cada conversación tiene un responsable y el resto del equipo ve quién la está atendiendo.',
          'Embudo con etapas propias: mover una oportunidad de "nuevo" a "cotizado" o "ganado" debe tomar un clic, no una hoja de cálculo aparte.',
          'IA que responda con tus documentos y sepa cuándo pasar la conversación a una persona, sin cobrarla como un producto aparte.',
          'Plantillas y campañas: crear la plantilla, enviarla a revisión de Meta y usarla en un envío masivo desde el mismo panel.',
          'Formularios y automatizaciones: que un lead de tu web entre solo al CRM y reciba un seguimiento aunque nadie lo recuerde.',
          'Cobro predecible: saber cuánto pagarás si contratas un vendedor más y si puedes cancelar cuando quieras.',
          'Tus datos son tuyos: poder exportar e importar contactos en CSV o Excel sin depender del proveedor.',
        ],
      },
      {
        h2: '¿Qué pierdes y qué conservas al dejar Kommo?',
        paragraphs: [
          'Al dejar Kommo conservas tus contactos y tu número de WhatsApp; el historial de chats se queda en Kommo. Revisa cada parte antes de mover el número para que el cambio no te tome por sorpresa.',
        ],
        table: {
          head: ['Qué', 'Qué pasa al cambiarte', 'Qué hacer'],
          rows: [
            ['Contactos', 'Se conservan si los exportas', 'Exporta un CSV desde Kommo e impórtalo en Maya CRM, que acepta CSV y Excel'],
            ['Número de WhatsApp', 'Se conserva', 'Desconéctalo de la API en Kommo y conéctalo en Maya CRM; un número solo puede estar en una plataforma a la vez'],
            ['Plantillas aprobadas', 'Viven en tu cuenta de WhatsApp Business en Meta, no en el CRM', 'Si conectas la misma cuenta, sincronízalas desde Maya CRM; si no, vuelve a crearlas y envíalas a revisión'],
            ['Historial de chats', 'Se queda en Kommo', 'Antes de cancelar, guarda las conversaciones que necesites consultar'],
            ['Embudo y etapas', 'No se migran solos', 'Vuelve a crear las etapas; es buen momento para simplificarlas'],
            ['Automatizaciones', 'No se migran solas', `Rehazlas en Maya CRM (automatizaciones desde el plan ${AUTOMATIONS_PLAN})`],
          ],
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
      {
        h2: 'Checklist para el día del cambio',
        steps: [
          'Avisa al equipo de la fecha y elige un horario con pocas conversaciones para mover el número.',
          'Deja importados los contactos y creadas las etapas del embudo antes de tocar el número.',
          `Configura las reglas de reparto de leads entre vendedores (desde el plan ${ROUTING_PLAN}) para que nada quede sin dueño el primer día.`,
          'Crea el agente de IA, súbele tus documentos y pruébalo con el botón Probar antes de activarlo en el número.',
          'Desconecta el número de Kommo, conéctalo en Maya CRM y envía un mensaje de prueba desde otro celular.',
          'Revisa que tus plantillas aparezcan aprobadas antes de programar la primera campaña.',
          'Durante la primera semana, revisa cada día la bandeja para confirmar que todas las conversaciones tienen responsable.',
        ],
      },
      {
        h2: '¿Cuándo conviene quedarse en Kommo?',
        paragraphs: [
          'Conviene quedarse en Kommo si ya pagaste el periodo, tu equipo es pequeño y estable y tus automatizaciones funcionan: cambiar de CRM cuesta horas de configuración y de capacitación. También si dependes de una integración que solo existe allí. En cambio, si el equipo crece, si pagas por usuarios que casi no usan el CRM o si necesitas formularios, eventos, campañas de email e IA en el mismo lugar, vale la pena comparar con una demo antes de renovar.',
        ],
      },
    ],
    faqs: [
      { q: '¿Cuál es la alternativa más barata a Kommo?', a: `Por precio de entrada, Wati (Growth, desde US$ 59 al mes más cargos por mensaje). Maya CRM parte en ${maya(recepcion)}: cuesta más para un equipo pequeño, pero incluye el agente de IA, se paga mes a mes y no sube por vendedor hasta ${recepcion.users} usuarios.` },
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
    answer: `Los mejores CRM con WhatsApp para pymes en Perú son Maya CRM, Kommo, HubSpot, Leadsales y Wati. Maya CRM cobra por equipo desde ${maya(recepcion)} e incluye IA; Kommo cobra por usuario; HubSpot trae WhatsApp desde Professional; Leadsales cobra por cuenta y Wati se centra en la API.`,
    updated: UPDATED,
    published: PUBLISHED,
    sections: [
      {
        h2: 'Comparación rápida',
        table: {
          head: ['CRM', 'Precio de entrada', 'WhatsApp', 'Conviene si…'],
          rows: [
            ['Maya CRM', maya(recepcion), 'API oficial, en todos los planes', 'Vendes por WhatsApp con un equipo pequeño y quieres IA, formularios y eventos en un solo lugar; las campañas de WhatsApp son del plan Clínica'],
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
        h2: '¿Qué CRM con WhatsApp conviene según el tamaño de tu equipo?',
        paragraphs: [
          'El tamaño del equipo decide buena parte del costo, porque unos CRM cobran por usuario y otros por equipo o por cuenta. Con uno o dos vendedores lo más barato es pagar por usuario; con equipos más grandes, el precio por equipo se acerca o queda por debajo.',
        ],
        table: {
          head: ['Equipo', 'Plan de Maya CRM que alcanza', `${C.kommo.name} con su precio de entrada`, 'Qué priorizar'],
          rows: [
            [`Hasta ${recepcion.users} vendedores`, `${recepcion.name}: ${maya(recepcion)}`, `US$ ${5 * KOMMO_USER_USD} al mes con 5 usuarios`, 'Un agente de IA que responda de noche, la agenda conectada y el reparto automático'],
            [`Hasta ${clinica.users} vendedores`, `${clinica.name}: ${maya(clinica)}`, `US$ ${12 * KOMMO_USER_USD} al mes con 12 usuarios`, 'Campañas por WhatsApp, varios números y sedes, roles a medida y control de quién hace qué'],
          ],
          note: `${REVIEW_NOTE} Kommo pide además un periodo mínimo de 6 meses. Precios de Maya CRM sin IGV.`,
        },
      },
      {
        h2: '¿Qué es mejor para vender, la API oficial o la app de WhatsApp Business?',
        paragraphs: [
          'Para un equipo que vende, la API oficial: permite usar plantillas aprobadas, enviar campañas y conectar el número a un CRM de forma autorizada por Meta. La app de WhatsApp Business es gratis y sirve para empezar, pero no tiene plantillas ni campañas oficiales, y las herramientas que la conectan a un CRM por QR o vía web dependen de la sesión del celular.',
          'A cambio, con la API pagas a Meta por los mensajes que envías y respetas la ventana de 24 horas: fuera de ella solo puedes escribir con plantillas aprobadas.',
        ],
        table: {
          head: ['', 'App de WhatsApp Business', 'API oficial (WhatsApp Business Platform)'],
          rows: [
            ['Plantillas aprobadas por Meta', 'No', 'Sí'],
            ['Campañas masivas oficiales', 'No', 'Sí, con un límite diario de clientes que sube con el uso'],
            ['Conexión a un CRM', 'Las conexiones por QR o vía web no son oficiales', 'Sí, autorizada por Meta'],
            ['Ventana de 24 horas', 'No aplica', 'Sí: fuera de ella solo plantillas'],
            ['Costo por mensaje', 'Gratis', `Pagas los que envías según su categoría; en Perú, marketing ${usd(WA_PERU.marketing)} y utilidad ${usd(WA_PERU.utility)}`],
          ],
          note: `Tarifas de lista de Meta para números de Perú, vigentes desde el ${WA_PERU.effective}.`,
        },
      },
      {
        h2: '¿Cuánto cuesta enviar mensajes de WhatsApp desde un CRM en Perú?',
        paragraphs: [
          `Con la API oficial, Meta cobra por mensaje entregado según su categoría: en Perú, ${usd(WA_PERU.marketing)} el de marketing, ${usd(WA_PERU.utility)} el de utilidad y ${usd(WA_PERU.authentication)} el de autenticación, según la tarifa vigente desde el ${WA_PERU.effective}. Los mensajes que te escriben los clientes no se cobran y, para cada número, los primeros 1.000 mensajes de servicio del mes son gratis.`,
          `Un ejemplo: una campaña de marketing entregada a 1.000 clientes cuesta ${usd(1000 * WA_PERU.marketing)} en mensajes de Meta, aparte de lo que pagas por el CRM. Por eso conviene preguntar en cada demo si la plataforma suma un recargo a esos mensajes o si los pagas a Meta a precio de lista.`,
        ],
      },
      {
        h2: 'Cuánto pagarías con 5 vendedores',
        paragraphs: [
          `Con 5 vendedores, Maya CRM ${recepcion.name} cuesta ${maya(recepcion)}, con el agente de IA incluido: el precio no cambia por vendedor hasta ese límite. En Kommo, con su precio de entrada por usuario, serían 5 × US$ 25 = US$ 125 al mes, con el periodo mínimo de 6 meses. En HubSpot Starter, 5 asientos a precio de lista son US$ 100 al mes, pero sin el canal de WhatsApp, que empieza en Professional.`,
          'Además, con la API oficial pagas a Meta por los mensajes que tú envías según su categoría; lo que te escriben los clientes no se cobra y los primeros 1.000 mensajes de servicio al mes por número son gratis.',
        ],
      },
      {
        h2: 'Preguntas para hacer en cada demo',
        items: [
          '¿Se conecta a la API oficial de WhatsApp o por QR? ¿Me ayudan a crear la cuenta si no la tengo?',
          '¿Cuánto pagaré si sumo un vendedor más el próximo mes? ¿Hay permanencia mínima?',
          '¿La IA está incluida en el plan o se cobra aparte? ¿Qué pasa cuando se acaban los créditos?',
          '¿Cobran recargo por cada mensaje de Meta o los pago a precio de lista?',
          '¿Cómo se reparten los leads entre vendedores y qué pasa si uno no responde a tiempo?',
          '¿Puedo crear plantillas y enviarlas a revisión de Meta desde el panel?',
          '¿Puedo exportar mis contactos cuando quiera?',
          '¿Hay soporte en español y en horario de Perú?',
        ],
      },
      {
        h2: 'Errores comunes al elegir un CRM con WhatsApp',
        items: [
          'Elegir por el precio de un usuario y no calcular el costo con todo el equipo y el periodo mínimo.',
          'Conectar el número por QR para ahorrar y perder la sesión, o el número, justo cuando más mensajes llegan.',
          'Comprar un CRM muy completo pensado para email cuando casi todas tus ventas pasan por WhatsApp, o al revés.',
          'No probar con conversaciones reales: la demo con datos de ejemplo enseña el panel, pero solo tus clientes muestran si el flujo funciona.',
          'Olvidar el costo de los mensajes de Meta al comparar planes.',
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
      { q: '¿Cuál es el CRM con WhatsApp más barato en Perú?', a: `Entre los revisados, el precio de entrada más bajo es el de Kommo (US$ 25 por usuario, con 6 meses mínimos), seguido de Wati. Maya CRM parte en ${maya(recepcion)}: no es el más barato, pero incluye el agente de IA y se paga por equipo.` },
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
    answer: 'Para que Meta apruebe una plantilla de WhatsApp, elige la categoría que coincide con su contenido (marketing, utilidad o autenticación), numera las variables en orden, no empieces ni termines con una variable, no pidas datos sensibles y no repitas otra plantilla. La revisión tarda hasta 24 horas.',
    updated: UPDATED,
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
        h2: '¿Qué categoría elegir: marketing o utilidad?',
        paragraphs: [
          'Elige utilidad solo si el mensaje no promociona nada y responde a algo concreto que el cliente hizo o pidió: un pedido, una cita, su cuenta. Todo lo demás es marketing, incluidos los mensajes que mezclan una actualización con una oferta y los que tienen un contenido poco claro, como "¡Felicidades!" o solo una variable.',
          'Meta revisa la categoría que eliges. Desde el 9 de abril de 2025, si marcas utilidad y Meta decide que el contenido es de marketing, aprueba la plantilla como marketing. Además revisa de forma periódica las plantillas ya aprobadas y puede pasarlas de utilidad a marketing con un día de aviso. Si no estás de acuerdo, puedes pedir una revisión hasta 60 días después del cambio.',
        ],
        table: {
          head: ['Mensaje', 'Categoría que le corresponde', 'Por qué'],
          rows: [
            ['"Tu pedido {{1}} sale hoy y llega mañana."', 'Utilidad', 'Informa sobre una compra concreta y no promociona nada'],
            ['"Tu pedido {{1}} sale hoy. Usa el código {{2}} y llévate 10 % en tu próxima compra."', 'Marketing', 'Mezcla la actualización con una oferta'],
            ['"Tu suscripción vence el {{1}}. Renueva hoy y ahorra {{2}}."', 'Marketing', 'Busca una renovación con descuento, aunque el cliente sea antiguo'],
            ['"Gracias por confirmar. Ya no recibirás mensajes nuestros por WhatsApp."', 'Utilidad', 'Confirma una baja que pidió el cliente'],
            ['"¿Qué te pareció nuestro servicio?" sin mencionar un pedido', 'Marketing', 'Meta no aprueba como utilidad una encuesta genérica'],
            ['"{{1}} es tu código de verificación."', 'Autenticación', 'Código de un solo uso, con las plantillas de la biblioteca de Meta y un botón para copiar el código'],
          ],
          note: 'Ejemplos ilustrativos basados en las guías de categorías de Meta. Meta decide la categoría final según el texto exacto.',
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
        h2: '¿Por qué Meta rechazó mi plantilla si el texto parece correcto?',
        paragraphs: [
          'Casi siempre es por el formato de las variables, por pedir un dato sensible, por un tono amenazante o porque ya tienes otra plantilla con el mismo texto en el cuerpo y el pie. Meta revisa las plantillas con sistemas automáticos y revisión manual, y el motivo del rechazo te llega por correo y aparece en el administrador de WhatsApp.',
        ],
        table: {
          head: ['Así se rechaza', 'Motivo', 'Así se aprueba'],
          rows: [
            ['"{{1}}, tenemos una oferta para ti"', 'Empieza con una variable', '"Hola {{1}}, tenemos una oferta para ti en tu próxima visita."'],
            ['"Hola {{1}}, tu pedido {{3}} está listo"', 'Variables no secuenciales', '"Hola {{1}}, tu pedido {{2}} está listo para recoger."'],
            ['"Hola {{1}} {{2}}, {{3}} {{4}}"', 'Demasiadas variables para el largo del texto', 'Una frase completa alrededor de cada variable'],
            ['"Envíanos por aquí la foto de tu DNI y tu tarjeta"', 'Pide identificadores sensibles completos', 'Pide solo lo necesario, como los últimos 4 dígitos, o deriva a un canal seguro'],
            ['"Paga hoy o te reportamos a las centrales de riesgo"', 'Contenido amenazante', '"Hola {{1}}, tu cuota del {{2}} está pendiente. Si ya pagaste, ignora este mensaje."'],
            ['El mismo texto de una plantilla que ya tienes', 'Duplicado', 'Edita la existente o cambia el texto de verdad'],
          ],
        },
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
        h2: '¿Cuánto tarda Meta en aprobar una plantilla de WhatsApp?',
        paragraphs: [
          'Meta indica que la decisión puede tardar hasta 24 horas. Cuando decide, te avisa en el administrador de WhatsApp y por correo a los administradores del portafolio. Si la aprueba, la plantilla queda activa con la calidad pendiente y ya puedes enviarla; si la rechaza, puedes editarla y volver a enviarla, o apelar. La apelación debe incluir un ejemplo de las variables y también se resuelve en 24 horas.',
        ],
        table: {
          head: ['Estado', 'Qué significa', 'Puedes enviarla'],
          rows: [
            ['Pendiente', 'Meta la está revisando', 'No'],
            ['Aprobada', 'Pasó la revisión; empieza con la calidad pendiente', 'Sí'],
            ['Rechazada', 'No pasó la revisión o la categoría no coincide', 'No: corrígela o apela'],
            ['En apelación', 'Pediste otra revisión', 'No'],
            ['Pausada o desactivada', 'Meta la detuvo por mala calidad', 'No, hasta que vuelva a estar aprobada'],
          ],
        },
      },
      {
        h2: '¿Qué es la calidad de una plantilla y por qué baja?',
        paragraphs: [
          'La calidad es la calificación que Meta da a cada plantilla aprobada según cómo reaccionan los clientes: los comentarios negativos, como bloqueos y reportes, y la tasa de lectura. Puede ser alta, media, baja o pendiente, y toda plantilla nueva empieza como pendiente.',
          'Una plantilla de calidad media o baja todavía se puede enviar, pero si sigue recibiendo comentarios negativos o pocas lecturas, Meta puede pausarla o desactivarla. Mientras su estado no sea aprobado, no se puede usar.',
        ],
        items: [
          'Envíala solo a quien aceptó recibir tus mensajes.',
          'Personaliza con el nombre y lo que el cliente consultó o compró.',
          'No mandes la misma promoción varias veces a la misma persona en pocos días.',
          'Incluye una forma clara de dejar de recibir mensajes y respeta a quien la usa.',
          'Si la calidad baja, pausa la campaña y revisa a quién y qué estás enviando antes de seguir.',
        ],
      },
      {
        h2: 'Plantillas en Maya CRM',
        paragraphs: [
          'En Maya CRM creas la plantilla, la envías a revisión de Meta y ves su estado sin salir del panel. Una vez aprobada la usas en una conversación, en una campaña masiva o en una automatización, con las variables llenadas desde la ficha del contacto.',
          'Si Meta la rechaza, el panel muestra el motivo que devolvió Meta para que la corrijas. También puedes sincronizar las plantillas que ya tenías en tu cuenta de WhatsApp Business y, cuando la ventana de 24 horas de una conversación está cerrada, la bandeja te pide elegir una plantilla aprobada en lugar de un mensaje libre.',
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
    sources: [META_TEMPLATES, META_CATEGORIES, META_QUALITY, META_PRICING],
  },
  {
    slug: 'guias/ventana-24-horas-whatsapp',
    kind: 'guia',
    title: 'La ventana de 24 horas de WhatsApp: qué es y cómo usarla',
    description: 'Cuándo puedes responder con texto libre por WhatsApp, cuándo necesitas una plantilla y cómo funciona la ventana gratuita de los anuncios.',
    h1: 'La ventana de 24 horas de WhatsApp Business explicada',
    answer: 'La ventana de 24 horas es el plazo en que una empresa puede responder con mensajes libres en la API oficial de WhatsApp tras cada mensaje del cliente; después solo puede escribir con plantillas aprobadas. Si el cliente llegó desde un anuncio de clic a WhatsApp y respondes a tiempo, se abre una ventana gratuita de hasta 7 días.',
    // Se mantiene la fecha: content.spec.ts (HU91 C5/C6) fija dateModified de esta guía.
    updated: '2026-12-03',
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
        h2: '¿Cuándo empieza y cuándo se reinicia la ventana de 24 horas?',
        paragraphs: [
          'La ventana empieza cuando el cliente te escribe o te llama por WhatsApp, y se reinicia a 24 horas con cada nuevo mensaje o llamada suya. Tus mensajes no la extienden: solo los del cliente. Una plantilla que tú envías tampoco la abre; se abre cuando el cliente responde.',
        ],
        table: {
          head: ['Momento', 'Qué pasa', 'Estado de la ventana'],
          rows: [
            ['Lunes 10:00', 'El cliente escribe "Hola, ¿cuánto cuesta el curso?"', 'Abierta hasta el martes a las 10:00'],
            ['Lunes 10:05', 'Respondes con el precio y una pregunta', 'Sigue hasta el martes a las 10:00: tu mensaje no la alarga'],
            ['Martes 09:30', 'El cliente responde "¿Tienen horario de noche?"', 'Se reinicia: abierta hasta el miércoles a las 09:30'],
            ['Miércoles 11:00', 'Quieres hacer seguimiento y el cliente no ha vuelto a escribir', 'Cerrada: solo puedes enviar una plantilla aprobada'],
          ],
        },
      },
      {
        h2: '¿Qué pasa después de las 24 horas?',
        paragraphs: [
          'Después de 24 horas sin mensajes del cliente, la ventana se cierra y solo puedes escribirle con una plantilla aprobada por Meta; un texto libre no se entrega. En cuanto el cliente responda a la plantilla, se abre una ventana nueva y vuelves a escribir con libertad.',
          'La plantilla que elijas define el costo. Si retomas algo concreto que el cliente pidió, como una cita o el estado de su pedido, puede ser de utilidad; si el mensaje busca vender, Meta lo considera marketing. Meta decide la categoría según el contenido, así que no conviene disfrazar una oferta de recordatorio.',
        ],
        items: [
          'Para retomar una cita: "Hola {{1}}, te escribimos por tu cita del {{2}}. ¿La confirmamos?"',
          'Para retomar una venta: "Hola {{1}}, ¿pudiste revisar la propuesta del {{2}}? Si quieres, la vemos juntos hoy."',
          'Para reactivar a un cliente antiguo: una plantilla de marketing con una razón concreta para volver y una forma de darse de baja.',
        ],
      },
      {
        h2: '¿Cuánto cuesta responder dentro de la ventana?',
        paragraphs: [
          'Responder con mensajes libres dentro de la ventana cuenta como mensaje de servicio, y cada número tiene 1.000 mensajes de servicio gratis al mes; los mensajes que te escribe el cliente no se cobran. Además, desde el 1 de julio de 2025 las plantillas de utilidad enviadas con la ventana abierta tampoco se cobran.',
          `Lo que sí se cobra es lo que envías fuera de la ventana: en Perú, ${usd(WA_PERU.marketing)} por cada plantilla de marketing entregada y ${usd(WA_PERU.utility)} por cada una de utilidad. Por eso cada conversación que se cierra sin un siguiente paso termina costando más.`,
        ],
      },
      {
        h2: '¿La ventana gratuita de los anuncios reemplaza a la de 24 horas?',
        paragraphs: [
          'No: se suma a ella. La ventana gratuita se abre cuando un cliente te escribe desde un anuncio de clic a WhatsApp y tú le respondes dentro de sus 24 horas. Desde tu respuesta, y hasta por 7 días, Meta no cobra los mensajes que le envías a ese cliente, sean de marketing, utilidad, autenticación o servicio.',
          'Lo que no cambia es la regla del texto libre: solo puedes escribir sin plantilla mientras la ventana de 24 horas esté abierta. Si el cliente deja de responder, en los días siguientes puedes retomarlo con una plantilla sin pagarla, siempre que la ventana gratuita siga vigente. Por eso, con tráfico de anuncios, la primera respuesta rápida vale doble: mantiene la conversación y abre la semana sin costo.',
        ],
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
        h2: 'Guion para cerrar dentro de la ventana',
        paragraphs: [
          'Un guion corto ayuda a que la conversación avance antes de que pasen las 24 horas. Este ejemplo es de una academia, pero la estructura sirve para cualquier negocio:',
        ],
        steps: [
          'Primera respuesta: "¡Hola, Ana! El curso cuesta S/ 450 y empieza el lunes 12. ¿Lo buscas para ti o para alguien de tu equipo?"',
          'Calificar: "¿Prefieres el horario de mañana o el de noche? Así te confirmo si quedan cupos."',
          'Proponer: "En el horario de noche quedan 4 cupos. Te puedo separar uno hoy con el 50 %."',
          'Siguiente paso con fecha: "Te dejo el link de pago. ¿Te parece si mañana a las 10 te confirmo la matrícula?"',
          'Si no responde: antes de que venza la ventana, una sola pregunta corta, como "¿Te quedó alguna duda del horario?"',
        ],
      },
      {
        h2: 'Errores comunes con la ventana de 24 horas',
        items: [
          'Contestar al día siguiente un mensaje que llegó de noche: la ventana ya casi se cerró y el cliente ya preguntó en otro lado.',
          'Creer que tu propio mensaje reinicia el plazo: solo lo reinicia el cliente.',
          'Gastar la ventana en mensajes informativos largos y no dejar una pregunta que invite a responder.',
          'Usar una plantilla de marketing cuando el cliente tenía algo pendiente que se podía retomar con una de utilidad.',
          'Confundir la ventana de 24 horas con la ventana gratuita de los anuncios: la gratuita no te deja enviar texto libre después de las 24 horas.',
        ],
      },
      {
        h2: 'Cómo te ayuda Maya CRM',
        items: [
          'Cada conversación de WhatsApp muestra cuánto tiempo le queda a la ventana.',
          'Cuando la ventana está cerrada, el panel te pide elegir una plantilla en lugar de dejarte escribir un mensaje que Meta no entregaría.',
          'El agente de IA responde al instante, también de noche, para que la ventana no se pierda esperando a un vendedor.',
          `Las automatizaciones (desde el plan ${AUTOMATIONS_PLAN}) pueden enviar un WhatsApp con plantilla cuando un contacto lleva cierto número de horas sin responder.`,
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
    answer: 'Con la API oficial de WhatsApp puedes escribir con plantillas a 250 clientes distintos cada 24 horas al empezar, y el límite sube a 2.000, 10.000, 100.000 e ilimitado. Es del portafolio de negocio, no de cada número, y responder a quien te escribe no cuenta.',
    updated: UPDATED,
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
          note: 'Según la documentación de Meta revisada el 3 de diciembre de 2026. El límite lo comparten todos los números del portafolio. Confirma tu nivel en el administrador de WhatsApp.',
        },
      },
      {
        h2: '¿Cuántos mensajes puedo enviar al día con la API de WhatsApp?',
        paragraphs: [
          'No hay un tope de mensajes, sino de personas: el límite cuenta cuántos clientes distintos reciben mensajes tuyos fuera de una ventana de atención en 24 horas móviles. Con el nivel inicial son 250 personas; a una misma persona puedes enviarle varios mensajes y solo cuenta una vez.',
          'Las respuestas a clientes que te escribieron en las últimas 24 horas no consumen el límite, porque se envían dentro de su ventana de atención. Lo que cuenta son las conversaciones que inicias tú con plantillas: campañas, recordatorios y seguimientos a quien no te ha escrito.',
          'Ejemplo: con el nivel de 250 quieres enviar una campaña a 1.000 contactos. Tendrás que dividirla en tandas de hasta 250 personas, una cada 24 horas, o subir antes de nivel. Como el límite es del portafolio, si tienes dos números en el mismo portafolio, entre los dos comparten esas 250 personas.',
        ],
      },
      {
        h2: '¿Cómo paso de 250 a 2.000 clientes por día?',
        paragraphs: [
          'Para pasar de 250 a 2.000 tienes que completar una de las vías que indica Meta; después Meta analiza la calidad de tus mensajes y aprueba o niega la subida. Si la aprueba, el nuevo límite se aplica de inmediato y te avisa por correo.',
        ],
        items: [
          'Verificar tu negocio en el portafolio de Meta.',
          'Que tu proveedor de soluciones verifique tu negocio, si te dio de alta uno.',
          'Entregar 2.000 mensajes fuera de las ventanas de atención a números distintos en 30 días móviles, con plantillas de calidad alta.',
        ],
      },
      {
        h2: '¿Qué pasa si Meta no aprueba la subida a 2.000?',
        paragraphs: [
          'Si Meta niega la subida, tu límite se queda en el nivel actual y te avisa por correo y con una alerta, indicando qué otra vía puedes seguir. Según el caso, Meta pide entregar 2.000 mensajes fuera de las ventanas de atención a números distintos en 30 días móviles con plantillas de calidad alta, o verificar tu identidad. Mientras tanto, sigue enviando por tandas a los contactos más interesados y cuida la calidad: es lo que Meta mira al volver a evaluar.',
        ],
      },
      {
        h2: '¿Cómo sube el límite después de 2.000?',
        paragraphs: [
          'Después de 2.000, el límite sube solo: Meta lo aumenta un nivel, en un plazo de 6 horas, cuando tus mensajes son de calidad alta en todos tus números y plantillas y en los últimos 7 días usaste al menos la mitad de tu límite actual.',
        ],
        table: {
          head: ['Nivel actual', 'Para subir, en los últimos 7 días usa al menos', 'Siguiente nivel'],
          rows: [
            ['2.000', '1.000 clientes distintos en un día', '10.000'],
            ['10.000', '5.000 clientes distintos en un día', '100.000'],
            ['100.000', '50.000 clientes distintos en un día', 'Ilimitado'],
          ],
          note: 'La mitad del límite actual, según la documentación de Meta. Además, la calidad de los mensajes debe ser alta.',
        },
      },
      {
        h2: 'Cómo subir de nivel',
        steps: [
          'Verifica tu negocio en el portafolio de Meta.',
          'Envía con regularidad: después de 2.000, el límite sube cuando en los últimos 7 días usaste al menos la mitad del actual con buena calidad.',
          'Cuida la calificación de calidad que Meta muestra para tu número en el administrador de WhatsApp.',
          'No mandes de golpe a una base antigua: empieza por los contactos más recientes y crece por tandas.',
        ],
      },
      {
        h2: '¿Dónde veo mi límite de mensajes actual?',
        paragraphs: [
          'Tu límite aparece en el administrador de WhatsApp, en Herramientas de la cuenta, en el panel de límites de mensajes. Revísalo antes de lanzar una campaña grande y arma las tandas para que cada día quepan en él, contando también los recordatorios y seguimientos que envías con plantilla.',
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
        h2: '¿Qué hace bajar la calidad de mis mensajes de WhatsApp?',
        paragraphs: [
          'La calidad baja cuando los clientes reaccionan mal a lo que envías: Meta califica cada plantilla según los comentarios negativos que recibe, como bloqueos y reportes, y según su tasa de lectura. La calificación puede ser alta, media, baja o pendiente, y toda plantilla nueva empieza como pendiente hasta que Meta junta datos.',
          'Una plantilla de calidad media o baja todavía se puede enviar, pero corre el riesgo de quedar pausada o desactivada, y mientras no esté aprobada no puedes usarla. Además, la calidad pesa para subir de nivel: Meta solo aumenta el límite de forma automática si tus mensajes son de calidad alta en todos tus números y plantillas.',
        ],
        items: [
          'Enviar a una base comprada o muy antigua, donde muchos no recuerdan haberte dado su número.',
          'Repetir la misma promoción a las mismas personas varias veces por semana.',
          'Mensajes genéricos que no dicen quién escribe ni por qué.',
          'No ofrecer una forma de darse de baja, de modo que la única salida del cliente es bloquearte.',
          'Usar una sola plantilla para todo en lugar de textos distintos según lo que cada segmento compró o consultó.',
        ],
      },
      {
        h2: 'Plan de envío por tandas para una base grande',
        steps: [
          'Separa la base por antigüedad del último contacto y empieza por quienes te escribieron o compraron hace menos tiempo.',
          'Revisa tu nivel actual y arma tandas que quepan en él, dejando margen para los recordatorios y seguimientos del día.',
          'Envía la primera tanda y espera un día: mira cuántos respondieron, cuántos fallaron y si la calidad de la plantilla cambió.',
          'Si la calidad se mantiene, sigue con la siguiente tanda; si baja, pausa y cambia el texto o el segmento.',
          'Saca de la base a quien pidió no recibir mensajes y a los números que fallan una y otra vez.',
          'Cuando tu límite suba, aumenta el tamaño de las tandas poco a poco en lugar de enviar todo de una vez.',
        ],
      },
      {
        h2: 'Campañas por tandas en Maya CRM',
        paragraphs: [
          `Las campañas masivas de WhatsApp de Maya CRM (desde el plan ${CAMPAIGNS_PLAN}, ${maya(clinica)}) se envían en segundo plano por lotes, saltan a los contactos que pidieron no recibir mensajes y muestran qué se envió, qué falló y a quién se saltó, destinatario por destinatario.`,
          'La lista de no contactar vive aparte de la ficha del contacto, así que sobrevive a las importaciones: si vuelves a subir un archivo con alguien que se dio de baja, sigue sin recibir mensajes. Para armar las tandas, segmenta la campaña con listas y etiquetas.',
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
    sources: [META_LIMITS, META_QUALITY],
  },
  {
    slug: 'guias/responder-leads-rapido',
    kind: 'guia',
    title: 'Cómo responder a tus leads en minutos y vender más',
    description: 'Por qué la velocidad de respuesta decide la venta, cuánto tardan las empresas y cómo responder a cada lead de anuncios y formularios en minutos.',
    h1: 'Cómo responder a tus leads en minutos (y por qué eso decide la venta)',
    answer: 'Para responder a tus leads en minutos, junta todos los canales en una bandeja, deja que un agente de IA conteste al instante y reparte cada lead solo entre los vendedores. Un estudio de Harvard Business Review (2011) encontró que responder en la primera hora daba casi 7 veces más probabilidad de calificar al lead.',
    updated: UPDATED,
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
        h2: '¿Cuánto tiempo es demasiado para responder a un lead?',
        paragraphs: [
          'Más de una hora ya es tarde: el estudio publicado en Harvard Business Review en 2011, con 1,25 millones de leads de 2.241 empresas de Estados Unidos, encontró que las que respondían en la primera hora tenían casi 7 veces más probabilidad de calificar al lead que las que tardaban más, y que muchas empresas nunca respondían.',
          'En la práctica, fija una meta en minutos para tu horario de atención y una respuesta automática para fuera de horario. Lo que no se mide no mejora: si no sabes cuánto tardas hoy, empieza por contar cada día cuántas conversaciones nuevas quedaron sin respuesta.',
          'Fuera de horario, la respuesta inmediata la puede dar un agente de IA: contesta con la información de tus documentos, pide los datos que necesitas y deja la conversación lista para que un vendedor la retome a primera hora. Así el lead no espera toda la noche y, si escribió por WhatsApp, la ventana de 24 horas sigue abierta cuando el vendedor llega.',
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
        h2: '¿Qué responder a un lead que llega por WhatsApp?',
        paragraphs: [
          'Responde lo que preguntó, haz una sola pregunta para calificarlo y propón un siguiente paso. Un primer mensaje largo con todo el catálogo suele quedar sin respuesta; uno corto que pide un dato concreto invita a seguir la conversación.',
        ],
        table: {
          head: ['Situación', 'Mensaje de ejemplo'],
          rows: [
            ['Pregunta por el precio', '"¡Hola, Carlos! El plan mensual cuesta S/ 120. ¿Lo buscas para ti solo o para tu familia? Así te digo qué opción te conviene."'],
            ['Llega de un anuncio con el texto automático', '"¡Hola! Gracias por escribirnos. ¿Qué te interesó del anuncio: el tratamiento facial o el corporal?"'],
            ['Escribe fuera de horario', 'El agente de IA responde con tus documentos y deja anotado lo que necesita: "Te confirmo los horarios. Mañana a primera hora un asesor te escribe para reservar."'],
            ['No responde después de tu primer mensaje', 'Antes de que pasen 24 horas: "¿Te quedó alguna duda del precio o del horario?"'],
            ['Está listo para comprar', '"¡Perfecto! Te dejo el link de pago. Apenas se confirme, te envío la boleta por aquí."'],
          ],
        },
      },
      {
        h2: '¿Cómo repartir los leads entre los vendedores?',
        paragraphs: [
          'La forma más simple de repartir leads es con reglas automáticas: por turnos, al vendedor con menos conversaciones abiertas o por un peso que asignas a cada uno. Así nadie elige los mejores leads ni espera a que otro responda.',
          `En Maya CRM (desde el plan ${ROUTING_PLAN}) cada regla define de dónde viene el lead, como un formulario o el origen del contacto, quiénes lo reciben y cómo. Si le das un tiempo máximo de respuesta y el vendedor no contesta a tiempo, el lead pasa al siguiente vendedor o queda en una bolsa para que lo tome quien esté libre. Cada asignación queda registrada.`,
        ],
        table: {
          head: ['Modo', 'Cómo reparte', 'Conviene si…'],
          rows: [
            ['Por turnos', 'Uno a cada vendedor, en orden', 'Todos venden lo mismo y tienen la misma carga'],
            ['Menos conversaciones abiertas', 'Al vendedor con menos chats pendientes', 'Algunos vendedores cierran más rápido que otros'],
            ['Por peso', 'Más leads a quien tiene más peso', 'Tienes vendedores a medio tiempo o con más experiencia'],
          ],
        },
      },
      {
        h2: '¿Cómo hacer seguimiento a un lead que no responde?',
        paragraphs: [
          'Con un seguimiento programado: si el cliente no contesta en un plazo que tú defines, se le envía un mensaje corto y, si sigue sin responder, se avisa al vendedor. Hacerlo a mano depende de la memoria de cada vendedor; hacerlo con una automatización asegura que nadie quede olvidado.',
          `Las automatizaciones de Maya CRM (desde el plan ${AUTOMATIONS_PLAN}) se activan cuando un contacto lleva cierto número de horas sin responder, cuando llena un formulario o cuando cambia de etapa, y pueden enviar un WhatsApp, un correo o un SMS, esperar, poner etiquetas, asignar un vendedor o crear un recordatorio. Recuerda que, pasadas 24 horas desde el último mensaje del cliente, el WhatsApp debe ir con una plantilla aprobada.`,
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
      {
        h2: 'Errores comunes al responder leads',
        items: [
          'Responder solo "Hola, ¿en qué te ayudo?" a quien ya preguntó algo concreto: el cliente tiene que repetir su pregunta y muchos no lo hacen.',
          'Mandar el catálogo completo en el primer mensaje en lugar de responder lo que preguntó.',
          'Dejar los leads de formularios para el final del día porque no llegan al celular del vendedor.',
          'Tener varias personas respondiendo el mismo chat sin saber quién lo atiende, o ninguna porque cada una cree que lo hace otra.',
          'No pedir un dato que permita seguir la conversación: el nombre, para cuándo lo necesita o qué presupuesto tiene.',
          'Dar por perdido a un lead después del primer silencio, sin un solo mensaje de seguimiento.',
        ],
      },
      {
        h2: 'Checklist semanal de velocidad de respuesta',
        items: [
          'Revisa cuántas conversaciones nuevas quedaron sin respuesta al final de cada día.',
          'Revisa qué vendedor dejó vencer más leads y si su carga era mayor que la del resto.',
          'Lee diez conversaciones del agente de IA y corrige sus instrucciones donde respondió mal o no supo responder.',
          'Comprueba que los formularios y anuncios nuevos entran a la bandeja y tienen una regla de reparto.',
          'Revisa los leads que no respondieron al seguimiento y decide si se cierran o se retoman con una plantilla.',
        ],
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
    answer: 'Para crear un agente de IA que venda por WhatsApp, define su objetivo, escribe instrucciones claras, súbele tus documentos, fija cuándo pasa a una persona, pruébalo con preguntas reales y publícalo en tu número. Así responde las 24 horas con la información de tu negocio y deja al cliente listo para cerrar.',
    updated: UPDATED,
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
        h2: '¿Qué instrucciones darle a un agente de IA de ventas?',
        paragraphs: [
          'Dale instrucciones que digan quién es, qué vende, cómo habla, qué datos debe conseguir, qué no puede prometer y cuándo debe pasar la conversación a una persona. Cuanto más concretas, menos improvisa. Este es un ejemplo para una clínica estética que puedes adaptar:',
        ],
        items: [
          'Rol: "Eres la asistente de la clínica. Respondes consultas por WhatsApp sobre tratamientos faciales y corporales y agendas la evaluación gratuita."',
          'Tono: "Habla de tú, con frases cortas y sin tecnicismos. Usa como máximo un emoji por mensaje."',
          'Datos a pedir: "Antes de agendar, consigue el nombre, el tratamiento que le interesa y el día que prefiere."',
          'Límites: "No des diagnósticos ni prometas resultados. Si preguntan por un precio que no está en los documentos, di que un asesor lo confirma."',
          'Derivación: "Pasa la conversación a una persona si el cliente lo pide, si reclama o si quiere pagar un paquete."',
          'Formato: "Responde en dos o tres frases y termina con una pregunta que lleve al siguiente paso."',
        ],
      },
      {
        h2: '¿Cuándo debe pasar el agente de IA a un vendedor?',
        paragraphs: [
          'El agente debe pasar la conversación a una persona cuando el cliente lo pide, cuando reclama o se molesta, cuando la consulta excede lo que puede resolver y cuando el cliente está listo para cerrar una venta que necesita a un vendedor. Pasar demasiado pronto desperdicia la IA; pasar tarde hace que el cliente que quería comprar se quede hablando con un robot.',
          'En Maya CRM, al activar la derivación, el agente avisa al cliente que lo comunica con una persona, deja de responder esa conversación y envía un aviso con el motivo a los destinatarios que elijas, por WhatsApp, correo o SMS. Puedes escribir tus propios criterios de derivación además de los básicos. Si el aviso por WhatsApp va a alguien que no le escribió a ese número en las últimas 24 horas, necesita una plantilla aprobada con tres variables: el cliente, el motivo y el enlace a la conversación.',
        ],
      },
      {
        h2: 'Cómo es una conversación con el agente',
        table: {
          head: ['Momento', 'Qué hace el agente', 'Ejemplo'],
          rows: [
            ['Saludo', 'Responde al instante y pregunta qué necesita', '"¡Hola! Soy la asistente de la clínica. ¿Qué tratamiento te interesa?"'],
            ['Consulta', 'Busca la respuesta en tus documentos', '"La limpieza facial cuesta S/ 150 y dura una hora."'],
            ['Calificación', 'Pide los datos que le indicaste', '"¿Para qué día te gustaría la evaluación?"'],
            ['Cierre', 'Agenda la cita o comparte el link de pago', '"Listo, te agendé el jueves a las 4 p. m. Te llegará la confirmación."'],
            ['No sabe', 'Usa el mensaje de respaldo en lugar de inventar', '"No tengo ese dato ahora; un asesor te lo confirma por aquí."'],
            ['Derivación', 'Avisa al cliente y al vendedor y deja de responder', '"Te comunico con una persona del equipo, en un momento te escriben por acá."'],
          ],
        },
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
        h2: '¿Cómo saber si el agente de IA está vendiendo bien?',
        paragraphs: [
          'Lee sus conversaciones reales y mira tres cosas: si respondió con datos correctos, si consiguió los datos que necesitas y si pasó a una persona en el momento justo. Las cifras sirven para ver tendencias, pero los errores se encuentran leyendo.',
          'En Maya CRM, la opción Mejorar del agente lee hasta 30 conversaciones reales del periodo que elijas y propone cambios a sus instrucciones; tú decides cuáles aplicar y queda un historial de cada versión.',
        ],
        items: [
          'Cuántas conversaciones terminaron con una cita agendada o un link de pago enviado.',
          'Cuántas veces usó el mensaje de respaldo porque no encontró la respuesta: cada una es un documento que falta.',
          'Cuántas derivó a una persona y por qué motivo.',
          'Qué preguntas se repiten y todavía no están en los documentos.',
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
      {
        h2: '¿Cuánto cuesta tener un agente de IA en WhatsApp?',
        paragraphs: [
          `En Maya CRM el agente de IA está incluido en todos los planes y sus respuestas consumen los créditos de IA del plan (${PLAN_FACTS.map((p) => `${p.name}: ${p.aiCredits} al mes`).join('; ')}). Si se agotan, puedes comprar una recarga de ${CREDITS_TOPUP}.`,
          'Aparte están los mensajes de Meta: lo que responde el agente dentro de la ventana de 24 horas cuenta como mensaje de servicio, y cada número tiene 1.000 mensajes de servicio gratis al mes.',
        ],
      },
      {
        h2: 'Funciones del agente en Maya CRM',
        items: [
          'Generar el agente con IA: describes tu negocio, lo que ofreces y lo que el agente debe lograr, y la IA escribe las instrucciones completas para que las revises.',
          'Probar: conversas con el agente desde el panel antes de conectarlo a tu número.',
          'Documentos: subes tus archivos y el agente busca en ellos la respuesta de cada pregunta.',
          'Espera configurable: el agente puede esperar unos segundos para juntar los mensajes seguidos del cliente y responder una sola vez.',
          'Varios canales: el mismo agente puede responder por WhatsApp, Instagram, Messenger y correo.',
          'Agenda y tienda: consulta horarios libres en Google Calendar u Outlook, o precio y stock de tu tienda WooCommerce.',
        ],
      },
    ],
    faqs: [
      { q: '¿Necesito saber programar?', a: 'No. En Maya CRM el agente se configura con texto y documentos desde el panel.' },
      { q: '¿El agente puede equivocarse?', a: 'Sí, como todo modelo de lenguaje. Por eso se le dan documentos, un mensaje de respaldo cuando no sabe y reglas para pasar a una persona; conviene revisar sus respuestas al inicio.' },
      { q: '¿Puede agendar citas?', a: 'Sí. Conectado a Google Calendar u Outlook, consulta los horarios libres y agenda la cita en la conversación.' },
      { q: `¿Cuántos agentes puedo tener?`, a: `Depende del plan: ${recepcion.name}, ${recepcion.aiAgents}; ${clinica.name}, ${clinica.aiAgents}.` },
    ],
    related: ['agentes-ia-whatsapp', 'guias/responder-leads-rapido', 'industrias/clinicas', 'guias/ventana-24-horas-whatsapp'],
  },
  {
    slug: 'guias/recuperar-clientes-whatsapp',
    kind: 'guia',
    title: 'Cómo recuperar clientes antiguos por WhatsApp, paso a paso',
    description: 'Cómo volver a escribir a clientes que dejaron de responder por WhatsApp: a quién escribir, ejemplos de mensajes, plantillas, costo y cómo evitar bloqueos.',
    h1: 'Cómo recuperar clientes antiguos por WhatsApp',
    answer: 'Para recuperar clientes antiguos por WhatsApp, revisa sus conversaciones pasadas, sepáralos según dónde se quedaron, excluye a quienes ya compraron o pidieron no ser contactados y envía a cada grupo una plantilla aprobada por Meta con un motivo concreto para volver, en tandas pequeñas.',
    updated: '2026-12-06',
    published: '2026-12-06',
    sections: [
      {
        h2: '¿Por qué vale la pena escribirle a un cliente antiguo?',
        paragraphs: [
          'Quien ya te escribió por WhatsApp conoce tu negocio, preguntó por algo concreto y dejó su número. Muchas de esas conversaciones se cortan por motivos que no tienen que ver con tu oferta: el cliente estaba ocupado, esperaba una fecha de pago, comparaba precios o simplemente nadie le volvió a escribir. Volver a escribirle cuesta menos que conseguir un contacto nuevo con anuncios, porque el contacto ya lo tienes.',
          'El riesgo es escribirle a todos con el mismo mensaje. Un texto genérico como "¡Hola! ¿Sigues interesado?" no le da al cliente un motivo para responder, y si llega a personas que ya compraron o que pidieron no ser contactadas, provoca bloqueos y reportes que bajan la calidad de tu número. Por eso una campaña de recuperación empieza leyendo, no enviando.',
        ],
      },
      {
        h2: 'Paso a paso',
        steps: [
          'Junta las conversaciones que se cortaron: las que no tienen respuesta del cliente desde hace semanas o meses.',
          'Lee cada conversación y anota en qué punto se quedó: preguntó y no siguió, puso una objeción, recibió el precio y no respondió, o casi no hubo conversación.',
          'Saca de la lista a quien ya compró, a quien no es tu público, a quien pidió no ser contactado y a quien tiene una conversación abierta ahora mismo.',
          'Escribe un mensaje distinto para cada grupo, con un motivo concreto para volver: una novedad, una fecha, una condición especial o la respuesta a su objeción.',
          'Crea cada mensaje como plantilla de marketing y espera la aprobación de Meta antes de programar el envío.',
          'Programa el envío a la hora en que tus clientes más escriben y hazlo por tandas, no a todos a la vez.',
          'Ten listo al equipo o al agente de IA para responder en cuanto lleguen las respuestas.',
          'Mide quién respondió, quién compró y quién pidió no recibir más mensajes, y agrega a estos últimos a tu lista de no contactar.',
        ],
      },
      {
        h2: '¿A quién escribirle y a quién no?',
        paragraphs: [
          'Clasifica cada conversación según dónde se quedó. Cada grupo necesita un mensaje distinto, y algunos no deben recibir ninguno.',
        ],
        table: {
          head: ['Grupo', 'Qué pasó en la conversación', 'Qué decirle'],
          rows: [
            ['Interesado', 'Preguntó por un producto o servicio y la conversación se cortó', 'Retomar lo que pidió y proponer el siguiente paso: una cita, una visita o el link de compra'],
            ['Con objeción', 'Dijo que era caro, que lo pensaría o que no era el momento', 'Responder a esa objeción: cuotas, una opción más simple o una fecha nueva'],
            ['Vio el precio', 'Recibió precios o una cotización y no respondió', 'Recordar la oferta con un motivo para decidir ahora: cupos, fecha o condición vigente'],
            ['Sin conversación', 'Escribió un saludo o vino de un anuncio y no siguió', 'Presentarte en una frase y hacer una pregunta fácil de responder'],
            ['No escribirle', 'Ya es cliente, no es tu público, pidió no ser contactado o tiene una conversación activa', 'Nada: al cliente actual se le habla de otra cosa y a la conversación activa se le responde desde la bandeja'],
          ],
        },
      },
      {
        h2: 'Ejemplos de mensajes para recuperar clientes',
        paragraphs: [
          'Cada ejemplo usa variables entre llaves, como las plantillas de WhatsApp: {{1}} es el nombre del cliente y {{2}} el producto o servicio que pidió. Son cortos, dicen quién escribe y terminan en una pregunta.',
        ],
        items: [
          'Interesado: "Hola {{1}}, te escribe Ana de la academia. Hace un tiempo preguntaste por el curso de {{2}}. Abrimos un nuevo grupo en enero, ¿te paso los horarios?"',
          'Con objeción: "Hola {{1}}, la vez pasada nos comentaste que {{2}} se te hacía caro. Ahora puedes pagarlo en tres cuotas sin intereses. ¿Quieres que te envíe el detalle?"',
          'Vio el precio: "Hola {{1}}, te enviamos la cotización de {{2}}. Los precios cambian el 1 de febrero; si separas antes, se mantiene. ¿Te ayudo a separarlo?"',
          'Sin conversación: "Hola {{1}}, somos la clínica de la av. Arequipa. Nos escribiste hace un tiempo y no llegamos a atenderte. ¿Sigues buscando un tratamiento facial?"',
        ],
      },
      {
        h2: '¿Necesito una plantilla aprobada para escribirle a un cliente antiguo?',
        paragraphs: [
          'Sí, en casi todos los casos. Con la API oficial de WhatsApp puedes enviar texto libre solo dentro de las 24 horas siguientes al último mensaje del cliente. Un cliente antiguo, por definición, no te escribió en ese plazo, así que el primer mensaje debe ser una plantilla aprobada por Meta.',
          'Un mensaje que busca reactivar una venta es de categoría marketing: Meta revisa el contenido y lo clasifica aunque lo hayas creado como utilidad. La aprobación suele tardar poco, pero conviene crear las plantillas al menos un día antes del envío. Cuando el cliente responde, se abre la ventana de 24 horas y la conversación sigue con texto libre.',
          'Con WhatsApp Business, la aplicación, no hay plantillas: los mensajes se envían a mano, uno por uno, y las listas de difusión solo llegan a quien tiene guardado tu número.',
        ],
      },
      {
        h2: '¿Cuánto cuesta una campaña de recuperación por WhatsApp?',
        paragraphs: [
          `Meta cobra cada plantilla de marketing entregada. En Perú, la tarifa de lista vigente desde el ${WA_PERU.effective} es de ${usd(WA_PERU.marketing)} por mensaje. Las respuestas que envías después, dentro de la ventana de 24 horas que abre el cliente al contestar, son mensajes de servicio, y cada número tiene 1.000 mensajes de servicio gratis al mes.`,
        ],
        table: {
          head: ['Contactos a recuperar', 'Costo de las plantillas en Perú'],
          rows: [100, 300, 1000].map((n) => [`${fmtNum(n)} contactos`, usd(Math.round(n * WA_PERU.marketing * 100) / 100)]),
          note: `Tarifa de lista de Meta para Perú, vigente desde el ${WA_PERU.effective}. Es lo que cobra Meta, aparte del precio del CRM; si excluyes a quienes no deben recibir el mensaje, el costo baja.`,
        },
      },
      {
        h2: '¿Cómo evitar que bloqueen tu número al recuperar clientes?',
        paragraphs: [
          'Meta mide la calidad de cada plantilla según cómo reaccionan quienes la reciben: si muchos bloquean o reportan el mensaje, la calidad baja y Meta puede pausar la plantilla. Además, cada número tiene un límite de personas a las que puede escribir por primera vez en 24 horas.',
        ],
        items: [
          'Escribe solo a quien te escribió antes y no pidió que lo dejaras de contactar.',
          'Da un motivo concreto en cada mensaje; un "¿sigues interesado?" sin más se siente como spam.',
          'Envía por tandas: una primera tanda pequeña, una pausa para ver cómo responden y luego el resto.',
          'Envía a la hora en que tus clientes suelen escribirte, no de madrugada ni en horario de oficina si tu público escribe de noche.',
          'Responde rápido: si alguien contesta y nadie le responde en horas, la recuperación se pierde.',
          'Mantén una lista de no contactar y respétala en todas tus campañas.',
        ],
      },
      {
        h2: 'Qué medir después del envío',
        items: [
          'Cuántos mensajes se entregaron y cuántos fallaron, por ejemplo porque el número ya no usa WhatsApp.',
          'Cuántos respondieron en cada grupo: así sabes qué mensaje funcionó y cuál conviene reescribir.',
          'Cuántos terminaron en una venta, una cita o un pago.',
          'Cuántos pidieron no recibir más mensajes o bloquearon el número.',
          'Cuánto costaron las plantillas frente a lo que se vendió.',
        ],
      },
      {
        h2: 'El asistente de recuperación de clientes de Maya CRM',
        paragraphs: [
          `Maya CRM tiene un asistente que hace este proceso en cuatro pasos, incluido en el plan ${RECOVERY_PLAN} y superiores. Funciona con un número conectado a la API oficial de WhatsApp (Cloud API).`,
        ],
        steps: [
          'Analizar chats: la IA lee tus conversaciones antiguas y clasifica cada una: interesado, con objeción, vio el precio o sin conversación. Deja fuera a quien ya es cliente, no es tu público, pidió no ser contactado, tiene una conversación activa o está en tu lista de no contactar, y te dice el motivo de cada exclusión.',
          'Revisar el plan: ves los grupos con sus personas y lo que la IA entendió de cada conversación, y puedes mover o quitar a quien quieras. La IA propone un mensaje por grupo y, si no te convence, pides otra versión.',
          'Aprobar plantillas: el asistente crea las plantillas de marketing en tu cuenta de WhatsApp y te muestra cuándo Meta las aprueba.',
          'Programar envío: propone una fecha por grupo a la hora en que más te escriben tus clientes, con al menos un día de margen para la aprobación, y envía por tandas: 10 mensajes, una pausa de 30 minutos y luego 15 cada 10 minutos.',
        ],
      },
      {
        h2: 'Errores comunes',
        items: [
          'Mandar el mismo mensaje a todos: el cliente que reclamó recibe la misma oferta que el que estaba por pagar.',
          'Escribirle a quien ya compró como si fuera un contacto nuevo.',
          'Enviar a toda la lista a la vez y descubrir un error en el mensaje cuando ya salió.',
          'No preparar al equipo para responder el mismo día.',
          'Olvidar a quien pidió no ser contactado: ese mensaje termina en un bloqueo o un reporte.',
        ],
      },
    ],
    faqs: [
      { q: '¿Cada cuánto puedo volver a escribirle a un cliente antiguo?', a: 'No hay una regla de Meta, pero si no respondió a un mensaje con un motivo concreto, espera semanas antes de intentarlo de nuevo y con otro motivo. Si pidió no ser contactado, no le escribas más.' },
      { q: '¿Puedo recuperar clientes con WhatsApp Business, la aplicación?', a: 'Sí, pero a mano: escribes a cada cliente uno por uno. Para enviar a cientos de personas con plantillas, programar el envío y medir resultados necesitas la API oficial de WhatsApp.' },
      { q: '¿Qué pasa si el cliente responde?', a: 'Se abre la ventana de 24 horas y puedes conversar con texto libre. En Maya CRM la respuesta llega a la bandeja de conversaciones, donde la atiende un vendedor o el agente de IA.' },
      { q: '¿Cuánto tarda Meta en aprobar una plantilla de recuperación?', a: 'Suele ser rápido, pero no es inmediato y puede rechazarla. Crea las plantillas al menos un día antes de la fecha de envío.' },
    ],
    related: ['campanas-whatsapp', 'guias/plantillas-whatsapp-aprobadas', 'guias/ventana-24-horas-whatsapp', 'guias/limites-envio-whatsapp-api', 'guias/costo-mensajes-whatsapp-peru'],
    sources: [META_TEMPLATES, META_CATEGORIES, META_QUALITY, META_LIMITS, META_PRICING],
  },
];
