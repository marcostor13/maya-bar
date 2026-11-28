import CATALOG from '../../shared/catalog.generated.json';

/**
 * Costo de WhatsApp Business Platform por mercado (HU92). Las tarifas vienen del
 * backend (`dashboard/message-pricing.ts`) a través del catálogo generado: una
 * sola fuente para el panel y para la calculadora pública.
 */
export type WaRates = [number, number, number, number | null];

export const WA_EFFECTIVE: string = CATALOG.waRates.effective;
export const WA_RATES = CATALOG.waRates.rates as unknown as Record<string, WaRates>;

/** Mensajes de servicio gratis al mes por número (Meta, desde el 1-oct-2026). */
export const FREE_SERVICE_PER_MONTH = 1000;

/** Mercados que muestra la calculadora, en este orden (Latinoamérica y España). */
export const CALC_MARKETS = [
  'Perú',
  'México',
  'Colombia',
  'Chile',
  'Argentina',
  'Brasil',
  'Resto de Latinoamérica',
  'España',
  'Norteamérica',
] as const;

export interface WaCounts {
  marketing: number;
  utility: number;
  authentication: number;
  service: number;
}

export interface WaEstimate {
  marketing: number;
  utility: number;
  authentication: number;
  service: number;
  /** Mensajes de servicio que se cobran (después de los gratis). */
  billableService: number;
  total: number;
}

/** Cantidad escrita por el visitante → entero ≥ 0 (vacío, negativo o texto = 0). */
export function toCount(v: unknown): number {
  const s = String(v ?? '').replace(/\s/g, '');
  // "1.500" (miles con punto) → 1500; "2.5" o "12,7" (decimales) → 2 y 12.
  const n = Math.floor(Number(/^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s.replace(',', '.')));
  return Number.isFinite(n) && n > 0 ? Math.min(n, 100_000_000) : 0;
}

const cents = (v: number) => Math.round(v * 100) / 100;

/** Estimación mensual en USD para un número, a precio de lista de Meta. */
export function waEstimate(rates: WaRates, c: WaCounts): WaEstimate {
  const billableService = Math.max(0, c.service - FREE_SERVICE_PER_MONTH);
  const marketing = cents(c.marketing * rates[0]);
  const utility = cents(c.utility * rates[1]);
  const authentication = cents(c.authentication * rates[2]);
  const service = cents(billableService * rates[1]);
  return { marketing, utility, authentication, service, billableService, total: cents(marketing + utility + authentication + service) };
}
