import { Injectable, computed, signal } from '@angular/core';
import { environment } from '../../../environments/environment';
import type { Billing, Money } from './pricing.math';

const CURRENCY_KEY = 'maya-landing-currency';

/** Periodo, moneda y cupos fundador: los comparten la landing y `/precios` (HU136). */
@Injectable({ providedIn: 'root' })
export class PricingState {
  readonly billing = signal<Billing>('monthly');
  /** El prerender sale en dólares; en el navegador se pasa a soles si el
   *  visitante los eligió antes o su zona horaria es la de Perú. */
  readonly currency = signal<Money>('usd');
  /** Cupos fundador que quedan (HU54); solo en el navegador, no en el prerender. */
  readonly founderLeft = signal<number | null>(null);

  readonly periodParam = computed(() => ({ monthly: 'mensual', quarterly: 'trimestral', annual: 'anual' })[this.billing()]);
  readonly currencyParam = computed(() => (this.currency() === 'pen' ? 'PEN' : 'USD'));

  private started = false;

  /** Solo en el navegador (`afterNextRender`). */
  init(): void {
    if (this.started) return;
    this.started = true;
    fetch(`${environment.apiUrl}/public/checkout/founder`)
      .then((r) => (r.ok ? r.json() : null))
      .then((f: { active?: boolean; remaining?: number | null } | null) => {
        if (f?.active && typeof f.remaining === 'number' && f.remaining > 0) this.founderLeft.set(f.remaining);
      })
      .catch(() => undefined);
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(CURRENCY_KEY);
    } catch {
      /* almacenamiento no disponible: se usa la moneda por defecto */
    }
    if (saved === 'usd' || saved === 'pen') this.currency.set(saved);
    else if (Intl.DateTimeFormat().resolvedOptions().timeZone === 'America/Lima') this.currency.set('pen');
  }

  setCurrency(c: Money): void {
    this.currency.set(c);
    try {
      localStorage.setItem(CURRENCY_KEY, c);
    } catch {
      /* almacenamiento no disponible: la elección no se recuerda */
    }
  }
}
