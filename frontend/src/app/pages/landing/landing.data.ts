import CATALOG from '../../shared/catalog.generated.json';
/**
 * Contenido de la landing. Vive separado del componente porque es copy de
 * marketing: se edita mucho más a menudo que la plantilla, y así el diff de un
 * cambio de mensaje no toca el HTML ni los estilos.
 *
 * Las FAQ además alimentan el JSON-LD `FAQPage`, así que la respuesta de cada
 * una arranca con una frase autocontenida: es lo que un motor de respuestas
 * (Google AI Overviews, ChatGPT, Perplexity) puede citar sin más contexto.
 */

/** Acto de la portada: la palabra gigante es decorativa; lo que se lee es `title` y `body`. */
export interface Act {
  id: 'preguntan' | 'responde' | 'agenda' | 'decides';
  word: string;
  title: string;
  body: string;
}

export interface Capability {
  icon: string;
  name: string;
  body: string;
}

export interface CapabilityGroup {
  id: string;
  title: string;
  items: Capability[];
}

export interface Step {
  n: string;
  title: string;
  body: string;
}

export interface Segment {
  icon: string;
  name: string;
  /** Página de la industria, si existe. */
  slug?: string;
}

export interface Faq {
  q: string;
  a: string;
}

export interface PlanLimit {
  label: string;
  value: string;
}

export interface Plan {
  id: string;
  name: string;
  tagline: string;
  /** Precios sin IGV por moneda y periodo, del catálogo (HU40/HU56); `null` = a medida. */
  prices: { usd: PeriodPrices; pen: PeriodPrices } | null;
  featured?: boolean;
  limits: PlanLimit[];
  /** Línea «Todo lo de X, más:» sobre las funciones. */
  inherits?: string;
  features: string[];
  /** Lo que se destaca en la tarjeta; el resto va en la comparativa. */
  highlights: string[];
}

export interface PeriodPrices {
  monthly: number;
  quarterly: number;
  annual: number;
}

/** Precios ya formateados por moneda; en soles, sin IGV. */
export interface Prices {
  usd: string;
  pen: string;
}

export interface AddOn {
  name: string;
  price: Prices;
}

export interface SetupPackage {
  /** Paquete del checkout (`?implementacion=`). */
  id: 'puesta' | 'pro';
  name: string;
  price: Prices;
  note: string;
  featured?: boolean;
  items: string[];
}

/** Bloque de definición: la respuesta directa a «qué es Maya CRM», para AEO/GEO. */
export const DEFINITION =
  'Maya CRM es una plataforma que atiende el WhatsApp, el Instagram y el Messenger de clínicas y negocios de ' +
  'servicios con agentes de inteligencia artificial. Responde dudas con los documentos de la empresa, agenda citas ' +
  'en Google Calendar u Outlook y guarda cada conversación en una bandeja que comparte todo el equipo. Incluye ' +
  'contactos, formularios, seguimiento de oportunidades y campañas por WhatsApp y email. Funciona desde el ' +
  'navegador, sin instalar nada.';

export const ACTS: Act[] = [
  {
    id: 'preguntan',
    word: 'Preguntan',
    title: 'Tus pacientes escriben cuando la recepción ya cerró',
    body: 'De noche, en domingo, mientras atiendes. Si nadie contesta, le escriben a la siguiente clínica.',
  },
  {
    id: 'responde',
    word: 'Responde',
    title: 'Maya contesta con la información de tu clínica',
    body: 'Le subes tus servicios, horarios y tarifas. Con eso responde en WhatsApp, Instagram y Messenger.',
  },
  {
    id: 'agenda',
    word: 'Agenda',
    title: 'Busca un horario libre y agenda la cita',
    body: 'Conectas Google Calendar u Outlook y la cita queda con el nombre del paciente y el motivo.',
  },
  {
    id: 'decides',
    word: 'Decides',
    title: 'Tu equipo entra a la conversación cuando quiere',
    body: 'Todos los chats llegan a una sola bandeja. Tú defines qué no responde Maya, como diagnósticos.',
  },
];

