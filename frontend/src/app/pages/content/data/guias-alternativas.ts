import { ContentPage } from '../content.model';
import { COMPETITORS as C, COMPETITORS_REVIEWED, EXTRA_USER_USD, PLAN_FACTS, PlanFact, WA_PERU, fmtNum } from '../facts';
import { KOMMO, LEADSALES, MAYA_EXTRAS, RESPONDIO, RESPONDIO_NOTE, WATI } from './comparativas';

/**
 * Guías «alternativas a…» para las preguntas del panel GEO (q3 y q4 de
 * `backend/src/seo/geo-questions.ts`) en las que Maya CRM no aparecía. Los
 * datos de la competencia son los mismos que las comparativas, con su fecha de
 * revisión; lo que no se pudo verificar no se publica.
 */
const PUBLISHED = '2026-12-22';
const [recepcion, clinica] = PLAN_FACTS;
const maya = (p: PlanFact) => `US$ ${p.usd} (S/ ${p.pen}) al mes con ${p.users} usuarios`;
const usd = (v: number) => `US$ ${fmtNum(v)}`;
const REVIEWED_LONG = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
  new Date(`${COMPETITORS_REVIEWED}T00:00:00Z`),
);
const REVIEW_NOTE = `Datos de la competencia tomados de sus páginas oficiales el ${REVIEWED_LONG}. Los precios cambian; confírmalos en su web antes de decidir.`;
const META_PRICING = { label: 'Meta: precios de WhatsApp Business Platform', url: WA_PERU.source };
const extra = (p: PlanFact, n: number) => Math.max(0, n - Number(p.users));
const mayaFor = (p: PlanFact, n: number) => {
  const e = extra(p, n);
  return `${usd(p.usd + e * EXTRA_USER_USD)} (${p.name}${e ? ` + ${e} usuario${e === 1 ? '' : 's'} adicional${e === 1 ? '' : 'es'}` : ''})`;
};
const respondio = (p: { usd: number; users: number; extraUser: number }, n: number) => usd(p.usd + Math.max(0, n - p.users) * p.extraUser);

const SWITCH_STEPS = (from: string) => [
  `Exporta tus contactos de ${from} a CSV o Excel, con nombre, teléfono, email y etiquetas.`,
  'Crea tu cuenta en Maya CRM e importa el archivo; Maya controla los duplicados por teléfono y por email.',
  'Arma las etapas de tu embudo (Maya trae unas por defecto que puedes cambiar).',
  `Desconecta tu número de la API en ${from} y conéctalo en Maya CRM con el registro guiado de Meta: un número solo puede estar en la API desde una plataforma a la vez.`,
  'Crea tu agente de IA, súbele tus documentos y pruébalo antes de activarlo en el número.',
  'Invita a tu equipo y revisa durante la primera semana que cada conversación tenga responsable.',
];

