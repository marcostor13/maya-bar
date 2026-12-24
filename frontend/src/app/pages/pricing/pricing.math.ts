import CATALOG from '../../shared/catalog.generated.json';
import { PLANS, fmt } from '../landing/landing.data';

export type Billing = 'monthly' | 'quarterly' | 'annual';
export type Money = 'usd' | 'pen';
export type PaidPlanId = 'inicia' | 'crece' | 'escala';
export type SetupId = 'puesta' | 'pro';

const round2 = (n: number) => Math.round(n * 100) / 100;
/** El IGV solo aplica en soles, igual que en el checkout. */
export const withTax = (subtotal: number, c: Money) =>
  c === 'pen' ? round2(subtotal + round2(subtotal * CATALOG.igvRate)) : subtotal;

/** «S/ 293,82», «US$1.690»: miles con punto y decimales con coma, como todo el sitio. */
export function money(n: number, c: Money): string {
  const [int, dec] = n.toFixed(2).split('.');
  return `${c === 'pen' ? 'S/ ' : 'US$'}${fmt(Number(int))}${dec === '00' ? '' : `,${dec}`}`;
}

/** Complemento con su total: en soles, IGV incluido (así se cobra). */
export function addonTotal(id: string, c: Money): string {
  const a = CATALOG.addons.find((x) => x.id === id)!;
  return money(withTax(a.price[c === 'pen' ? 'PEN' : 'USD'], c), c) + (a.kind === 'monthly' ? '/mes' : '');
}

export function planPrice(plan: PaidPlanId, billing: Billing, c: Money): number {
  return PLANS.find((p) => p.id === plan)!.prices![c][billing];
}

export const planTotal = (plan: PaidPlanId, billing: Billing, c: Money) => withTax(planPrice(plan, billing, c), c);

export interface FirstPayment {
  plan: number;
  setup: number;
  /** Descuento de la implementación en el plan anual, sin impuestos. */
  setupDiscount: number;
  today: number;
}

/**
 * Primer pago de una cuenta nueva, con impuestos. Es la misma cuenta que hace
 * el checkout (`checkout.service.ts`, `withSetup`): en mensual hoy se paga solo
 * la implementación y el plan se cobra desde el mes 2.
 */
export function firstPayment(plan: PaidPlanId, setup: SetupId, billing: Billing, c: Money): FirstPayment {
  const list = CATALOG.setup.packages.find((p) => p.id === setup)!.price[c === 'pen' ? 'PEN' : 'USD'];
  const setupDiscount =
    billing === 'annual' ? round2(Math.min(list, planPrice(plan, billing, c) * CATALOG.setup.annualCredit)) : 0;
  const setupTotal = withTax(round2(list - setupDiscount), c);
  const total = planTotal(plan, billing, c);
  return { plan: total, setup: setupTotal, setupDiscount, today: billing === 'monthly' ? setupTotal : round2(total + setupTotal) };
}