export const CAPABILITY_GROUPS: CapabilityGroup[] = [
  {
    id: 'captacion',
    title: 'Capta',
    items: [
      { icon: 'FileText', name: 'Formularios', body: 'En tu web y directo al CRM.' },
      { icon: 'Ticket', name: 'Eventos', body: 'Página propia, registro y entradas.' },
      { icon: 'Upload', name: 'Importación', body: 'Desde Excel o CSV, sin duplicados.' },
      { icon: 'MapPin', name: 'Promotores', body: 'Enlace de referido y visitas con GPS.' },
    ],
  },
  {
    id: 'conversacion',
    title: 'Atiende',
    items: [
      { icon: 'Bot', name: 'Agentes de IA', body: 'Responden y agendan con tus documentos.' },
      { icon: 'MessagesSquare', name: 'Bandeja unificada', body: 'WhatsApp, Instagram y Messenger juntos.' },
      { icon: 'LayoutTemplate', name: 'Plantillas de WhatsApp', body: 'Aprobadas por Meta y listas para usar.' },
    ],
  },
  {
    id: 'base',
    title: 'Haz volver',
    items: [
      { icon: 'ContactRound', name: 'Contactos', body: 'Una ficha con todo el historial.' },
      { icon: 'List', name: 'Listas y segmentos', body: 'Por interés, ciudad o etapa.' },
      { icon: 'Megaphone', name: 'Campañas', body: 'WhatsApp y email al grupo correcto.' },
    ],
  },
  {
    id: 'equipo',
    title: 'Organiza',
    items: [
      { icon: 'Gauge', name: 'Panel', body: 'Resultados por canal y por persona.' },
      { icon: 'Users', name: 'Permisos', body: 'Cada quien ve solo lo que le toca.' },
      { icon: 'Building2', name: 'Varias sedes', body: 'Datos separados, vista única.' },
    ],
  },
];

export const STEPS: Step[] = [
  { n: '1', title: 'Nos cuentas cómo atiendes', body: 'Tus servicios, tus horarios y lo que más te preguntan.' },
  { n: '2', title: 'Dejamos tu cuenta lista', body: 'Conectamos canales y calendario, importamos tu base y entrenamos tu agente.' },
  { n: '3', title: 'Maya empieza a atender', body: 'Lo pruebas, lo publicas y te acompañamos los primeros días.' },
];

export const SEGMENTS: Segment[] = [
  { icon: 'HeartPulse', name: 'Clínicas', slug: 'industrias/clinicas' },
  { icon: 'GraduationCap', name: 'Academias', slug: 'industrias/academias' },
  { icon: 'Building2', name: 'Inmobiliarias', slug: 'industrias/inmobiliarias' },
  { icon: 'Store', name: 'Tiendas online', slug: 'industrias/tiendas-online' },
  { icon: 'Ticket', name: 'Eventos', slug: 'industrias/eventos' },
  { icon: 'Sparkles', name: 'Agencias', slug: 'industrias/agencias' },
];

/**
 * Catálogo generado desde el backend (HU56): `npm run catalog`. Se importa en
 * el build, así el HTML prerenderizado ya trae los precios.
 */
type CatalogPlan = (typeof CATALOG.plans)[number];
const catalogPlan = (id: string): CatalogPlan => {
  const p = CATALOG.plans.find(x => x.id === id);
  if (!p) throw new Error(`Plan ${id} no está en el catálogo`);
  return p;
};

/** Punto de miles a mano, igual que el resto del copy (2.000, 15.000). */
export const fmt = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

function pricesOf(id: string): { usd: PeriodPrices; pen: PeriodPrices } {
  const p = catalogPlan(id).prices;
  if (!p.PEN || !p.USD) throw new Error(`Plan ${id} sin precio`);
  return { usd: p.USD, pen: p.PEN };
}

function limitOf(id: string, key: keyof CatalogPlan['limits']): string {
  const v = catalogPlan(id).limits[key];
  return v === null ? 'Ilimitados' : fmt(v);
}

