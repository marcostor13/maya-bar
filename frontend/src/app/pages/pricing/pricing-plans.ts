import { Component, afterNextRender, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideAngularModule, Check, Sparkles } from 'lucide-angular';
import { environment } from '../../../environments/environment';
import { PaymentLogosComponent } from '../../shared/payment-logos';
import { PLANS, SETUP_CREDIT_PCT, SETUP_PACKAGES, type Plan } from '../landing/landing.data';
import { PricingState } from './pricing-state';
import { money, planTotal, type Billing, type PaidPlanId } from './pricing.math';

/** Selector de periodo y moneda, tarjetas de planes y medios de pago (HU136). */
@Component({
  selector: 'app-pricing-plans',
  standalone: true,
  imports: [RouterLink, LucideAngularModule, PaymentLogosComponent],
  template: `
    @if (state.founderLeft(); as left) {
      <p class="founder" role="status">
        <lucide-icon [img]="Sparkles" [size]="14" aria-hidden="true" />
        <span>Precio fundador: −30 % de por vida en trimestral o anual. Quedan <strong>{{ left }}</strong> cupos.</span>
        <a routerLink="/checkout" [queryParams]="{ plan: 'recepcion', periodo: 'anual', moneda: state.currencyParam(), cupon: 'FUNDADOR' }">Usar cupón</a>
      </p>
    }

    <div class="controls">
      <div class="billing-toggle" role="group" aria-label="Periodo de pago">
        @for (b of periods; track b.id) {
          <button type="button" [class.active]="state.billing() === b.id" [attr.aria-pressed]="state.billing() === b.id" (click)="state.billing.set(b.id)">
            {{ b.label }}@if (b.save) { <span class="save">{{ b.save }}</span> }
          </button>
        }
      </div>
      <div class="billing-toggle money" role="group" aria-label="Moneda">
        <button type="button" [class.active]="state.currency() === 'pen'" [attr.aria-pressed]="state.currency() === 'pen'" (click)="state.setCurrency('pen')" aria-label="Soles">S/</button>
        <button type="button" [class.active]="state.currency() === 'usd'" [attr.aria-pressed]="state.currency() === 'usd'" (click)="state.setCurrency('usd')" aria-label="Dólares">US$</button>
      </div>
    </div>

    <div class="plans">
      @for (plan of plans; track plan.id) {
        <article class="plan-card" [class.featured]="plan.featured">
          @if (plan.featured) { <span class="flag">Recomendado</span> }
          <h3>{{ plan.name }}</h3>
          <p class="tagline">{{ plan.tagline }}</p>

          <p class="plan-price">
            @if (listMonthly(plan); as list) { <s class="was"><span class="sr-only">Antes </span>{{ list }}</s> }
            <span class="amount">{{ perMonth(plan) }}</span>
            <span class="period">/mes{{ state.currency() === 'pen' ? ' + IGV' : '' }}</span>
          </p>
          <p class="billed">{{ billedNote(plan) }}</p>

          <a class="btn btn-lg cta" [class.btn-accent]="plan.featured" [class.btn-secondary]="!plan.featured" routerLink="/checkout"
            [attr.data-buy]="plan.id" [queryParams]="{ plan: plan.id, periodo: state.periodParam(), moneda: state.currencyParam() }">
            Contratar {{ plan.name }}
          </a>
          <p class="today" [attr.data-today]="plan.id">{{ todayNote() }}</p>

          <dl class="limits">
            @for (l of plan.limits; track l.label) {
              <div><dt>{{ l.label }}</dt><dd>{{ l.value }}</dd></div>
            }
          </dl>
          @if (plan.inherits) { <p class="inherits">{{ plan.inherits }}</p> }
          <ul class="checks">
            @for (h of plan.highlights; track h) {
              <li><lucide-icon [img]="Check" [size]="16" aria-hidden="true" /> {{ h }}</li>
            }
          </ul>
        </article>
      }
    </div>

    <div class="enterprise">
      <div>
        <h3>{{ enterprise.name }}</h3>
        <p>{{ enterprise.highlights.join(' · ') }}</p>
      </div>
      <a class="btn btn-secondary" [href]="waEnterprise" target="_blank" rel="noopener">Hablar con ventas</a>
    </div>

    <div class="pay-trust">
      <ul class="checks inline">
        <li><lucide-icon [img]="Check" [size]="16" aria-hidden="true" /> Sin permanencia</li>
        <li><lucide-icon [img]="Check" [size]="16" aria-hidden="true" /> Demo antes de pagar</li>
        <li><lucide-icon [img]="Check" [size]="16" aria-hidden="true" /> Boleta o factura</li>
      </ul>
      <app-payment-logos [cardsOnly]="state.billing() === 'monthly'" />
    </div>
  `,
  styles: [
    `
      :host { display: block; }
      .founder { display: flex; align-items: center; justify-content: center; gap: 8px; flex-wrap: wrap; width: fit-content; max-width: 100%; box-sizing: border-box;
        margin: 0 auto 20px; padding: 10px 18px; border-radius: var(--radius-pill); background: var(--color-brand-light); font-size: 14px; text-align: center; }
      .founder a { color: var(--color-brand-text); font-weight: 700; }
      .controls { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; margin-bottom: 40px; }
      .billing-toggle { display: flex; gap: 4px; padding: 5px; border-radius: var(--radius-pill); background: var(--color-bg-light); border: 1px solid var(--color-border); }
      .billing-toggle button { display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 10px 20px; border: 0; border-radius: var(--radius-pill); background: transparent;
        font: 600 14px var(--font-base); color: var(--color-text-muted); cursor: pointer; transition: background var(--transition-fast), color var(--transition-fast); }
      .billing-toggle button.active { background: var(--color-white); color: var(--color-text-main); box-shadow: var(--shadow-md); }
      .billing-toggle button:focus-visible { outline: 2px solid var(--color-brand); outline-offset: 1px; }
      .save { padding: 3px 9px; border-radius: var(--radius-pill); background: var(--color-maya); color: var(--color-ink); font-size: 12px; white-space: nowrap; }

      .plans { display: grid; grid-template-columns: repeat(2, 1fr); gap: 24px; align-items: stretch; max-width: 960px; margin: 0 auto; }
      .plan-card { position: relative; display: flex; flex-direction: column; padding: 32px 28px; background: var(--color-white); border: 1px solid var(--color-border); border-radius: var(--radius-lg); }
      .plan-card.featured { border: 0; background: var(--color-ink); color: var(--color-white); }
      .plan-card.featured :is(h3, .tagline, .period, .was, .billed, .today, dt, dd) { color: var(--color-white); }
      .plan-card.featured .checks lucide-icon { color: var(--color-maya); }
      .plan-card.featured .limits { border-color: rgba(255, 255, 255, 0.24); }
      .flag { position: absolute; top: -14px; left: 28px; padding: 5px 14px; border-radius: var(--radius-pill); background: var(--color-achiote); color: var(--color-ink); font: 700 14px var(--font-heading); }
      h3 { font-size: 28px; font-weight: 800; margin: 0 0 4px; }
      .tagline { margin: 0 0 20px; font-size: 14.5px; color: var(--color-text-muted); }
      .plan-price { display: flex; align-items: baseline; flex-wrap: wrap; gap: 6px; margin: 0; font-family: var(--font-heading); }
      .amount { font-size: 54px; font-weight: 800; line-height: 1; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
      .period { font-size: 14.5px; color: var(--color-text-muted); }
      .was { font-size: 18px; color: var(--color-text-muted); }
      .billed { margin: 10px 0 20px; font-size: 13.5px; line-height: 1.5; min-height: 3em; color: var(--color-text-muted); }
      .cta { width: 100%; box-sizing: border-box; }
      .today { margin: 12px 0 0; font-size: 12.5px; line-height: 1.5; color: var(--color-text-muted); }
      .limits { display: grid; gap: 10px; margin: 20px 0; padding: 18px 0; border-block: 1px solid var(--color-border); }
      .limits div { display: flex; justify-content: space-between; gap: 12px; font-size: 14px; }
      .limits dt { color: var(--color-text-muted); }
      .limits dd { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; }
      .inherits { margin: 0 0 12px; font-size: 13.5px; font-weight: 600; }
      .checks { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; font-size: 14px; line-height: 1.45; }
      .checks li { display: flex; gap: 9px; align-items: flex-start; }
      .checks lucide-icon { flex: none; margin-top: 2px; color: var(--color-success); }
      .checks.inline { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px 24px; font-weight: 600; }

      .enterprise { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 16px; max-width: 960px; margin: 24px auto 0; padding: 24px 28px; box-sizing: border-box; border-radius: var(--radius-lg); background: var(--color-text-main); }
      .enterprise h3 { color: var(--color-white); font-size: 19px; }
      .enterprise p { margin: 0; font-size: 14.5px; color: rgba(255, 255, 255, 0.75); }
      .pay-trust { display: grid; justify-items: center; gap: 16px; margin-top: 32px; }
      .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

      @media (max-width: 960px) { .plans { grid-template-columns: 1fr; max-width: 520px; margin: 0 auto; gap: 28px; } .plan-card.featured { order: -1; } .billed { min-height: 0; } }
      @media (max-width: 560px) {
        .billing-toggle:not(.money) { width: 100%; box-sizing: border-box; }
        .billing-toggle:not(.money) button { flex: 1 1 0; flex-direction: column; gap: 3px; padding: 8px 6px; font-size: 13px; }
        .save { padding: 1px 7px; font-size: 10.5px; }
        .plan-card { padding: 28px 20px; }
        .flag { left: 20px; }
        .enterprise .btn { width: 100%; box-sizing: border-box; }
      }
    `,
  ],
})
export class PricingPlansComponent {
  readonly state = inject(PricingState);
  readonly Check = Check;
  readonly Sparkles = Sparkles;
  readonly plans = PLANS.filter((p) => p.prices);
  readonly enterprise = PLANS.find((p) => !p.prices)!;
  readonly waEnterprise = `https://wa.me/${environment.whatsappNumber}?text=${encodeURIComponent('Hola, me interesa el plan Empresa de Maya CRM.')}`;
  readonly periods: { id: Billing; label: string; save?: string }[] = [
    { id: 'monthly', label: 'Mensual' },
    { id: 'quarterly', label: 'Trimestral', save: '−5 %' },
    { id: 'annual', label: 'Anual', save: '2 meses gratis' },
  ];

