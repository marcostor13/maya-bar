import { ContentPage } from '../content.model';
import { COMPETITORS_REVIEWED, EXTRA_USER_USD, PLAN_FACTS, PRICING_NOTE, PlanFact, WA_PERU, fmtNum, fmtUsd } from '../facts';

/**
 * HU82: comparativas. Los datos de la competencia salen de sus páginas
 * oficiales revisadas en `REVIEWED`; lo que no se pudo verificar se dice así.
 * Revisar cada trimestre: los precios cambian.
 * HU95: respuesta de 25–60 palabras y cuerpo de más de 1.000 palabras. Los
 * cálculos por equipo usan los precios de `facts.ts` y los de la competencia
 * que ya estaban en estas páginas (constantes de abajo).
 */
const REVIEWED = COMPETITORS_REVIEWED;
const [recepcion, clinica] = PLAN_FACTS;
const maya = (p: PlanFact) => `US$ ${p.usd} al mes con ${p.users} usuarios`;
const NV = 'No verificado';
const NOTE = 'Datos de la competencia tomados de sus páginas oficiales el 25 de noviembre de 2026. Los precios pueden cambiar; confirma en su web antes de decidir.';

/** Precios de lista de la competencia revisados en `REVIEWED` (USD al mes). */
const HUBSPOT_SEAT = 20;
export const KOMMO = { base: 25, advanced: 35, pro: 45 };
export const LEADSALES = { basico: { usd: 97, users: 3 }, profesional: { usd: 133, users: 4 }, ai: 87 };
export const WATI = { growth: { usd: 59, users: 3, active: 500 }, pro: { usd: 119, users: 5, active: 1000 } };
/**
 * Respond.io, pago mensual (respond.io/pricing, revisado el 6-dic-2026). Con
 * pago anual: US$ 79, 159 y 279. Growth y Advanced incluyen 1.000 contactos
 * activos al mes; el excedente se cobra por bloques de 100.
 */
const RESPONDIO_REVIEWED = '2026-12-06';
export const RESPONDIO_NOTE = 'Datos de Respond.io tomados de su página oficial de precios el 6 de diciembre de 2026 (pago mensual). Los precios pueden cambiar; confirma en su web antes de decidir.';
export const RESPONDIO = {
  starter: { usd: 99, annual: 79, users: 5, extraUser: 15 },
  growth: { usd: 199, annual: 159, users: 10, extraUser: 25, mac: 1000, mac100: 12 },
  advanced: { usd: 349, annual: 279, users: 10, extraUser: 30, mac: 1000, mac100: 15 },
};
const respondioFor = (p: { usd: number; users: number; extraUser: number }, n: number) => p.usd + Math.max(0, n - p.users) * p.extraUser;

/** Tamaños de equipo de los ejemplos de costo. */
const TEAMS = [3, 5, 10];
const extraUsers = (p: PlanFact, n: number) => Math.max(0, n - Number(p.users));
/** Costo mensual de un plan de Maya para `n` usuarios, sumando usuarios adicionales. */
const mayaUsd = (p: PlanFact, n: number) => p.usd + extraUsers(p, n) * EXTRA_USER_USD;
const mayaFor = (p: PlanFact, n: number) => {
  const e = extraUsers(p, n);
  const extra = e ? ` + ${e} usuario${e === 1 ? '' : 's'} adicional${e === 1 ? '' : 'es'}` : '';
  return `US$ ${fmtNum(mayaUsd(p, n))} (${p.name}${extra})`;
};
const usd = (v: number) => `US$ ${fmtNum(v)}`;
/** 1.000 mensajes de marketing en Perú con la tarifa de lista de Meta. */
const THOUSAND_MARKETING = fmtUsd(1000 * WA_PERU.marketing);
const META_PRICING = { label: 'Meta: precios de WhatsApp Business Platform', url: WA_PERU.source };

/** Funciones de Maya que se repiten en las comparativas (todas existen en el producto). */
export const MAYA_EXTRAS = [
  'Bandeja unificada de WhatsApp, Instagram, Messenger y correo (Gmail, Outlook o IMAP), con la ficha del contacto al lado.',
  'Agentes de IA que responden con tus documentos PDF; eliges el modelo entre Claude, OpenAI, Gemini o DeepSeek.',
  'Embudo de leads con etapas, tareas de seguimiento con fecha y aviso cuando vencen.',
  'Formularios web con respuesta automática por WhatsApp y email, y etiquetas asignadas solas.',
  'Páginas de eventos con registro, ticket único y control de cupos.',
  'Links cortos con seguimiento de clics para medir qué enlaces y campañas funcionan.',
  'App móvil con notificaciones cuando llega un mensaje.',
];

/** Pasos de migración comunes: exportar, importar, conectar el número. */
const migrationSteps = (from: string) => [
  `Exporta tus contactos de ${from} a Excel (.xlsx) o CSV, con nombre, teléfono, email y las etiquetas que uses.`,
  'Crea tu cuenta en Maya CRM e importa el archivo: Maya detecta las columnas y controla los duplicados por teléfono y por email.',
  'Arma las etapas de tu embudo. Maya trae unas por defecto (Nuevo, Contactado, Calificado, Propuesta, Negociación, Ganado y Perdido) y puedes cambiarlas.',
  'Conecta tu número de WhatsApp por la API oficial con el registro guiado de Meta. Si el número ya está en la API con otra plataforma, primero desconéctalo de allí: un número solo puede estar en la API desde una plataforma a la vez.',
  'Si tu número está en la app WhatsApp Business del celular, puedes conectarlo en modo coexistencia: sigue funcionando en la app y además llega a Maya.',
  'Configura tu agente de IA con tus documentos, pruébalo con preguntas reales y publícalo cuando estés conforme.',
  'Invita a tu equipo, define quién atiende qué y avisa a tus vendedores del día del cambio.',
];

