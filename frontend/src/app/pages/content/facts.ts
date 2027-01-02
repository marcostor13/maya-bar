import CATALOG from '../../shared/catalog.generated.json';

/**
 * Datos del producto que citan las páginas de contenido y `llms.txt` (HU79).
 * Salen del catálogo generado desde el backend (`npm run catalog`, HU56): si
 * cambia un precio o un límite, las páginas cambian solas.
 */
type CatalogPlan = (typeof CATALOG.plans)[number];

/** Formato único de las páginas (como la landing): miles con punto y decimales con coma. */
const swapSeparators = (s: string) => s.replace(/[.,]/g, (c) => (c === '.' ? ',' : '.'));
export const fmtNum = (v: number) => swapSeparators(v.toLocaleString('en-US'));
export const fmtUsd = (v: number) =>
  `US$ ${swapSeparators(v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 }))}`;

const num = (v: number | null, unlimited = 'ilimitados') => (v === null ? unlimited : fmtNum(v));

export interface PlanFact {
  id: string;
  name: string;
  usd: number;
  pen: number;
  users: string;
  whatsappNumbers: string;
  contacts: string;
  aiAgents: string;
  aiCredits: string;
  emails: string;
  events: string;
  mailboxes: string;
  whatsappCampaigns: boolean;
}

function fact(p: CatalogPlan): PlanFact {
  const l = p.limits;
  return {
    id: p.id,
    name: p.name,
    usd: p.prices?.USD?.monthly ?? 0,
    pen: p.prices?.PEN?.monthly ?? 0,
    users: num(l.users),
    whatsappNumbers: num(l.whatsappNumbers),
    contacts: num(l.contacts),
    aiAgents: num(l.aiAgents),
    aiCredits: num(l.aiCreditsPerMonth),
    emails: num(l.campaignEmailsPerMonth),
    events: l.activeEvents === null ? 'ilimitados' : `${num(l.activeEvents)} activo${l.activeEvents === 1 ? '' : 's'}`,
    mailboxes: num(l.mailboxes),
    whatsappCampaigns: (p.features as string[]).includes('whatsapp-campaigns'),
  };
}

/** Planes con precio publicado (sin el plan Empresa, que es a medida). */
export const PLAN_FACTS: PlanFact[] = CATALOG.plans.filter((p) => !p.custom && p.prices).map(fact);

const cheapest = PLAN_FACTS[0];
/** Precio en USD del usuario adicional (complemento del catálogo). */
export const EXTRA_USER_USD = CATALOG.addons.find((a) => a.id === 'extra_user')?.price?.USD ?? 0;
/** "US$ 139 (S/ 449)": el precio de entrada. */
export const FROM_PRICE = `US$ ${cheapest.usd} (S/ ${cheapest.pen})`;

/** Texto común: cómo se paga. */
export const PRICING_NOTE =
  'Precios mensuales sin IGV, por equipo y no por vendedor. El pago trimestral tiene 5 % de descuento y el anual cuesta 10 meses. Las cuentas nuevas pagan una implementación, una sola vez. Sin permanencia y con demo en vivo antes de contratar. Hay plan Empresa a medida.';

/**
 * Tarifas de lista de Meta para WhatsApp Business Platform en Perú (USD por
 * mensaje entregado). Salen de `backend/src/dashboard/message-pricing.ts` por el
 * catálogo generado (HU92).
 */
const PERU = CATALOG.waRates.rates['Perú'];
export const WA_PERU = {
  effective: new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${CATALOG.waRates.effective}T00:00:00Z`),
  ),
  marketing: PERU[0] as number,
  utility: PERU[1] as number,
  authentication: PERU[2] as number,
  source: 'https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing',
};

/** Tabla de planes reutilizable en las páginas. */
export function plansTable(): { head: string[]; rows: string[][]; note: string } {
  return {
    head: ['', ...PLAN_FACTS.map((p) => p.name)],
    rows: [
      ['Precio mensual', ...PLAN_FACTS.map((p) => `US$ ${p.usd} · S/ ${p.pen}`)],
      ['Usuarios', ...PLAN_FACTS.map((p) => p.users)],
      ['Números de WhatsApp', ...PLAN_FACTS.map((p) => p.whatsappNumbers)],
      ['Contactos', ...PLAN_FACTS.map((p) => p.contacts)],
      ['Agentes de IA', ...PLAN_FACTS.map((p) => p.aiAgents)],
      ['Créditos de IA al mes', ...PLAN_FACTS.map((p) => p.aiCredits)],
      ['Correos de campaña al mes', ...PLAN_FACTS.map((p) => p.emails)],
      ['Eventos con página y registro', ...PLAN_FACTS.map((p) => p.events)],
      ['Campañas masivas de WhatsApp', ...PLAN_FACTS.map((p) => (p.whatsappCampaigns ? 'Sí' : 'No'))],
    ],
    note: PRICING_NOTE,
  };
}

/**
 * Datos de la competencia revisados en sus páginas oficiales (HU82, HU91). Los
 * comparten la fecha de revisión las comparativas y el listado "mejores CRM"
 * (que toma también los precios de aquí). Revisar cada trimestre y actualizar
 * los textos de `data/comparativas.ts` a la vez.
 */
export const COMPETITORS_REVIEWED = '2026-11-25';
export const COMPETITORS = {
  hubspot: {
    name: 'HubSpot',
    price: 'US$ 20 por asiento al mes (Starter, precio de lista)',
    whatsapp: 'Desde Marketing Hub o Service Hub Professional',
    url: 'https://www.hubspot.com/products/crm/starter',
  },
  kommo: {
    name: 'Kommo',
    price: 'Desde US$ 25 por usuario al mes (Base), periodo mínimo de 6 meses',
    whatsapp: 'API oficial, incluida',
    url: 'https://www.kommo.com/pricing/',
  },
  leadsales: {
    name: 'Leadsales',
    price: 'Desde US$ 97 al mes por cuenta (Básico, 3 usuarios)',
    whatsapp: 'Vía web en el plan Básico; API oficial en planes superiores',
    url: 'https://leadsales.io/precios/',
  },
  wati: {
    name: 'Wati',
    price: 'Growth desde US$ 59 al mes, más cargos por mensaje',
    whatsapp: 'API oficial, es su núcleo',
    url: 'https://www.wati.io/es/pricing/',
  },
} as const;