  constructor() {
    afterNextRender(() => this.state.init());
  }

  private monthly(plan: Plan): number {
    const p = plan.prices![this.state.currency()];
    const b = this.state.billing();
    return b === 'annual' ? Math.round(p.annual / 12) : b === 'quarterly' ? Math.round(p.quarterly / 3) : p.monthly;
  }

  /** Precio mensual; en trimestral y anual, el equivalente por mes redondeado. */
  perMonth(plan: Plan): string {
    return money(this.monthly(plan), this.state.currency());
  }

  /** Precio mensual sin descuento, para tacharlo en trimestral y anual. */
  listMonthly(plan: Plan): string | null {
    const c = this.state.currency();
    const list = plan.prices![c].monthly;
    return this.state.billing() !== 'monthly' && list > this.monthly(plan) ? money(list, c) : null;
  }

  /** Lo que se cobra en cada periodo; en soles, con el total con IGV. */
  billedNote(plan: Plan): string {
    const c = this.state.currency();
    const b = this.state.billing();
    const p = plan.prices![c];
    const total = c === 'pen' ? `${money(planTotal(plan.id as PaidPlanId, b, c), c)} con IGV` : money(p[b], c);
    if (b === 'monthly') return `${total} cada mes`;
    const saved = p.monthly * (b === 'annual' ? 12 : 3) - p[b];
    return `${total} ${b === 'annual' ? 'al año' : 'cada 3 meses'} · ahorras ${money(saved, c)}`;
  }

  /** HU101: lo que se paga hoy con la implementación obligatoria (HU98). */
  todayNote(): string {
    const c = this.state.currency();
    const from = `desde ${SETUP_PACKAGES[0].price[c]}${c === 'pen' ? ' + IGV' : ''}`;
    const b = this.state.billing();
    if (b === 'monthly') return `Hoy pagas solo la implementación (${from}). El plan se cobra desde el mes 2.`;
    if (b === 'quarterly') return `Hoy pagas el trimestre más la implementación (${from}).`;
    return `Hoy pagas el año más la implementación (${from}), que se descuenta hasta el ${SETUP_CREDIT_PCT} % del año.`;
  }
}