export const COMPARISON_PAGES: ContentPage[] = [
  {
    slug: 'comparar/hubspot',
    kind: 'comparativa',
    title: 'Maya CRM vs HubSpot: comparación para vender por WhatsApp',
    description: 'Comparación de Maya CRM y HubSpot en precio, WhatsApp, IA, campañas y eventos. Para quién conviene cada uno, con fuentes oficiales.',
    h1: 'Maya CRM vs HubSpot: cuál conviene si vendes por WhatsApp',
    answer: `Si vendes por WhatsApp en Latinoamérica, Maya CRM suele convenir más: incluye WhatsApp por la API oficial, IA y formularios desde ${maya(recepcion)}, y cobra por equipo. HubSpot sale más barato si no necesitas WhatsApp y conviene a equipos que venden por email y web: cobra por asiento y su WhatsApp empieza en Professional.`,
    updated: REVIEWED,
    sections: [
      {
        h2: 'Comparación rápida',
        table: {
          head: ['', 'Maya CRM', 'HubSpot (Starter)'],
          rows: [
            ['Modelo de precio', `Por equipo: desde ${maya(recepcion)}`, `Por asiento: lista US$ ${HUBSPOT_SEAT} por asiento al mes en Starter Customer Platform (con promociones temporales)`],
            ['WhatsApp', 'Incluido en todos los planes, por la API oficial de Meta', 'No incluido en Starter; disponible desde Marketing Hub o Service Hub Professional'],
            ['Campañas de WhatsApp', `En ${clinica.name} (${maya(clinica)})`, 'Desde planes Professional'],
            ['Agente de IA que responde', 'Incluido: 1 a ilimitados según plan, con tus documentos', 'Herramientas de IA (Breeze); agente de clientes en Starter: no verificado'],
            ['Email marketing', 'Incluido en todos los planes', 'Incluido en Starter'],
            ['Páginas de eventos con registro', 'Incluido', NV],
            ['Antes de contratar', 'Demo en vivo por WhatsApp', 'Plan gratuito permanente con funciones limitadas'],
          ],
          note: NOTE,
        },
      },
      {
        h2: 'Cuándo elegir cada uno',
        items: [
          'Elige Maya CRM si vendes principalmente por WhatsApp, quieres pagar por equipo y necesitas formularios, eventos e IA sin integraciones.',
          'Elige HubSpot si tu equipo trabaja sobre todo por email y web, necesitas su ecosistema de integraciones o reportes avanzados, y el costo por asiento no es un problema.',
        ],
      },
      {
        h2: '¿HubSpot Starter incluye WhatsApp?',
        paragraphs: [
          'No. Según la documentación de HubSpot revisada el 25 de noviembre de 2026, conectar WhatsApp a la bandeja de conversaciones requiere Marketing Hub o Service Hub en su edición Professional o Enterprise. Con Starter no tienes el canal de WhatsApp.',
          'Esto cambia la comparación de precios. El precio de lista de Starter es bajo por asiento, pero si tu equipo vende por WhatsApp no te sirve tal cual: tendrías que subir a Professional o conectar una herramienta externa. No incluimos aquí el precio de Professional porque no lo verificamos; consúltalo en la página de HubSpot antes de decidir.',
          'En Maya CRM, WhatsApp por la API oficial de Meta está en todos los planes, también en el de entrada. Los mensajes los cobra Meta directamente a tu cuenta según el país y la categoría, y Maya no les suma recargo.',
        ],
      },
      {
        h2: '¿Cuánto cuesta HubSpot frente a Maya CRM para 3, 5 y 10 vendedores?',
        paragraphs: [
          `Con los precios de lista, HubSpot Starter cuesta US$ ${HUBSPOT_SEAT} por asiento al mes, sin WhatsApp. Maya CRM cobra por equipo: cada plan trae usuarios incluidos y, si te faltan, sumas usuarios adicionales a US$ ${EXTRA_USER_USD} al mes cada uno. La tabla muestra el costo mensual para tres tamaños de equipo.`,
        ],
        table: {
          head: ['Vendedores', 'HubSpot Starter (sin WhatsApp)', `Maya ${recepcion.name}`, `Maya ${clinica.name}`],
          rows: TEAMS.map((n) => [String(n), usd(n * HUBSPOT_SEAT), mayaFor(recepcion, n), mayaFor(clinica, n)]),
          note: `${NOTE} ${PRICING_NOTE}`,
        },
      },
      {
        h2: 'Cómo leer esa tabla',
        paragraphs: [
          `Para 3 vendedores, HubSpot Starter suma ${usd(3 * HUBSPOT_SEAT)} al mes, sin WhatsApp. Maya ${recepcion.name} cuesta ${usd(mayaUsd(recepcion, 3))} con ${recepcion.users} usuarios, WhatsApp por la API oficial y un agente de IA que responde y agenda. HubSpot es más barato; la diferencia paga el canal y la atención automática.`,
          `Para 10 vendedores, HubSpot Starter suma ${usd(10 * HUBSPOT_SEAT)} al mes, todavía sin WhatsApp. En Maya, ${recepcion.name} con usuarios adicionales sale ${usd(mayaUsd(recepcion, 10))} y ${clinica.name}, que ya incluye ${clinica.users} usuarios, ${usd(clinica.usd)}.`,
          `${clinica.name} suma funciones que no están en ${recepcion.name}: campañas masivas de WhatsApp, varias sedes, roles a medida, API, registro de actividad, promotores con enlace de referido y el asistente de recuperación de clientes. Si no las necesitas, ${recepcion.name} te alcanza, con ${recepcion.whatsappNumbers} número de WhatsApp y hasta ${recepcion.contacts} contactos.`,
        ],
      },
      {
        h2: '¿Cuál tiene mejor IA para responder por WhatsApp?',
        paragraphs: [
          'Para responder solo por WhatsApp, Maya CRM incluye agentes de IA en todos los planes; en HubSpot no pudimos verificar que el agente de clientes esté en Starter.',
          `El agente de Maya se configura con instrucciones y con tus documentos PDF, y responde por WhatsApp e Instagram con esa información. Eliges el modelo de lenguaje (Claude, OpenAI, Gemini o DeepSeek), defines un mensaje de respaldo para cuando no sabe la respuesta y lo pruebas antes de publicarlo. La cantidad de agentes depende del plan: ${PLAN_FACTS.map((p) => `${p.name}, ${p.aiAgents}`).join('; ')}. Las respuestas consumen créditos de IA del plan; si se acaban, se compran recargas.`,
          'HubSpot ofrece herramientas de IA bajo el nombre Breeze. Qué funciones de Breeze trae cada plan cambia con frecuencia, así que revisa su página antes de contar con ellas para WhatsApp, que en cualquier caso exige un plan Professional.',
        ],
      },
      {
        h2: 'Qué trae Maya CRM sin pagar módulos aparte',
        items: MAYA_EXTRAS,
      },
      {
        h2: '¿Cómo me cambio de HubSpot a Maya CRM?',
        paragraphs: [
          'Te cambias exportando tus contactos de HubSpot a un archivo e importándolos en Maya; el resto se configura en una tarde.',
        ],
        steps: migrationSteps('HubSpot'),
      },
      {
        h2: 'Para quién no conviene Maya CRM',
        items: [
          'Equipos que venden casi solo por email y web, con ciclos largos, y no usan WhatsApp como canal principal.',
          'Empresas que dependen de integraciones del ecosistema de HubSpot que Maya no tiene. Maya ofrece API en el plan Clínica, pero no reemplaza un marketplace de integraciones.',
          'Quien quiere un plan gratuito permanente: Maya no lo tiene; ofrece una demo en vivo antes de contratar.',
        ],
      },
      {
        h2: 'Errores frecuentes al comparar HubSpot y Maya CRM',
        items: [
          'Comparar el precio de Starter con el de Maya sin notar que Starter no incluye WhatsApp.',
          'Contar solo los vendedores de hoy: en un modelo por asiento, cada contratación sube la factura.',
          'Olvidar que los mensajes de WhatsApp por la API oficial los cobra Meta en cualquier plataforma. Como referencia, 1.000 mensajes de marketing a Perú cuestan ' + THOUSAND_MARKETING + ' con la tarifa de lista de Meta.',
          'Elegir por la cantidad de funciones y no por el canal en el que de verdad cierras ventas.',
        ],
      },
      {
        h2: 'Checklist para decidir',
        items: [
          '¿Más de la mitad de tus ventas empiezan o se cierran por WhatsApp?',
          '¿Cuántos vendedores tendrás dentro de un año y cuánto costaría cada uno?',
          '¿Necesitas campañas masivas de WhatsApp o te basta con atender los chats que llegan?',
          '¿Quieres que un agente de IA responda fuera de horario?',
          '¿Usas integraciones de HubSpot que no podrías dejar?',
          '¿Prefieres pagar mes a mes o te conviene un pago anual?',
        ],
      },
    ],
    faqs: [
      { q: '¿HubSpot Starter incluye WhatsApp?', a: 'Según la documentación de HubSpot revisada el 25-11-2026, el canal de WhatsApp requiere Marketing Hub o Service Hub Professional o Enterprise.' },
      { q: '¿Maya CRM cobra por usuario?', a: `No. Cobra por equipo: ${recepcion.name} incluye ${recepcion.users} usuarios y ${clinica.name}, ${clinica.users}.` },
      { q: '¿Puedo pasar mis contactos de HubSpot a Maya CRM?', a: 'Sí. Exportas tus contactos a Excel o CSV y los importas en Maya CRM, que detecta las columnas y controla los duplicados.' },
    ],
    related: ['crm-whatsapp', 'comparar/kommo', 'agentes-ia-whatsapp', 'campanas-whatsapp', 'guias/mejores-crm-whatsapp-peru'],
    sources: [
      { label: 'HubSpot: Starter Customer Platform', url: 'https://www.hubspot.com/products/crm/starter' },
      { label: 'HubSpot: conectar WhatsApp a la bandeja', url: 'https://knowledge.hubspot.com/inbox/connect-whatsapp-to-the-conversations-inbox' },
      META_PRICING,
    ],
  },
  {
    slug: 'comparar/kommo',
    kind: 'comparativa',
    title: 'Maya CRM vs Kommo: precios, WhatsApp e IA comparados',
    description: 'Comparación de Maya CRM y Kommo: precio por usuario o por equipo, pago mensual, WhatsApp oficial, IA, campañas, formularios y eventos.',
    h1: 'Maya CRM vs Kommo: comparación honesta',
    answer: `Para un equipo que quiere pagar mes a mes y por equipo, conviene Maya CRM (${maya(recepcion)}, con agente de IA incluido); Kommo cobra por usuario, desde US$ ${KOMMO.base}, con 6 meses mínimos. Los dos usan la API oficial de WhatsApp, Instagram, Messenger e IA; Maya suma eventos con registro, ticket y check-in.`,
    updated: REVIEWED,
    sections: [
      {
        h2: 'Comparación rápida',
        table: {
          head: ['', 'Maya CRM', 'Kommo'],
          rows: [
            ['Modelo de precio', `Por equipo: ${maya(recepcion)}, ${maya(clinica)}`, `Por usuario: Base US$ ${KOMMO.base}, Advanced US$ ${KOMMO.advanced}, Pro US$ ${KOMMO.pro} al mes`],
            ['Periodo mínimo', 'Mensual, sin permanencia', 'Desde 6 meses (no hay pago mes a mes)'],
            ['WhatsApp', 'API oficial', 'API oficial'],
            ['Instagram y Messenger', 'Sí', 'Sí (también TikTok)'],
            ['IA', 'Agentes con tus documentos; créditos según plan', 'Créditos de IA por usuario; agentes desde Advanced'],
            ['Campañas de WhatsApp', `En el plan ${clinica.name}`, 'Desde Advanced'],
            ['Email marketing', 'Sí, en todos los planes', 'Correo sincronizado y automático; newsletters: no verificado'],
            ['Formularios web', 'Sí', 'Sí'],
            ['Páginas de eventos con registro y ticket', 'Sí', NV],
            ['Antes de contratar', 'Demo en vivo por WhatsApp', 'Prueba de 14 días sin tarjeta'],
          ],
          note: NOTE,
        },
      },
      {
        h2: 'Ejemplo de costo para un equipo de 5 personas',
        paragraphs: [
          `Con Kommo Base, 5 usuarios son 5 × US$ ${KOMMO.base} = US$ ${5 * KOMMO.base} al mes, pagados por adelantado al menos por 6 meses. Con Maya CRM, el plan ${recepcion.name} incluye ${recepcion.users} usuarios y el agente de IA por US$ ${recepcion.usd} al mes, y se puede pagar mes a mes. Los mensajes de WhatsApp por la API oficial se pagan aparte a Meta en ambos casos.`,
        ],
      },
      {
        h2: '¿Cuánto cuesta Kommo para 3, 5 y 10 vendedores?',
        paragraphs: [
          `Kommo cuesta lo que pagas por usuario multiplicado por tu equipo: con 10 vendedores, ${usd(10 * KOMMO.base)} al mes en Base y ${usd(10 * KOMMO.advanced)} en Advanced. En Maya CRM cada plan trae usuarios incluidos y los que faltan se suman a US$ ${EXTRA_USER_USD} al mes cada uno.`,
          `La comparación justa es por funciones: los agentes de IA y las campañas de WhatsApp están en Kommo desde Advanced. En Maya, el agente de IA viene en todos los planes y las campañas masivas, en ${clinica.name}. Sin agente de IA, Kommo Base cuesta menos para un equipo pequeño; con agente de IA y 5 vendedores, Kommo Advanced suma ${usd(5 * KOMMO.advanced)} y Maya ${recepcion.name}, ${usd(recepcion.usd)}.`,
        ],
        table: {
          head: ['Vendedores', 'Kommo Base', 'Kommo Advanced', `Maya ${recepcion.name}`, `Maya ${clinica.name}`],
          rows: TEAMS.map((n) => [String(n), usd(n * KOMMO.base), usd(n * KOMMO.advanced), mayaFor(recepcion, n), mayaFor(clinica, n)]),
          note: `${NOTE} En los dos casos, Meta cobra aparte los mensajes de WhatsApp.`,
        },
      },
      {
        h2: 'Lo que pagas por adelantado con el mínimo de 6 meses',
        paragraphs: [
          `Kommo pide un periodo mínimo de 6 meses según su página de precios, con opciones de 9 meses, 1 y 2 años. Para 5 usuarios en Base, eso significa comprometer ${usd(6 * 5 * KOMMO.base)} desde el primer pago; en Advanced, ${usd(6 * 5 * KOMMO.advanced)}.`,
          `Maya CRM se paga mes a mes y sin permanencia. ${PRICING_NOTE} Si dejas de usarlo, dejas de pagar el mes siguiente.`,
        ],
      },
      {
        h2: '¿Qué pasa con mis conversaciones si me cambio de Kommo?',
        paragraphs: [
          'Tus contactos pasan a Maya CRM con un archivo, pero el historial de chats anterior se queda en Kommo; las conversaciones nuevas empiezan a guardarse en Maya desde el día en que conectas el número.',
          'Antes de cambiar, exporta lo que necesites conservar. Si tienes conversaciones abiertas con clientes a punto de comprar, ciérralas o anota el siguiente paso como tarea en Maya para no perder el hilo.',
          'Tu número de WhatsApp sí se mantiene. Un número solo puede estar conectado a la API oficial desde una plataforma a la vez, así que primero lo desconectas de Kommo y luego lo conectas en Maya con el registro guiado de Meta. Tus clientes siguen escribiendo al mismo número.',
        ],
      },
      {
        h2: '¿Cómo migrar de Kommo a Maya CRM paso a paso?',
        steps: migrationSteps('Kommo'),
      },
      {
        h2: '¿Cuál tiene mejor IA y automatización?',
        paragraphs: [
          'Los dos tienen IA por créditos; la diferencia está en cómo se reparte: Kommo da créditos por usuario y pone los agentes desde Advanced, y Maya incluye agentes en todos los planes con créditos por equipo.',
          `En Maya, los créditos de IA al mes por plan son: ${PLAN_FACTS.map((p) => `${p.name}, ${p.aiCredits}`).join('; ')}. Los agentes responden con tus documentos y eliges el modelo: Claude, OpenAI, Gemini o DeepSeek.`,
          `Para automatizar el seguimiento, Maya tiene en todos los planes secuencias que envían WhatsApp y email con esperas entre cada paso, se detienen si el contacto responde y respetan un horario de envío. También en todos los planes, el reparto automático de leads asigna cada contacto nuevo por turnos, al vendedor con menos conversaciones abiertas o según un peso por vendedor, respetando su horario.`,
        ],
      },
      {
        h2: 'Qué incluye Maya CRM en todos los planes',
        items: MAYA_EXTRAS,
      },
      {
        h2: 'Cuándo conviene quedarse en Kommo',
        items: [
          'Si vendes también por TikTok y quieres ese canal en la bandeja: Kommo lo incluye y Maya no.',
          'Si ya pagaste un periodo largo y el cambio te haría perder meses pagados.',
          'Si tu equipo ya tiene sus embudos y automatizaciones de Kommo funcionando y el costo por usuario no te preocupa.',
        ],
      },
      {
        h2: 'Checklist antes de elegir',
        items: [
          '¿Cuántos vendedores tienes hoy y cuántos en un año? Con Kommo, cada uno suma a la factura.',
          '¿Puedes comprometer 6 meses por adelantado o prefieres pagar mes a mes?',
          '¿Necesitas campañas masivas de WhatsApp? Compara Kommo Advanced con Maya Clínica.',
          '¿Organizas eventos, webinars o ferias con registro? Maya los incluye.',
          '¿Usas TikTok como canal de ventas?',
          '¿Quieres ver el producto antes? Kommo ofrece 14 días de prueba; Maya, una demo en vivo por WhatsApp.',
        ],
      },
    ],
    faqs: [
      { q: '¿Kommo tiene pago mensual?', a: 'Según su página de precios revisada el 25-11-2026, el periodo mínimo es de 6 meses; también ofrece 9 meses, 1 y 2 años.' },
      { q: '¿Cuál tiene eventos con registro?', a: 'Maya CRM incluye páginas de eventos con registro, ticket único y check-in. En Kommo no lo pudimos verificar.' },
      { q: '¿Puedo migrar de Kommo a Maya CRM?', a: 'Sí. Exportas tus contactos a Excel o CSV y los importas en Maya CRM.' },
    ],
    related: ['crm-whatsapp', 'comparar/leadsales', 'comparar/wati', 'bandeja-unificada', 'guias/mejores-crm-whatsapp-peru'],
    sources: [{ label: 'Kommo: precios', url: 'https://www.kommo.com/pricing/' }, META_PRICING],
  },
  {
    slug: 'comparar/leadsales',
    kind: 'comparativa',
    title: 'Maya CRM vs Leadsales: comparación de precios y WhatsApp',
    description: 'Maya CRM y Leadsales comparados: precio por cuenta, API oficial de WhatsApp, IA, campañas masivas y cómo empezar.',
    h1: 'Maya CRM vs Leadsales: qué incluye cada uno',
    answer: `Maya CRM conviene si quieres la API oficial de WhatsApp y un agente de IA en el mismo precio: empieza en ${maya(recepcion)}. Leadsales cobra por cuenta desde US$ ${LEADSALES.basico.usd} al mes (Básico, ${LEADSALES.basico.users} usuarios), conecta WhatsApp por la vía web en ese plan y cobra el agente de IA aparte.`,
    updated: REVIEWED,
    sections: [
      {
        h2: 'Comparación rápida',
        table: {
          head: ['', 'Maya CRM', 'Leadsales'],
          rows: [
            ['Precio de entrada', maya(recepcion), `Básico: US$ ${LEADSALES.basico.usd} al mes (${LEADSALES.basico.users} usuarios)`],
            ['Plan siguiente', maya(clinica), `Profesional: US$ ${LEADSALES.profesional.usd} al mes (${LEADSALES.profesional.users} usuarios)`],
            ['WhatsApp', 'API oficial en todos los planes', 'Básico: vía web; Profesional y Avanzado: API oficial'],
            ['Mensajes de WhatsApp', 'Los cobra Meta directo, sin recargo de Maya', 'Saldo prepagado; incluye US$ 10–20 al mes según plan'],
            ['Agente de IA', 'Incluido en todos los planes', `Extra: desde US$ ${LEADSALES.ai} al mes`],
            ['Campañas masivas de WhatsApp', `En el plan ${clinica.name}`, 'Desde Profesional'],
            ['Formularios y eventos', 'Incluidos', NV],
            ['Antes de contratar', 'Demo en vivo por WhatsApp', 'Prueba de 14 días'],
          ],
          note: NOTE,
        },
      },
      {
        h2: '¿Cuánto cuesta Leadsales frente a Maya CRM para un equipo pequeño?',
        paragraphs: [
          `Para 3 vendedores, Leadsales Básico cuesta ${usd(LEADSALES.basico.usd)} al mes sin API oficial ni agente de IA, y ${usd(LEADSALES.basico.usd + LEADSALES.ai)} con su agente de IA. En Maya CRM, ${recepcion.name} cuesta ${usd(recepcion.usd)} con ${recepcion.users} usuarios, API oficial y agente de IA incluidos.`,
          `Si necesitas campañas masivas de WhatsApp, compara los planes que las incluyen: Leadsales Profesional (${usd(LEADSALES.profesional.usd)}, ${LEADSALES.profesional.users} usuarios) y Maya ${clinica.name} (${usd(clinica.usd)}, ${clinica.users} usuarios). Si a Leadsales le sumas su agente de IA, desde ${usd(LEADSALES.ai)} al mes, el total llega a ${usd(LEADSALES.profesional.usd + LEADSALES.ai)}, menos que Maya: la diferencia son los usuarios, las sedes y la recuperación de clientes.`,
          'No pudimos verificar en la página de Leadsales el precio de usuarios adicionales, así que no calculamos equipos de más de 4 personas para ese lado.',
        ],
        table: {
          head: ['Escenario', 'Leadsales', 'Maya CRM'],
          rows: [
            ['3 usuarios, sin campañas', `${usd(LEADSALES.basico.usd)} (Básico, WhatsApp vía web, sin IA)`, mayaFor(recepcion, 3)],
            ['3 usuarios, con IA', `${usd(LEADSALES.basico.usd + LEADSALES.ai)} (Básico + agente de IA)`, mayaFor(recepcion, 3)],
            ['4 usuarios, con campañas', `${usd(LEADSALES.profesional.usd)} (Profesional)`, mayaFor(clinica, 4)],
            ['4 usuarios, con campañas e IA', `${usd(LEADSALES.profesional.usd + LEADSALES.ai)} (Profesional + agente de IA)`, mayaFor(clinica, 4)],
            ['10 usuarios', NV, `${mayaFor(recepcion, 10)} o ${mayaFor(clinica, 10)}`],
          ],
          note: `${NOTE} ${PRICING_NOTE}`,
        },
      },
      {
        h2: '¿Qué diferencia hay entre WhatsApp vía web y la API oficial?',
        paragraphs: [
          'La API oficial es la conexión que Meta autoriza para empresas; la vía web conecta el número a través de la sesión de WhatsApp Web, que no es una integración oficial de Meta para empresas.',
          'Con la API oficial puedes usar plantillas aprobadas por Meta para escribir primero a un contacto fuera de la ventana de 24 horas y enviar campañas masivas, y varios vendedores atienden el mismo número sin depender de un teléfono encendido. Meta cobra cada mensaje según el país y la categoría de la plantilla.',
          'Leadsales usa la vía web en su plan Básico y la API oficial desde Profesional. Maya CRM usa la API oficial en todos sus planes. Si tu número ya está en la app WhatsApp Business del celular, Maya permite conectarlo en modo coexistencia: sigue funcionando en la app y además llega a la bandeja de Maya.',
        ],
      },
      {
        h2: '¿Cómo se pagan los mensajes de WhatsApp en cada uno?',
        paragraphs: [
          'En Maya CRM los mensajes por la API oficial los cobra Meta directamente a tu cuenta, con su tarifa de lista y sin recargo de Maya. En Leadsales se paga con un saldo prepagado, y cada plan incluye entre US$ 10 y 20 al mes de ese saldo.',
          `Como referencia, la tarifa de lista de Meta para Perú, vigente desde el ${WA_PERU.effective}, es de ${fmtUsd(WA_PERU.marketing)} por mensaje de marketing y ${fmtUsd(WA_PERU.utility)} por mensaje de utilidad. Una campaña de 1.000 mensajes de marketing a Perú cuesta ${THOUSAND_MARKETING}, más allá de la plataforma que uses.`,
        ],
      },
      {
        h2: 'IA incluida frente a IA como extra',
        paragraphs: [
          `En Maya CRM todos los planes traen agentes de IA y créditos mensuales (${PLAN_FACTS.map((p) => `${p.name}: agentes, ${p.aiAgents}; créditos, ${p.aiCredits}`).join('; ')}). En Leadsales el agente de IA es un complemento desde US$ ${LEADSALES.ai} al mes.`,
          'El agente de Maya responde por WhatsApp e Instagram con tus documentos PDF y las instrucciones que le das. Defines un mensaje de respaldo para cuando no sabe la respuesta y un vendedor puede tomar la conversación en cualquier momento.',
        ],
      },
      {
        h2: 'Qué más trae Maya CRM',
        items: MAYA_EXTRAS,
      },
      {
        h2: 'Cómo pasar de Leadsales a Maya CRM',
        steps: migrationSteps('Leadsales'),
      },
      {
        h2: 'Para quién puede convenir Leadsales',
        items: [
          'Equipos que prefieren probar 14 días por su cuenta antes de hablar con alguien.',
          'Quien ya trabaja con Leadsales, no necesita IA y tiene su embudo armado allí.',
          'Si solo te interesa una bandeja de WhatsApp sin formularios, eventos ni campañas de email.',
        ],
      },
      {
        h2: 'Checklist antes de decidir',
        items: [
          '¿Necesitas la API oficial desde el primer plan o te basta la vía web?',
          '¿Quieres un agente de IA que responda fuera de horario, y cuánto pagarías por él?',
          '¿Vas a enviar campañas masivas de WhatsApp?',
          '¿Cuántos usuarios tendrás en un año y cuánto cuesta sumarlos en cada plataforma?',
          '¿Necesitas formularios web o eventos con registro en el mismo CRM?',
        ],
      },
    ],
    faqs: [
      { q: '¿Leadsales usa la API oficial de WhatsApp?', a: 'Según su página de precios revisada el 25-11-2026, los planes Profesional y Avanzado usan la API oficial; el Básico conecta por la vía web.' },
      { q: '¿El agente de IA tiene costo extra en Maya CRM?', a: 'No. Todos los planes incluyen agentes de IA y créditos mensuales; si se acaban, se compran recargas.' },
      { q: '¿Cuál es más barato para 3 usuarios?', a: `Sin agente de IA, Leadsales: su plan Básico cuesta US$ ${LEADSALES.basico.usd} al mes. Con agente de IA, Maya CRM: ${recepcion.name} cuesta US$ ${recepcion.usd} con ${recepcion.users} usuarios, y Leadsales Básico más su agente, US$ ${LEADSALES.basico.usd + LEADSALES.ai}.` },
    ],
    related: ['crm-whatsapp', 'agentes-ia-whatsapp', 'comparar/kommo', 'comparar/wati', 'guias/mejores-crm-whatsapp-peru'],
    sources: [{ label: 'Leadsales: precios', url: 'https://leadsales.io/precios/' }, META_PRICING],
  },
  {
    slug: 'comparar/wati',
    kind: 'comparativa',
    title: 'Maya CRM vs Wati: comparación para WhatsApp Business API',
    description: 'Maya CRM y Wati comparados: precio, contactos activos, mensajes, IA, campañas, email, formularios y eventos.',
    h1: 'Maya CRM vs Wati: más allá de la bandeja de WhatsApp',
    answer: `Si solo necesitas WhatsApp por la API oficial, Wati cumple; si además quieres email marketing, formularios web, eventos, Instagram y Messenger en el mismo CRM, conviene Maya CRM, desde ${maya(recepcion)} y sin recargo a los mensajes de Meta. Wati Growth parte en US$ ${WATI.growth.usd} al mes más cargos por mensaje.`,
    updated: REVIEWED,
    sections: [
      {
        h2: 'Comparación rápida',
        table: {
          head: ['', 'Maya CRM', 'Wati'],
          rows: [
            ['Precio (pago mensual)', `${maya(recepcion)} · ${maya(clinica)}`, `Growth US$ ${WATI.growth.usd} (${WATI.growth.users} usuarios), Pro US$ ${WATI.pro.usd} (${WATI.pro.users} usuarios)`],
            ['Límite de contactos', `${recepcion.contacts} a ${clinica.contacts} contactos según plan`, `Contactos activos al mes: ${fmtNum(WATI.growth.active)} (Growth), ${fmtNum(WATI.pro.active)} (Pro)`],
            ['Mensajes de WhatsApp', 'Los cobra Meta, sin recargo de Maya', 'Cargos adicionales por mensaje según tarifa de Wati'],
            ['IA', 'Agentes con tus documentos en todos los planes', 'Créditos de IA y agentes según plan'],
            ['Email marketing', 'Sí', NV],
            ['Formularios web y eventos', 'Sí', 'Formularios dentro de WhatsApp (Flows); web y eventos: no verificado'],
            ['Instagram y Messenger', 'Sí', 'Instagram sí; Messenger: no verificado'],
            ['Antes de contratar', 'Demo en vivo por WhatsApp', 'Prueba de 7 días'],
          ],
          note: NOTE,
        },
      },
      {
        h2: '¿Cuánto cuesta Wati frente a Maya CRM según el tamaño del equipo?',
        paragraphs: [
          `Para 5 usuarios, Wati Pro cuesta ${usd(WATI.pro.usd)} al mes más cargos por mensaje, y Maya ${recepcion.name} ${usd(recepcion.usd)} con ${recepcion.users} usuarios, agente de IA y sin recargo sobre los mensajes de Meta. Wati parte más barato; con mucho volumen, sus cargos por mensaje acortan la diferencia.`,
          `Para 3 usuarios, Wati Growth cuesta ${usd(WATI.growth.usd)} y es la opción de menor precio si solo haces envíos por WhatsApp. En Maya las campañas masivas están en ${clinica.name} (${usd(clinica.usd)}). No pudimos verificar en la página de Wati el precio de usuarios adicionales, así que no calculamos su costo para 10 personas.`,
        ],
        table: {
          head: ['Usuarios', 'Wati', `Maya ${recepcion.name}`, `Maya ${clinica.name}`],
          rows: TEAMS.map((n) => [
            String(n),
            n <= WATI.growth.users ? `${usd(WATI.growth.usd)} (Growth) + mensajes` : n <= WATI.pro.users ? `${usd(WATI.pro.usd)} (Pro) + mensajes` : NV,
            mayaFor(recepcion, n),
            mayaFor(clinica, n),
          ]),
          note: `${NOTE} ${PRICING_NOTE}`,
        },
      },
      {
        h2: '¿Qué significa cobrar por contactos activos?',
        paragraphs: [
          `Wati limita cuántos contactos distintos conversan contigo en un mes: ${fmtNum(WATI.growth.active)} en Growth y ${fmtNum(WATI.pro.active)} en Pro. Maya CRM limita cuántos contactos guardas en tu base, sin contar cuántos escriben cada mes.`,
          `Los límites de contactos de Maya por plan son: ${PLAN_FACTS.map((p) => `${p.name}, ${p.contacts}`).join('; ')}. Si te quedas corto, puedes sumar más contactos sin cambiar de plan.`,
          'La diferencia importa si haces campañas grandes: en un modelo por contactos activos, un envío a toda tu base puede llevarte al límite del mes.',
        ],
      },
      {
        h2: '¿Cuánto pagas por los mensajes de WhatsApp?',
        paragraphs: [
          'En las dos plataformas pagas a Meta los mensajes de la API oficial; la diferencia es que Wati suma cargos por mensaje según su propia tarifa y Maya no añade recargo.',
          `La tarifa de lista de Meta para Perú, vigente desde el ${WA_PERU.effective}, es de ${fmtUsd(WA_PERU.marketing)} por mensaje de marketing, ${fmtUsd(WA_PERU.utility)} por mensaje de utilidad y ${fmtUsd(WA_PERU.authentication)} por mensaje de autenticación. Una campaña de 1.000 mensajes de marketing a Perú cuesta ${THOUSAND_MARKETING} con esa tarifa. El cargo adicional de Wati depende de su tabla; revísalo en su página de precios.`,
        ],
      },
      {
        h2: 'Qué tiene Maya CRM además de la bandeja de WhatsApp',
        paragraphs: [
          'Wati se centra en la API oficial de WhatsApp. Maya CRM usa la misma API y suma el resto del proceso comercial en un solo lugar:',
        ],
        items: [
          ...MAYA_EXTRAS,
          'Campañas de email en todos los planes, además de campañas masivas de WhatsApp en Clínica.',
          `Secuencias automáticas de WhatsApp y email, y reparto automático de leads entre vendedores, en todos los planes.`,
        ],
      },
      {
        h2: 'IA para responder',
        paragraphs: [
          `Los dos ofrecen IA según el plan. En Maya CRM los agentes están en todos los planes (${PLAN_FACTS.map((p) => `${p.name}, ${p.aiAgents}`).join('; ')}), responden por WhatsApp e Instagram con tus documentos y te dejan elegir el modelo: Claude, OpenAI, Gemini o DeepSeek. Un vendedor puede tomar la conversación cuando quiera.`,
        ],
      },
      {
        h2: '¿Puedo usar el mismo número de WhatsApp si me cambio de Wati?',
        paragraphs: [
          'Sí. Tu número sigue siendo tuyo: lo desconectas de la API en Wati y lo conectas en Maya CRM con el registro guiado de Meta, porque un número solo puede estar en la API desde una plataforma a la vez.',
          'Tus clientes siguen escribiendo al mismo número. Las plantillas de mensaje aprobadas por Meta pertenecen a tu cuenta de WhatsApp Business; si cambias de cuenta, tendrás que volver a enviarlas a aprobación.',
        ],
      },
      {
        h2: 'Cómo pasar de Wati a Maya CRM',
        steps: migrationSteps('Wati'),
      },
      {
        h2: 'Para quién puede convenir Wati',
        items: [
          'Si solo usas WhatsApp y no necesitas email, formularios web ni eventos.',
          'Si quieres formularios dentro de WhatsApp (Flows), que Wati ofrece según su página.',
          'Si prefieres una prueba de 7 días por tu cuenta en lugar de una demo guiada.',
        ],
      },
      {
        h2: 'Checklist antes de decidir',
        items: [
          '¿Cuántos contactos distintos te escriben al mes y cuántos tienes en tu base?',
          '¿Cuántos mensajes de marketing envías al mes y cuánto suma el cargo por mensaje?',
          '¿Necesitas email marketing, formularios o eventos en el mismo sistema?',
          '¿Atiendes también por Instagram y Messenger?',
          '¿Cuántos usuarios tendrá tu equipo en un año?',
        ],
      },
    ],
    faqs: [
      { q: '¿Wati cobra los mensajes aparte?', a: 'Su página de precios indica que se aplican cargos adicionales por mensaje según su tarifa. Maya CRM no suma recargo a lo que cobra Meta.' },
      { q: '¿Maya CRM sirve si solo quiero WhatsApp?', a: 'Sí. Puedes empezar solo con la bandeja de WhatsApp y sumar formularios, eventos o campañas cuando quieras.' },
      { q: '¿Puedo verlo antes de pagar?', a: 'Maya CRM te muestra una demo en vivo por WhatsApp antes de contratar; Wati ofrece una prueba de 7 días.' },
    ],
    related: ['crm-whatsapp', 'campanas-whatsapp', 'comparar/leadsales', 'comparar/respondio', 'bandeja-unificada', 'guias/mejores-crm-whatsapp-peru'],
    sources: [{ label: 'Wati: precios', url: 'https://www.wati.io/es/pricing/' }, META_PRICING],
  },
  {
    slug: 'comparar/respondio',
    kind: 'comparativa',
    title: 'Maya CRM vs Respond.io: precio, IA y campañas por WhatsApp',
    description: 'Maya CRM y Respond.io comparados: precio por equipo, contactos activos, IA, campañas, email marketing, formularios y eventos.',
    h1: 'Maya CRM vs Respond.io: qué conviene para vender por WhatsApp',
    answer: `Respond.io es una bandeja omnicanal fuerte, pero sus campañas, automatizaciones y agentes de IA empiezan en Growth, a US$ ${RESPONDIO.growth.usd} al mes. Maya CRM trae agentes de IA en todos los planes, email marketing, formularios y eventos desde ${maya(recepcion)}.`,
    updated: RESPONDIO_REVIEWED,
    sections: [
      {
        h2: 'Comparación rápida',
        table: {
          head: ['', 'Maya CRM', 'Respond.io'],
          rows: [
            ['Precio (pago mensual)', `${maya(recepcion)} · ${maya(clinica)}`, `Starter US$ ${RESPONDIO.starter.usd} (${RESPONDIO.starter.users} usuarios), Growth US$ ${RESPONDIO.growth.usd} (${RESPONDIO.growth.users} usuarios), Advanced US$ ${RESPONDIO.advanced.usd} (${RESPONDIO.advanced.users} usuarios)`],
            ['Límite de contactos', `${recepcion.contacts} a ${clinica.contacts} contactos guardados según plan`, `Starter sin límite de contactos activos; Growth y Advanced incluyen ${fmtNum(RESPONDIO.growth.mac)} contactos activos al mes y cobran el excedente`],
            ['Mensajes de WhatsApp', 'Los cobra Meta, sin recargo de Maya', 'Los cobra Meta, sin recargo de Respond.io'],
            ['Agentes de IA', 'En todos los planes', 'Desde Growth (Starter trae asistencia con IA, sin agentes)'],
            ['Campañas masivas y automatizaciones', `Campañas de WhatsApp en ${clinica.name}; secuencias en todos los planes`, 'Broadcasts y Workflows desde Growth'],
            ['Email marketing', 'Sí, en todos los planes', NV],
            ['Formularios web y eventos', 'Sí', NV],
            ['Canales', 'WhatsApp, Instagram, Messenger y correo', 'WhatsApp, Instagram, Facebook, TikTok, correo y llamadas, según su web'],
            ['Antes de contratar', 'Demo en vivo por WhatsApp', 'Prueba de 7 días sin tarjeta (sin broadcasts)'],
          ],
          note: RESPONDIO_NOTE,
        },
      },
      {
        h2: '¿Cuánto cuesta Respond.io frente a Maya CRM según el tamaño del equipo?',
        paragraphs: [
          `Respond.io cobra por plan con usuarios incluidos y suma usuarios adicionales: US$ ${RESPONDIO.starter.extraUser} al mes en Starter, US$ ${RESPONDIO.growth.extraUser} en Growth y US$ ${RESPONDIO.advanced.extraUser} en Advanced, con pago mensual. Con pago anual los planes bajan a US$ ${RESPONDIO.starter.annual}, US$ ${RESPONDIO.growth.annual} y US$ ${RESPONDIO.advanced.annual} al mes.`,
          `La comparación justa depende de lo que necesites. Para tener un agente de IA, en Respond.io el plan mínimo es Growth (${usd(RESPONDIO.growth.usd)}) y en Maya, ${recepcion.name} (${usd(recepcion.usd)}). Para campañas masivas, Respond.io también las trae en Growth y Maya en ${clinica.name} (${usd(clinica.usd)}). Si solo quieres la bandeja compartida, Respond.io Starter cuesta menos: ${usd(RESPONDIO.starter.usd)}.`,
        ],
        table: {
          head: ['Usuarios', 'Respond.io Starter', 'Respond.io Growth', `Maya ${recepcion.name}`, `Maya ${clinica.name}`],
          rows: TEAMS.map((n) => [
            String(n),
            usd(respondioFor(RESPONDIO.starter, n)),
            `${usd(respondioFor(RESPONDIO.growth, n))} + contactos activos sobre ${fmtNum(RESPONDIO.growth.mac)}`,
            mayaFor(recepcion, n),
            mayaFor(clinica, n),
          ]),
          note: `${RESPONDIO_NOTE} ${PRICING_NOTE}`,
        },
      },
      {
        h2: '¿Qué son los contactos activos de Respond.io y cuánto cuestan?',
        paragraphs: [
          'Respond.io llama contacto activo a toda persona con la que conversaste por chat o llamada en el mes de facturación. Growth y Advanced incluyen 1.000 al mes; si te pasas, cobra el excedente por bloques de 100 al cierre del mes.',
          `El bloque de 100 contactos activos extra cuesta US$ ${RESPONDIO.growth.mac100} en Growth y US$ ${RESPONDIO.advanced.mac100} en Advanced. Por ejemplo, un mes con 3.000 contactos activos en Growth suma 20 bloques: ${usd(20 * RESPONDIO.growth.mac100)} sobre el precio del plan. Respond.io recomienda subir de plan si el aumento es permanente.`,
          `Maya CRM no cobra por contactos activos: limita cuántos contactos guardas en tu base (${PLAN_FACTS.map((p) => `${p.name}, ${p.contacts}`).join('; ')}), sin importar cuántos te escriban cada mes. Si haces campañas grandes o recibes muchos leads de anuncios, esta diferencia pesa en la factura.`,
        ],
      },
      {
        h2: '¿Cuánto pagas por los mensajes de WhatsApp?',
        paragraphs: [
          'En las dos plataformas pagas a Meta los mensajes de la API oficial, y ninguna suma recargo propio: Respond.io lo indica en su calculadora de precios de WhatsApp y Maya CRM tampoco añade margen.',
          `La tarifa de lista de Meta para Perú, vigente desde el ${WA_PERU.effective}, es de ${fmtUsd(WA_PERU.marketing)} por mensaje de marketing, ${fmtUsd(WA_PERU.utility)} por mensaje de utilidad y ${fmtUsd(WA_PERU.authentication)} por mensaje de autenticación. Una campaña de 1.000 mensajes de marketing a Perú cuesta ${THOUSAND_MARKETING} con esa tarifa, en cualquiera de las dos.`,
        ],
      },
      {
        h2: '¿Qué IA trae cada uno?',
        paragraphs: [
          'Respond.io incluye en Starter herramientas de IA para ayudar al agente humano (redactar y mejorar respuestas). Los agentes de IA que responden solos llegan desde Growth, y todos los planes consumen créditos de IA: 5.000 en Starter y desde 10.000 en Growth, con excedente de US$ 15 por cada 1.000 créditos.',
          `En Maya CRM los agentes de IA están en todos los planes (${PLAN_FACTS.map((p) => `${p.name}, ${p.aiAgents}`).join('; ')}). Responden por WhatsApp e Instagram con tus documentos PDF, y eliges el modelo: Claude, OpenAI, Gemini o DeepSeek. Un vendedor puede tomar la conversación cuando quiera.`,
        ],
      },
      {
        h2: 'Qué tiene Maya CRM además de la bandeja',
        paragraphs: [
          'Respond.io se centra en la bandeja omnicanal, las automatizaciones y las llamadas. Maya CRM cubre también la parte de marketing y el seguimiento comercial en el mismo lugar:',
        ],
        items: [
          ...MAYA_EXTRAS,
          'Campañas de email en todos los planes, además de campañas masivas de WhatsApp en Clínica.',
          `Secuencias automáticas de WhatsApp y email, y reparto automático de leads entre vendedores, en todos los planes.`,
          'Precios en dólares o en soles y atención en español.',
        ],
      },
      {
        h2: '¿Puedo usar el mismo número de WhatsApp si me cambio de Respond.io?',
        paragraphs: [
          'Sí. El número es tuyo: lo desconectas de la API en Respond.io y lo conectas en Maya CRM con el registro guiado de Meta, porque un número solo puede estar en la API desde una plataforma a la vez.',
          'Tus clientes siguen escribiendo al mismo número. Las plantillas aprobadas por Meta pertenecen a tu cuenta de WhatsApp Business; si cambias de cuenta, tendrás que enviarlas otra vez a aprobación.',
        ],
      },
      {
        h2: 'Cómo pasar de Respond.io a Maya CRM',
        steps: migrationSteps('Respond.io'),
      },
      {
        h2: 'Para quién puede convenir Respond.io',
        items: [
          'Si atiendes por TikTok o necesitas llamadas y agentes de IA de voz dentro de la misma bandeja.',
          'Si tu equipo es grande y necesita varios espacios de trabajo, SSO o webhooks avanzados (plan Advanced).',
          'Si solo quieres una bandeja compartida sin campañas: Starter no limita los contactos activos.',
        ],
      },
      {
        h2: 'Checklist antes de decidir',
        items: [
          '¿Cuántas personas distintas te escriben al mes? En Growth y Advanced cada bloque de 100 sobre 1.000 se paga aparte.',
          '¿Necesitas campañas masivas y automatizaciones desde el primer mes?',
          '¿Quieres que un agente de IA responda solo o te basta con ayuda para redactar?',
          '¿Necesitas email marketing, formularios web o eventos en el mismo sistema?',
          '¿Cuántos usuarios tendrá tu equipo en un año y cuánto suma cada usuario adicional?',
        ],
      },
    ],
    faqs: [
      { q: '¿Respond.io cobra recargo sobre los mensajes de WhatsApp?', a: 'No. Según su web, solo pagas lo que cobra Meta. Maya CRM tampoco suma recargo.' },
      { q: '¿Respond.io tiene agentes de IA en todos los planes?', a: 'No. Los agentes de IA están desde Growth; Starter trae herramientas de IA para ayudar al agente humano. En Maya CRM los agentes están en todos los planes.' },
      { q: '¿Qué pasa si paso los 1.000 contactos activos en Respond.io?', a: `En Growth y Advanced se cobra el excedente por bloques de 100: US$ ${RESPONDIO.growth.mac100} en Growth y US$ ${RESPONDIO.advanced.mac100} en Advanced, al cierre del mes.` },
      { q: '¿Puedo verlo antes de pagar?', a: 'Maya CRM te muestra una demo en vivo por WhatsApp antes de contratar; Respond.io ofrece una prueba de 7 días sin tarjeta, sin broadcasts.' },
    ],
    related: ['crm-whatsapp', 'agentes-ia-whatsapp', 'comparar/wati', 'comparar/kommo', 'guias/mejores-crm-whatsapp-peru'],
    sources: [
      { label: 'Respond.io: precios', url: 'https://respond.io/pricing' },
      { label: 'Respond.io: calculadora de precios de WhatsApp', url: 'https://respond.io/whatsapp-pricing-calculator' },
      META_PRICING,
    ],
  },
];