export const ALTERNATIVES_GUIDE_PAGES: ContentPage[] = [
  {
    slug: 'guias/alternativas-leadsales',
    kind: 'guia',
    title: 'Mejores alternativas a Leadsales en 2026 (con precios)',
    description: 'Maya CRM, Kommo, Wati, Respond.io y HubSpot frente a Leadsales: precio, API oficial de WhatsApp, IA incluida o aparte y cuándo conviene cada uno.',
    h1: 'Mejores alternativas a Leadsales en 2026',
    answer: `Las principales alternativas a Leadsales son Maya CRM, Kommo, Wati, Respond.io y HubSpot. Leadsales parte en US$ ${LEADSALES.basico.usd} al mes con WhatsApp vía web y cobra la IA aparte; Maya CRM usa la API oficial en todos los planes e incluye agentes de IA desde ${maya(recepcion)}.`,
    updated: PUBLISHED,
    published: PUBLISHED,
    sections: [
      {
        h2: '¿Por qué buscar una alternativa a Leadsales?',
        paragraphs: [
          'Leadsales es un CRM de WhatsApp conocido en México y el resto de Latinoamérica, con embudo visual y bandeja compartida. Los equipos que buscan una alternativa suelen hacerlo por tres motivos, que conviene confirmar con tu propia cuenta antes de cambiar:',
        ],
        items: [
          `El plan Básico (US$ ${LEADSALES.basico.usd} al mes, ${LEADSALES.basico.users} usuarios) conecta WhatsApp por la vía web; la API oficial de Meta llega en los planes superiores.`,
          `El agente de IA se cobra aparte: desde US$ ${LEADSALES.ai} al mes según su página de precios.`,
          'Algunos equipos necesitan en el mismo lugar formularios web, páginas de eventos con registro o email marketing, y no solo el chat.',
        ],
      },
      {
        h2: 'Las alternativas a Leadsales, comparadas',
        table: {
          head: ['CRM', 'Precio de entrada', 'WhatsApp', 'IA', 'Conviene si…'],
          rows: [
            ['Maya CRM', maya(recepcion), 'API oficial en todos los planes', 'Agentes de IA incluidos en todos los planes', 'Quieres API oficial, IA, formularios, eventos y email en un precio por equipo, sin permanencia'],
            [C.kommo.name, C.kommo.price, C.kommo.whatsapp, 'Según plan', 'Tu equipo es estable y no te pesa pagar por usuario y por 6 meses'],
            [C.wati.name, C.wati.price, C.wati.whatsapp, 'Créditos de IA y agentes según plan', 'Lo principal son los envíos masivos por la API'],
            ['Respond.io', `Starter US$ ${RESPONDIO.starter.usd} al mes (${RESPONDIO.starter.users} usuarios)`, 'API oficial', `Agentes de IA desde Growth (US$ ${RESPONDIO.growth.usd} al mes)`, 'Atiendes muchos canales y equipos grandes de soporte'],
            [C.hubspot.name, C.hubspot.price, C.hubspot.whatsapp, 'Según hub y plan', 'Tu venta es sobre todo por email y web y ya usas su ecosistema'],
          ],
          note: `${REVIEW_NOTE} Respond.io: ${RESPONDIO_NOTE}`,
        },
      },
      {
        h2: '¿Cuánto pagarías en Leadsales y en Maya CRM según el equipo?',
        paragraphs: [
          'El costo real depende de dos cosas: cuántas personas atienden el WhatsApp y si quieres que un agente de IA responda fuera de horario. En Leadsales la IA es un extra; en Maya CRM viene en todos los planes. En ambos casos, Meta cobra aparte los mensajes de WhatsApp según su tarifa.',
        ],
        table: {
          head: ['Escenario', 'Leadsales', 'Maya CRM'],
          rows: [
            ['3 usuarios, sin IA', `${usd(LEADSALES.basico.usd)} (Básico, WhatsApp vía web)`, mayaFor(recepcion, 3)],
            ['3 usuarios, con IA', `${usd(LEADSALES.basico.usd + LEADSALES.ai)} (Básico + agente de IA)`, mayaFor(recepcion, 3)],
            ['4 usuarios, con campañas', `${usd(LEADSALES.profesional.usd)} (Profesional)`, mayaFor(clinica, 4)],
            ['4 usuarios, con campañas e IA', `${usd(LEADSALES.profesional.usd + LEADSALES.ai)} (Profesional + agente de IA)`, mayaFor(clinica, 4)],
          ],
          note: `${REVIEW_NOTE} Precios de Maya CRM sin IGV, por equipo y mes a mes.`,
        },
      },
      {
        h2: '¿Qué cambia entre WhatsApp vía web y la API oficial?',
        paragraphs: [
          'La conexión vía web replica la sesión de WhatsApp Web: es rápida de activar, pero depende de que la sesión siga abierta y no permite plantillas aprobadas por Meta ni campañas oficiales. La API oficial (WhatsApp Business Platform) es la vía que Meta ofrece a las empresas: permite que varios vendedores atiendan el mismo número desde el CRM, enviar plantillas aprobadas fuera de la ventana de 24 horas y hacer campañas sin arriesgar el número por envíos no autorizados.',
          'Si vendes con más de una persona o planeas campañas, la API oficial es la opción estable. Por eso conviene revisar desde qué plan la incluye cada alternativa, no solo el precio de entrada.',
        ],
      },
      {
        h2: '¿Cómo se pagan los mensajes de WhatsApp en cada alternativa?',
        paragraphs: [
          'Con la API oficial, Meta cobra cada plantilla de marketing, utilidad o autenticación que se entrega, según el país del destinatario; las respuestas dentro de la ventana de atención no se cobran. Lo que cambia entre plataformas es cómo te llega ese cobro: algunas lo pasan tal cual, otras usan un saldo prepagado y otras suman un cargo propio por mensaje.',
          'En Maya CRM los mensajes los cobra Meta directo a tu cuenta, sin recargo. Leadsales usa un saldo prepagado que incluye un monto al mes según el plan, y Wati indica cargos adicionales por mensaje según su tarifa. Antes de decidir, calcula cuántas plantillas envías al mes y suma ese costo al precio del plan.',
        ],
      },
      {
        h2: 'Qué trae Maya CRM además del chat',
        items: [...MAYA_EXTRAS],
      },
      {
        h2: 'Cómo elegir entre las alternativas',
        items: [
          'Si tu prioridad es pagar poco con IA incluida y la API oficial desde el primer plan: Maya CRM.',
          `Si tu equipo es pequeño y estable y ya conoces Kommo: Kommo Base, desde US$ ${KOMMO.base} por usuario al mes con 6 meses mínimos.`,
          `Si lo que más haces son envíos masivos por la API: Wati, desde US$ ${WATI.growth.usd} al mes (Growth, ${WATI.growth.users} usuarios, ${fmtNum(WATI.growth.active)} contactos activos), más cargos por mensaje.`,
          `Si atiendes muchos canales con un equipo grande: Respond.io, con agentes de IA y campañas desde Growth (US$ ${RESPONDIO.growth.usd} al mes).`,
          'Si vendes sobre todo por email y web y ya tienes HubSpot: HubSpot, sabiendo que WhatsApp llega desde Marketing Hub o Service Hub Professional.',
        ],
      },
      {
        h2: 'Cómo pasar de Leadsales a Maya CRM',
        steps: SWITCH_STEPS('Leadsales'),
      },
      {
        h2: '¿Cuándo conviene quedarse en Leadsales?',
        paragraphs: [
          'Quedarse tiene sentido si tu equipo ya trabaja cómodo, no necesitas IA ni campañas y el plan Básico con WhatsApp vía web te alcanza: cambiar de CRM cuesta horas de configuración y capacitación. Si el equipo crece, si quieres que la IA conteste fuera de horario sin pagar un extra o si necesitas formularios, eventos y email en el mismo lugar, vale la pena pedir una demo y comparar con tus números reales antes de renovar.',
        ],
      },
    ],
    faqs: [
      { q: '¿Cuál es la alternativa más barata a Leadsales?', a: `Por precio de entrada, Wati (US$ ${WATI.growth.usd} al mes con ${WATI.growth.users} usuarios, más cargos por mensaje) o Kommo si son pocos usuarios. Si quieres un agente de IA, Leadsales Básico con su extra suma US$ ${LEADSALES.basico.usd + LEADSALES.ai} y Maya CRM lo incluye desde ${maya(recepcion)}.` },
      { q: '¿Qué alternativa a Leadsales incluye IA sin costo extra?', a: 'Maya CRM incluye agentes de IA en todos sus planes. En Leadsales el agente de IA se cobra aparte; en Respond.io los agentes empiezan en el plan Growth.' },
      { q: '¿Puedo llevarme mi número de WhatsApp?', a: 'Sí. Un número solo puede estar en la API oficial desde una plataforma a la vez: primero lo desconectas de Leadsales y luego lo conectas en Maya CRM.' },
      { q: '¿Pierdo mis contactos al cambiar de Leadsales?', a: 'No, si los exportas a CSV o Excel y los importas en el nuevo CRM. El historial de chats anterior se queda en Leadsales.' },
    ],
    related: ['comparar/leadsales', 'guias/alternativas-kommo', 'guias/mejores-crm-whatsapp-peru', 'agentes-ia-whatsapp'],
    sources: [
      { label: 'Leadsales: precios', url: C.leadsales.url },
      { label: 'Kommo: precios', url: C.kommo.url },
      { label: 'Wati: precios', url: C.wati.url },
      { label: 'Respond.io: precios', url: 'https://respond.io/pricing' },
      { label: 'HubSpot: CRM Starter', url: C.hubspot.url },
      META_PRICING,
    ],
  },
  {
    slug: 'guias/alternativas-wati',
    kind: 'guia',
    title: 'Alternativas a Wati para pymes de Latinoamérica (2026)',
    description: 'Maya CRM, Respond.io, Kommo y Leadsales frente a Wati: precio, contactos activos, cargos por mensaje, IA, email, formularios y eventos.',
    h1: 'Alternativas a Wati para pymes de Latinoamérica',
    answer: `Las alternativas a Wati más usadas por pymes latinoamericanas son Maya CRM, Respond.io, Kommo y Leadsales. Wati Growth cuesta US$ ${WATI.growth.usd} al mes más cargos por mensaje; Maya CRM parte en ${maya(recepcion)}, sin recargo a los mensajes de Meta y con IA, email, formularios y eventos.`,
    updated: PUBLISHED,
    published: PUBLISHED,
    sections: [
      {
        h2: '¿Por qué una pyme busca una alternativa a Wati?',
        paragraphs: [
          'Wati es una plataforma sólida para la API oficial de WhatsApp, centrada en envíos masivos y en la bandeja del equipo. Las pymes de Latinoamérica que comparan otras opciones suelen hacerlo por estas razones:',
        ],
        items: [
          `El precio depende de los contactos activos al mes: Growth incluye ${fmtNum(WATI.growth.active)} y Pro ${fmtNum(WATI.pro.active)}.`,
          'Su página de precios indica cargos adicionales por mensaje según su tarifa, aparte de lo que cobra Meta.',
          'Quieren en el mismo CRM email marketing, formularios web y páginas de eventos con registro, además de WhatsApp.',
          'Buscan facturación y soporte en español con precios en soles o dólares.',
        ],
      },
      {
        h2: 'Las alternativas a Wati, comparadas',
        table: {
          head: ['CRM', 'Precio de entrada', 'Mensajes de WhatsApp', 'Además de WhatsApp', 'Conviene si…'],
          rows: [
            ['Maya CRM', maya(recepcion), 'Los cobra Meta, sin recargo de Maya', 'Instagram, Messenger, correo, email marketing, formularios, eventos y agentes de IA', 'Quieres todo el embudo en un lugar con precio por equipo'],
            ['Respond.io', `Starter US$ ${RESPONDIO.starter.usd} al mes (${RESPONDIO.starter.users} usuarios)`, 'Los cobra Meta, sin recargo de Respond.io', 'Muchos canales; campañas y agentes de IA desde Growth', 'Tienes un equipo grande de soporte omnicanal'],
            [C.kommo.name, C.kommo.price, 'Según tarifa de Meta', 'Embudo de ventas y automatizaciones', 'Vendes con un equipo estable y te sirve el pago semestral'],
            [C.leadsales.name, C.leadsales.price, 'Saldo prepagado según plan', 'Embudo visual; IA como extra', 'Buscas un CRM de WhatsApp sencillo por cuenta'],
            [C.wati.name, `Growth US$ ${WATI.growth.usd} (${WATI.growth.users} usuarios), Pro US$ ${WATI.pro.usd} (${WATI.pro.users} usuarios)`, 'Cargos adicionales por mensaje según tarifa de Wati', 'Instagram; formularios dentro de WhatsApp (Flows)', 'Lo principal son los envíos masivos por la API'],
          ],
          note: `${REVIEW_NOTE} Respond.io: ${RESPONDIO_NOTE}`,
        },
      },
      {
        h2: '¿Cuánto cuesta cada opción según el tamaño del equipo?',
        paragraphs: [
          'La tabla compara el precio mensual de lista por número de usuarios. No incluye los mensajes de WhatsApp, que Meta cobra aparte en todos los casos (y Wati suma su propio cargo por mensaje).',
        ],
        table: {
          head: ['Usuarios', 'Wati', 'Respond.io', 'Maya CRM'],
          rows: [
            ['3', `${usd(WATI.growth.usd)} (Growth)`, `${respondio(RESPONDIO.starter, 3)} (Starter)`, mayaFor(recepcion, 3)],
            ['5', `${usd(WATI.pro.usd)} (Pro)`, `${respondio(RESPONDIO.starter, 5)} (Starter)`, mayaFor(recepcion, 5)],
            ['10', 'No verificado', `${respondio(RESPONDIO.growth, 10)} (Growth)`, `${mayaFor(recepcion, 10)} o ${mayaFor(clinica, 10)}`],
          ],
          note: `${REVIEW_NOTE} Precios de Maya CRM sin IGV, por equipo y mes a mes.`,
        },
      },
      {
        h2: '¿Qué significa pagar por contactos activos?',
        paragraphs: [
          'Un contacto activo es una persona con la que tu cuenta intercambia mensajes en el mes. Si haces una campaña grande o entran muchos leads por anuncios, puedes pasar el límite del plan y tener que subir de plan o pagar el excedente. Con un límite de contactos guardados, como en Maya CRM, el costo no cambia por un mes de mucha actividad: sabes cuánto pagarás aunque la campaña funcione mejor de lo esperado.',
        ],
      },
      {
        h2: '¿Qué IA trae cada alternativa?',
        paragraphs: [
          'Casi todas las plataformas hablan de IA, pero no significa lo mismo en cada una. En Wati la IA funciona con créditos y agentes según el plan. En Respond.io, el plan Starter trae asistencia con IA para redactar y los agentes que responden solos empiezan en Growth. En Leadsales el agente de IA es un complemento de pago aparte.',
          'En Maya CRM los agentes de IA vienen en todos los planes: responden con la información de tus documentos PDF, eliges el modelo (Claude, OpenAI, Gemini o DeepSeek) y pasan la conversación a una persona cuando hace falta. Antes de activarlos en tu número puedes probarlos con preguntas reales desde el panel.',
        ],
      },
      {
        h2: 'Checklist antes de decidir',
        items: [
          'Cuenta cuántas personas atenderán el WhatsApp hoy y dentro de seis meses.',
          'Estima cuántas plantillas de marketing envías al mes y suma lo que cobra Meta (y el cargo por mensaje de la plataforma, si lo hay).',
          'Revisa si necesitas Instagram, Messenger o correo en la misma bandeja.',
          'Confirma si quieres formularios web, eventos con registro o email marketing en el mismo CRM.',
          'Pide una demo con tus propios casos y prueba el agente de IA con preguntas reales de tus clientes.',
          'Verifica que puedas exportar tus contactos cuando quieras, sin depender del proveedor.',
        ],
      },
      {
        h2: 'Qué trae Maya CRM además de la bandeja de WhatsApp',
        items: [...MAYA_EXTRAS],
      },
      {
        h2: 'Cómo elegir la alternativa correcta',
        items: [
          'Si quieres WhatsApp, Instagram, Messenger, email, formularios y eventos en un solo lugar, con IA incluida: Maya CRM.',
          'Si atiendes muchos canales con un equipo grande de soporte y te sirve el cobro por contactos activos: Respond.io.',
          'Si tu proceso es un embudo de ventas clásico y tu equipo es estable: Kommo.',
          'Si buscas un CRM de WhatsApp sencillo y no necesitas IA: Leadsales.',
          'Si lo que más haces son envíos masivos por la API y no necesitas más: quedarte en Wati puede ser lo más simple.',
        ],
      },
      {
        h2: 'Cómo pasar de Wati a Maya CRM',
        steps: SWITCH_STEPS('Wati'),
      },
      {
        h2: '¿Mis plantillas aprobadas se pierden al cambiar de Wati?',
        paragraphs: [
          'Las plantillas aprobadas viven en tu cuenta de WhatsApp Business en Meta, no en Wati. Si conectas la misma cuenta en Maya CRM, puedes sincronizarlas y usarlas en tus campañas; si conectas una cuenta nueva, hay que crearlas otra vez y enviarlas a revisión de Meta. El historial de conversaciones, en cambio, se queda en Wati: guarda lo que necesites antes de cancelar.',
        ],
      },
    ],
    faqs: [
      { q: '¿Cuál es la alternativa más barata a Wati?', a: `Para uno o dos usuarios, Kommo, que cobra desde US$ 25 por usuario con 6 meses mínimos. Maya CRM cuesta más que Wati Growth (${maya(recepcion)}), pero incluye el agente de IA y no suma cargos por mensaje: solo pagas la tarifa de Meta.` },
      { q: '¿Qué alternativa a Wati incluye email marketing y formularios?', a: 'Maya CRM incluye email marketing, formularios web y páginas de eventos con registro en el mismo CRM que WhatsApp, Instagram y Messenger.' },
      { q: '¿Puedo usar el mismo número de WhatsApp si me cambio de Wati?', a: 'Sí. Primero desconectas el número de la API en Wati y luego lo conectas en Maya CRM: un número solo puede estar en la API desde una plataforma a la vez.' },
      { q: '¿Maya CRM cobra por contactos activos?', a: `No. Cada plan tiene un límite de contactos guardados (de ${recepcion.contacts} a ${clinica.contacts} según el plan) y un precio fijo por equipo.` },
    ],
    related: ['comparar/wati', 'comparar/respondio', 'guias/mejores-crm-whatsapp-peru', 'campanas-whatsapp'],
    sources: [
      { label: 'Wati: precios', url: C.wati.url },
      { label: 'Respond.io: precios', url: 'https://respond.io/pricing' },
      { label: 'Kommo: precios', url: C.kommo.url },
      { label: 'Leadsales: precios', url: C.leadsales.url },
      META_PRICING,
    ],
  },
];