/** "1 agente", "3 agentes", "Agentes ilimitados": cifras del catálogo en el copy. */
function count(id: string, key: keyof CatalogPlan['limits'], one: string, many: string): string {
  const v = catalogPlan(id).limits[key];
  if (v === null) return `${many.charAt(0).toUpperCase()}${many.slice(1)} ilimitados`;
  return `${fmt(v)} ${v === 1 ? one : many}`;
}

/** Tope del descuento de la implementación en el plan anual, en %. */
export const SETUP_CREDIT_PCT = Math.round(CATALOG.setup.annualCredit * 100);
const SETUP_NOTE = `Se descuenta del plan anual (hasta el ${SETUP_CREDIT_PCT} % del año)`;

function setupPrice(id: string): Prices {
  const p = CATALOG.setup.packages.find(x => x.id === id);
  if (!p) throw new Error(`Paquete ${id} no está en el catálogo`);
  return { usd: `US$${fmt(p.price.USD)}`, pen: `S/ ${fmt(p.price.PEN)}` };
}

export const PLANS: Plan[] = [
  {
    id: 'inicia',
    name: 'Inicia',
    tagline: 'Para ordenar tus ventas.',
    prices: pricesOf('inicia'),
    limits: [
      { label: 'Usuarios', value: limitOf('inicia', 'users') },
      { label: 'Números de WhatsApp', value: limitOf('inicia', 'whatsappNumbers') },
      { label: 'Contactos', value: limitOf('inicia', 'contacts') },
      { label: 'Créditos de IA al mes', value: limitOf('inicia', 'aiCreditsPerMonth') },
    ],
    highlights: [
      'WhatsApp, Instagram y Messenger en una bandeja',
      `${count('inicia', 'aiAgents', 'agente de IA', 'agentes de IA')} entrenado con tus documentos`,
      'Contactos, formularios y oportunidades',
    ],
    features: [
      'Bandeja unificada: WhatsApp, Instagram y Messenger',
      `${count('inicia', 'aiAgents', 'agente de IA', 'agentes de IA')} entrenado con tus documentos`,
      `${count('inicia', 'mailboxes', 'buzón de correo', 'buzones de correo')} (Gmail, Outlook o IMAP)`,
      'Contactos, etiquetas, listas y formularios',
      'Seguimiento de oportunidades con bolsa y recordatorios',
      `${count('inicia', 'activeEvents', 'evento activo', 'eventos activos')} con página pública y registro`,
      'Prospección de empresas con IA (usa créditos)',
      `${limitOf('inicia', 'campaignEmailsPerMonth')} emails de campaña al mes`,
      'App móvil con notificaciones',
    ],
  },
  {
    id: 'crece',
    name: 'Crece',
    tagline: 'Para equipos que quieren vender más.',
    prices: pricesOf('crece'),
    featured: true,
    limits: [
      { label: 'Usuarios', value: limitOf('crece', 'users') },
      { label: 'Números de WhatsApp', value: limitOf('crece', 'whatsappNumbers') },
      { label: 'Contactos', value: limitOf('crece', 'contacts') },
      { label: 'Créditos de IA al mes', value: limitOf('crece', 'aiCreditsPerMonth') },
    ],
    inherits: 'Todo lo de Inicia, más:',
    highlights: [
      'Campañas masivas por WhatsApp',
      `${count('crece', 'aiAgents', 'agente de IA', 'agentes de IA')}`,
      'Analítica por canal y por vendedor',
      'Reparto de oportunidades',
    ],
    features: [
      'Campañas masivas por WhatsApp con plantillas de Meta',
      `${count('crece', 'aiAgents', 'agente de IA', 'agentes de IA')} y ${count('crece', 'mailboxes', 'buzón de correo', 'buzones de correo')}`,
      `${limitOf('crece', 'campaignEmailsPerMonth')} emails de campaña al mes`,
      'Eventos ilimitados con página pública, registro y check-in',
      'Panel de analítica completo por canal y por vendedor',
      'Reparto, derivación y reasignación de oportunidades',
      'Soporte prioritario por WhatsApp',
    ],
  },
  {
    id: 'escala',
    name: 'Escala',
    tagline: 'Para varios equipos, sedes o marcas.',
    prices: pricesOf('escala'),
    limits: [
      { label: 'Usuarios', value: limitOf('escala', 'users') },
      { label: 'Números de WhatsApp', value: limitOf('escala', 'whatsappNumbers') },
      { label: 'Contactos', value: limitOf('escala', 'contacts') },
      { label: 'Créditos de IA al mes', value: limitOf('escala', 'aiCreditsPerMonth') },
    ],
    inherits: 'Todo lo de Crece, más:',
    highlights: [
      `${count('escala', 'aiAgents', 'agente de IA', 'agentes de IA')}`,
      'Varias sedes y roles a medida',
      'Promotores con enlace de referido',
      'Gerente de éxito asignado',
    ],
    features: [
      'Campaña de recuperación de clientes llave en mano: S/ 690 por campaña',
      `${count('escala', 'aiAgents', 'agente de IA', 'agentes de IA')} y ${count('escala', 'mailboxes', 'buzón de correo', 'buzones de correo')}`,
      `${limitOf('escala', 'campaignEmailsPerMonth')} emails de campaña al mes`,
      'Multi-sede y roles a medida',
      'Promotores con enlace de referido y visitas',
      'Gerente de éxito asignado',
    ],
  },
  {
    id: 'empresa',
    name: 'Empresa',
    tagline: 'Para operaciones grandes o integraciones propias.',
    prices: null,
    limits: [
      { label: 'Usuarios', value: 'A medida' },
      { label: 'Números de WhatsApp', value: 'A medida' },
      { label: 'Contactos', value: 'Ilimitados' },
      { label: 'Créditos de IA', value: 'A medida' },
    ],
    inherits: 'Todo lo de Escala, más:',
    highlights: [
      'Integración con tus sistemas',
      'Acuerdo de nivel de servicio',
      'Gerente de cuenta dedicado',
    ],
    features: [
      'Integración con tus sistemas',
      'Varias marcas o clientes en una cuenta',
      'Acuerdo de nivel de servicio (SLA)',
      'Capacitación por sede o presencial',
      'Gerente de cuenta dedicado',
    ],
  },
];

