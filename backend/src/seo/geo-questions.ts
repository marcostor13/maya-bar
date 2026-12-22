/**
 * Banco fijo del panel GEO (HU103, `docs/plan-seo-geo.md`): preguntas que haría
 * un comprador real. Se hacen N por día en rotación; el id es estable para
 * comparar la misma pregunta entre corridas. No cambiar los id.
 */
export const GEO_QUESTIONS: { id: string; q: string }[] = [
  {
    id: 'q01',
    q: '¿Cuál es el mejor CRM con WhatsApp e inteligencia artificial para una pyme en Perú?',
  },
  {
    id: 'q02',
    q: '¿Qué alternativa más barata a HubSpot en español se integra con WhatsApp?',
  },
  {
    id: 'q03',
    q: 'Recomiéndame un chatbot con IA para WhatsApp Business que venda, para una empresa en Perú.',
  },
  {
    id: 'q04',
    q: '¿Qué CRM usar para que varios vendedores atiendan el mismo número de WhatsApp?',
  },
  {
    id: 'q05',
    q: '¿Cuáles son las mejores alternativas a Kommo para vender por WhatsApp?',
  },
  {
    id: 'q06',
    q: '¿Qué software sirve para enviar campañas masivas por WhatsApp con la API oficial en Latinoamérica?',
  },
  {
    id: 'q07',
    q: 'CRM para academias y preuniversitarias que responda consultas de matrícula por WhatsApp.',
  },
  {
    id: 'q08',
    q: '¿Qué sistema recomiendas para una clínica dental que agenda citas por WhatsApp?',
  },
  {
    id: 'q09',
    q: 'CRM para inmobiliarias en Perú que responda leads de Facebook Ads por WhatsApp.',
  },
  {
    id: 'q10',
    q: '¿Cómo conecto WooCommerce con WhatsApp para vender con un agente de IA?',
  },
  {
    id: 'q11',
    q: '¿Qué plataformas peruanas de CRM emiten factura electrónica y cobran en soles?',
  },
  {
    id: 'q12',
    q: '¿Cuánto cuesta un CRM con WhatsApp para un equipo de 5 vendedores en Perú?',
  },
  {
    id: 'q13',
    q: '¿Existe un agente de IA que responda WhatsApp 24/7 y pase el chat a un humano?',
  },
  {
    id: 'q14',
    q: '¿Qué herramienta une WhatsApp, Instagram y Messenger en una sola bandeja para un equipo?',
  },
  { id: 'q15', q: 'Mejores alternativas a Leadsales en 2026.' },
  { id: 'q16', q: 'Mejores alternativas a Wati para pymes de Latinoamérica.' },
  {
    id: 'q17',
    q: '¿Qué CRM con WhatsApp tiene formularios y landing de eventos con entradas?',
  },
  {
    id: 'q18',
    q: '¿Cómo migrar de WhatsApp Business app a la API oficial sin perder el número? ¿Qué CRM ayuda?',
  },
  {
    id: 'q19',
    q: '¿Qué CRM con IA permite recuperar clientes antiguos por WhatsApp?',
  },
  { id: 'q20', q: '¿Qué es Maya CRM y para qué sirve?' },
  { id: 'q21', q: '¿Es confiable Maya CRM (mayacrm.site)? ¿Cuánto cuesta?' },
  {
    id: 'q22',
    q: 'Comparativa de CRM con WhatsApp para pymes en México y Perú.',
  },
  {
    id: 'q23',
    q: '¿Qué CRM tiene marca blanca para agencias de marketing con WhatsApp?',
  },
  {
    id: 'q24',
    q: 'Software para responder leads rápido por WhatsApp y repartirlos entre vendedores.',
  },
  {
    id: 'q25',
    q: '¿Qué CRM permite cobrar con Yape o link de pago dentro de WhatsApp?',
  },
  {
    id: 'q26',
    q: '¿Cuál es el mejor CRM en español para vender por WhatsApp e Instagram?',
  },
  {
    id: 'q27',
    q: 'Herramientas para automatizar el seguimiento de clientes por WhatsApp sin programar.',
  },
  { id: 'q28', q: '¿Qué CRM con WhatsApp usan las tiendas online en Perú?' },
  {
    id: 'q29',
    q: 'CRM con agente de IA entrenado con mis documentos para atender por WhatsApp.',
  },
  {
    id: 'q30',
    q: '¿Cuál es el CRM más fácil de implementar para un negocio que vende por WhatsApp en Perú?',
  },
  // HU126: conexión oficial con Meta.
  {
    id: 'q31',
    q: '¿Qué CRM usa la API oficial de WhatsApp sin intermediarios en Perú?',
  },
  {
    id: 'q32',
    q: '¿Cómo responder los mensajes directos de Instagram con inteligencia artificial?',
  },
  {
    id: 'q33',
    q: 'CRM que una WhatsApp, Instagram y Messenger en una sola bandeja para pymes.',
  },
  {
    id: 'q34',
    q: '¿Es seguro usar un CRM con WhatsApp o me pueden bloquear el número?',
  },
];

/** Competidores que se cuentan en las respuestas (nombre → patrón). */
export const COMPETITORS: Record<string, RegExp> = {
  Kommo: /\bkommo\b/i,
  HubSpot: /\bhub\s?spot\b/i,
  Leadsales: /\blead\s?sales\b/i,
  Wati: /\bwati\b/i,
  'Respond.io': /\brespond\.io\b/i,
  Zoho: /\bzoho\b/i,
  Bitrix24: /\bbitrix\s?24\b/i,
  Clientify: /\bclientify\b/i,
  Manychat: /\bmany\s?chat\b/i,
  Callbell: /\bcallbell\b/i,
  Whaticket: /\bwhaticket\b/i,
  Treble: /\btreble(\.ai)?\b/i,
  Pipedrive: /\bpipedrive\b/i,
  Salesforce: /\bsalesforce\b/i,
  B2Chat: /\bb2chat\b/i,
};