export const ADDONS: AddOn[] = CATALOG.addons.map(a => ({
  name: a.name,
  price: {
    usd: `US$${fmt(a.price.USD)}${a.kind === 'monthly' ? '/mes' : ''}`,
    pen: `S/ ${fmt(a.price.PEN)}${a.kind === 'monthly' ? '/mes' : ''}`,
  },
}));

export const SETUP_PACKAGES: SetupPackage[] = [
  {
    id: 'puesta',
    name: 'Puesta en marcha',
    price: setupPrice('puesta'),
    note: SETUP_NOTE,
    featured: true,
    items: [
      'Conectamos tu WhatsApp, Instagram y Messenger',
      'Conectamos 1 buzón de correo',
      'Importamos tu base (hasta 5.000 contactos)',
      'Entrenamos 1 agente de IA con tus documentos',
      'Creamos 2 formularios listos para publicar',
      '1 capacitación de 90 minutos para tu equipo',
      '7 días de acompañamiento',
    ],
  },
  {
    id: 'pro',
    name: 'Implementación Pro',
    price: setupPrice('pro'),
    note: SETUP_NOTE,
    items: [
      'Todo lo de Puesta en marcha',
      'Verificación de tu negocio en Meta y alta en la API oficial',
      'Hasta 10 plantillas de WhatsApp aprobadas',
      'Hasta 3 agentes de IA entrenados',
      'Embudo, reparto de oportunidades, roles y permisos',
      'Migración desde otro CRM o Excel (hasta 50.000 contactos)',
      '3 capacitaciones: dirección, ventas y marketing',
      '30 días de acompañamiento por WhatsApp',
    ],
  },
];

const COST_FAQ: Faq = {
  q: '¿Cuánto cuesta Maya CRM?',
  a:
    `Maya CRM cuesta desde US$${pricesOf('inicia').usd.monthly} al mes con ${limitOf('inicia', 'users')} usuarios (plan Inicia). ` +
    `Crece cuesta US$${pricesOf('crece').usd.monthly} con ${limitOf('crece', 'users')} usuarios y Escala, US$${pricesOf('escala').usd.monthly} con ${limitOf('escala', 'users')}. ` +
    `En Perú son S/ ${pricesOf('inicia').pen.monthly}, S/ ${pricesOf('crece').pen.monthly} y S/ ${pricesOf('escala').pen.monthly} al mes más IGV. ` +
    'Pagando cada tres meses ahorras un 5 % y pagando al año tienes dos meses gratis.',
};

export const FAQS: Faq[] = [
  {
    q: '¿Qué es Maya CRM?',
    a: 'Una plataforma web que atiende el WhatsApp, el Instagram y el Messenger de tu clínica o negocio con inteligencia artificial: responde dudas, agenda citas y guarda cada contacto. Incluye campañas y seguimiento de oportunidades.',
  },
  {
    q: '¿La conexión con WhatsApp, Instagram y Messenger es oficial?',
    a: 'Sí. Usa las API oficiales de Meta, con la app aprobada por Meta. Conectas tus propias cuentas y Maya no suma recargo por mensaje.',
  },
  {
    q: '¿Maya puede agendar citas en mi calendario?',
    a: 'Sí, en Google Calendar u Outlook. También puede añadir el enlace de Meet o Teams para una teleconsulta.',
  },
  {
    q: '¿El agente de IA puede dar diagnósticos?',
    a: 'No debe. En sus instrucciones defines lo que no responde y puedes activar que avise a tu equipo.',
  },
  {
    q: '¿Cuánto tarda en estar funcionando?',
    a: 'La mayoría de equipos queda operativo en la misma semana.',
  },
  COST_FAQ,
];

/** Preguntas de `/precios` (HU136). */
export const PRICING_FAQS: Faq[] = [
  COST_FAQ,
  {
    q: '¿Tengo que pagar la implementación?',
    a:
      'Sí. Toda cuenta nueva incluye una implementación de pago único: dejamos tus canales y tu agente de IA funcionando contigo. ' +
      `La Puesta en marcha cuesta ${setupPrice('puesta').usd} (${setupPrice('puesta').pen} + IGV en Perú) y la Implementación Pro, ${setupPrice('pro').usd} (${setupPrice('pro').pen} + IGV). ` +
      'En el plan mensual hoy pagas solo la implementación y el plan se cobra desde el mes siguiente. ' +
      `En trimestral y anual va en el mismo pago, y con el plan anual se descuenta hasta el ${SETUP_CREDIT_PCT} % del año.`,
  },
  {
    q: '¿Los mensajes de WhatsApp están incluidos en el plan?',
    a: 'No. Los mensajes de la API oficial de WhatsApp los cobra Meta directamente a tu cuenta, según el país y el tipo de mensaje. Maya CRM no les pone ningún recargo.',
  },
  {
    q: '¿Qué es un crédito de IA?',
    a: 'Un crédito de IA mide el uso de la inteligencia artificial. Una respuesta de un agente consume un crédito; transcribir una nota de voz o leer una imagen, dos. Si conectas tus propias claves de IA, no consumes créditos.',
  },
  {
    q: '¿Puedo cambiar de plan o cancelar?',
    a: 'Sí, cuando quieras y sin permanencia. Al subir de plan pagas solo la diferencia por los días que quedan. Al cancelar, tu cuenta sigue activa hasta el final del periodo pagado y tus datos se pueden exportar.',
  },
  {
    q: '¿Hay devoluciones?',
    a: 'Sí, en los casos de nuestra política de cambios y devoluciones: por ejemplo, un cobro duplicado, un servicio que no pudimos prestar o una implementación que aún no empezó.',
  },
];
