import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideAngularModule, Check, ChevronDown, MessageCircle, Minus } from 'lucide-angular';
import { environment } from '../../../environments/environment';
import CATALOG from '../../shared/catalog.generated.json';
import { SeoService } from '../../shared/seo';
import { SiteFooterComponent } from '../../shared/site-footer';
import { SiteHeaderComponent } from '../../shared/site-header';
import { PLAN_FACTS } from '../content/facts';
import { waDemoUrl } from '../content/wa-link';
import { PLANS, PRICING_FAQS, SETUP_CREDIT_PCT, SETUP_PACKAGES } from '../landing/landing.data';
import { PricingPlansComponent } from './pricing-plans';
import { PricingState } from './pricing-state';
import { addonTotal, firstPayment, money, withTax, type PaidPlanId, type SetupId } from './pricing.math';

export const PRICING_PATH = 'precios';

const has = (feature: string) =>
  PLAN_FACTS.map((f) => (CATALOG.plans.find((p) => p.id === f.id)!.features as string[]).includes(feature));

/** Comparativa: límites y funciones salen del catálogo, no se escriben a mano. */
const COMPARE: { title: string; rows: { label: string; values: (string | boolean)[] }[] }[] = [
  {
    title: 'Capacidad',
    rows: [
      { label: 'Usuarios', values: PLAN_FACTS.map((p) => p.users) },
      { label: 'Números de WhatsApp', values: PLAN_FACTS.map((p) => p.whatsappNumbers) },
      { label: 'Contactos', values: PLAN_FACTS.map((p) => p.contacts) },
      { label: 'Agentes de IA', values: PLAN_FACTS.map((p) => p.aiAgents) },
      { label: 'Créditos de IA al mes', values: PLAN_FACTS.map((p) => p.aiCredits) },
      { label: 'Buzones de correo', values: PLAN_FACTS.map((p) => p.mailboxes) },
      { label: 'Emails de campaña al mes', values: PLAN_FACTS.map((p) => p.emails) },
      { label: 'Eventos con registro', values: PLAN_FACTS.map((p) => p.events) },
    ],
  },
  {
    title: 'Funciones',
    rows: [
      { label: 'Bandeja de WhatsApp, Instagram y Messenger', values: PLAN_FACTS.map(() => true) },
      { label: 'Prospección de empresas con IA', values: has('prospecting') },
      { label: 'Campañas masivas de WhatsApp', values: has('whatsapp-campaigns') },
      { label: 'Automatizaciones', values: has('automations') },
      { label: 'Analítica por canal y vendedor', values: has('analytics-full') },
      { label: 'Reparto de oportunidades', values: has('lead-routing') },
      { label: 'Recuperación de clientes', values: has('recovery') },
      { label: 'Varias sedes', values: has('multi-local') },
      { label: 'Roles a medida', values: has('custom-roles') },
      { label: 'Promotores con referidos', values: has('impulsadores') },
      { label: 'API para integraciones', values: has('api') },
    ],
  },
];

/** Página de precios (HU136): planes, primer pago, comparativa e implementación. */
@Component({
  selector: 'app-pricing',
  standalone: true,
  imports: [RouterLink, LucideAngularModule, SiteHeaderComponent, SiteFooterComponent, PricingPlansComponent],
  template: `
    <app-site-header />
    <main>
      <section class="hero">
        <div class="wrap">
          <h1>Un precio por equipo, no por vendedor</h1>
          <p class="lead">Elige tu plan. Nosotros lo dejamos funcionando contigo.</p>
          <h2 class="sr-only">Planes</h2>
          <app-pricing-plans />
        </div>
      </section>

      <section class="band alt" aria-labelledby="pago-t">
        <div class="wrap calc">
          <div>
            <h2 id="pago-t">Calcula tu primer pago</h2>
            <div class="field">
              <span id="calc-plan">Plan</span>
              <div class="opts" role="group" aria-labelledby="calc-plan">
                @for (p of plans; track p.id) {
                  <button type="button" [class.on]="plan() === p.id" [attr.aria-pressed]="plan() === p.id" [attr.data-plan]="p.id" (click)="plan.set(p.id)">{{ p.name }}</button>
                }
              </div>
            </div>
            <div class="field">
              <span id="calc-setup">Implementación</span>
              <div class="opts" role="group" aria-labelledby="calc-setup">
                @for (s of setups; track s.id) {
                  <button type="button" [class.on]="setup() === s.id" [attr.aria-pressed]="setup() === s.id" [attr.data-pkg]="s.id" (click)="setup.set(s.id)">{{ s.name }}</button>
                }
              </div>
            </div>
          </div>
          <div class="receipt" aria-live="polite">
            <dl>
              @if (state.billing() !== 'monthly') { <div><dt>Plan {{ planName() }}, {{ periodLabel() }}</dt><dd>{{ m(pay().plan) }}</dd></div> }
              <div><dt>{{ setupName() }}, una sola vez</dt><dd>{{ m(pay().setup) }}</dd></div>
              @if (pay().setupDiscount) { <div class="off"><dt>Descuento por pago anual, ya aplicado</dt><dd>−{{ m(pay().setupDiscount) }}</dd></div> }
              <div class="total"><dt>Hoy pagas</dt><dd data-test="hoy">{{ m(pay().today) }}</dd></div>
            </dl>
            <p>{{ later() }}@if (state.currency() === 'pen') { Montos con IGV. }</p>
            <a class="btn btn-primary btn-lg" routerLink="/checkout" [attr.data-setup]="setup()"
              [queryParams]="{ plan: plan(), implementacion: setup(), periodo: state.periodParam(), moneda: state.currencyParam() }">Contratar {{ planName() }}</a>
          </div>
        </div>
      </section>

      <section class="band" id="implementacion" aria-labelledby="impl-t">
        <div class="wrap">
          <h2 id="impl-t">Lo dejamos funcionando contigo</h2>
          <p class="sub">Pago único. En el plan anual se descuenta hasta el {{ creditPct }} % del año.</p>
          <div class="setup-grid">
            @for (s of setups; track s.id) {
              <article class="setup">
                <header><h3>{{ s.name }}</h3><strong>{{ s.price[state.currency()] }}@if (state.currency() === 'pen') { <small> + IGV</small> }</strong></header>
                @if (state.currency() === 'pen') { <p class="with-tax">{{ setupTotal(s.id) }} con IGV</p> }
                <ul>
                  @for (i of s.items; track i) { <li><lucide-icon [img]="Check" [size]="16" aria-hidden="true" /> {{ i }}</li> }
                </ul>
              </article>
            }
          </div>
          <p class="foot">¿Una integración propia o más de 12 usuarios? Se cotiza a medida desde {{ state.currency() === 'pen' ? customSetup + ' con IGV' : 'US$1.200' }}.</p>
        </div>
      </section>

      <section class="band alt" aria-labelledby="comp-t">
        <div class="wrap">
          <h2 id="comp-t">Compara los planes</h2>
          <div class="table-wrap">
            <table>
              <thead><tr><td></td>@for (p of plans; track p.id) { <th scope="col">{{ p.name }}</th> }</tr></thead>
              @for (g of compare; track g.title) {
                <tbody>
                  <tr class="group"><th [attr.colspan]="plans.length + 1" scope="colgroup">{{ g.title }}</th></tr>
                  @for (r of g.rows; track r.label) {
                    <tr>
                      <th scope="row">{{ r.label }}</th>
                      @for (v of r.values; track $index) {
                        <td>
                          @if (v === true) { <lucide-icon class="yes" [img]="Check" [size]="18" aria-hidden="true" /><span class="sr-only">Incluido</span> }
                          @else if (v === false) { <lucide-icon class="no" [img]="Minus" [size]="18" aria-hidden="true" /><span class="sr-only">No incluido</span> }
                          @else { {{ v }} }
                        </td>
                      }
                    </tr>
                  }
                </tbody>
              }
            </table>
          </div>
        </div>
      </section>

      <section class="band" aria-labelledby="add-t">
        <div class="wrap">
          <h2 id="add-t">Amplía cuando lo necesites</h2>
          <ul class="addons">
            @for (a of addons; track a.id) { <li><span>{{ a.name }}</span><strong>{{ addonTotal(a.id, state.currency()) }}</strong></li> }
          </ul>
          <p class="foot">@if (state.currency() === 'pen') { Precios con IGV. }Los mensajes de WhatsApp los cobra Meta a tu cuenta, sin recargo nuestro. <a routerLink="/herramientas/calculadora-costo-whatsapp">Calcula cuánto serían</a>.</p>
        </div>
      </section>

      <section class="band alt" aria-labelledby="faq-t">
        <div class="wrap narrow">
          <h2 id="faq-t">Preguntas sobre precios</h2>
          @for (f of faqs; track f.q) {
            <details class="faq">
              <summary>{{ f.q }}<lucide-icon [img]="ChevronDown" [size]="18" aria-hidden="true" /></summary>
              <p>{{ f.a }}</p>
            </details>
          }
          <p class="foot"><a routerLink="/terminos">Términos y Condiciones</a> · <a routerLink="/cambios-y-devoluciones">Cambios y devoluciones</a></p>
        </div>
      </section>

      <section class="end">
        <div class="wrap">
          <h2>¿No sabes qué plan te conviene?</h2>
          <p>Cuéntanos cómo vendes y te lo decimos por WhatsApp.</p>
          <div class="end-actions">
            <a class="btn btn-lg end-main" [href]="wa" target="_blank" rel="noopener"><lucide-icon [img]="MessageCircle" [size]="18" aria-hidden="true" /> Escribir por WhatsApp</a>
            <a class="btn btn-lg end-ghost" routerLink="/demo">Ver demo</a>
          </div>
        </div>
      </section>
    </main>
    <app-site-footer />
  `,
  styles: [
    `
      :host { display: block; background: var(--color-white); }
      .wrap { width: 100%; max-width: 1240px; margin: 0 auto; padding: 0 clamp(16px, 4vw, 56px); box-sizing: border-box; }
      .narrow { max-width: 760px; }
      .hero { padding: 64px 0; background: linear-gradient(var(--color-maiz) min(62%, 620px), var(--color-white) min(62%, 620px)); }
      h1 { font-size: clamp(40px, 6.4vw, 92px); line-height: 0.96; letter-spacing: -0.035em; font-weight: 800; text-align: center; text-wrap: balance; max-width: 22ch; margin: 0 auto 14px; }
      .lead { text-align: center; font-size: 20px; color: var(--color-ink); margin: 0 0 32px; }
      .band { padding: 72px 0; }
      .alt { background: var(--color-bg-light); }
      h2 { font-size: clamp(30px, 4vw, 54px); font-weight: 800; letter-spacing: -0.03em; line-height: 1.02; margin: 0 0 12px; text-wrap: balance; }
      .sub { margin: 0 0 28px; color: var(--color-text-muted); font-size: 16px; }
      .foot { margin: 24px 0 0; font-size: 14.5px; color: var(--color-text-muted); line-height: 1.6; }
      .foot a { color: var(--color-brand); }
      [id] { scroll-margin-top: 88px; }

      .calc { display: grid; grid-template-columns: 1fr 1fr; gap: 56px; align-items: center; }
      .field { margin-top: 20px; }
      .field > span { display: block; font-size: 14px; font-weight: 600; margin-bottom: 8px; }
      .opts { display: flex; flex-wrap: wrap; gap: 8px; }
      .opts button { padding: 11px 20px; border: 1px solid var(--color-border); border-radius: var(--radius-pill); background: var(--color-white); font: 600 14px var(--font-base); color: var(--color-text-main); cursor: pointer; }
      .opts button.on { border-color: var(--color-brand); background: var(--color-brand-light); color: var(--color-brand); }
      .opts button:focus-visible, summary:focus-visible { outline: 2px solid var(--color-brand); outline-offset: 2px; }
      .receipt { padding: 28px; border-radius: var(--radius-lg); background: var(--color-white); box-shadow: var(--shadow-lg); }
      .receipt dl { margin: 0; display: grid; gap: 12px; }
      .receipt dl div { display: flex; justify-content: space-between; gap: 16px; font-size: 15px; }
      .receipt dt { color: var(--color-text-muted); }
      .receipt dd { margin: 0; font-weight: 600; white-space: nowrap; font-variant-numeric: tabular-nums; }
      .receipt .off { font-size: 13.5px; }
      .receipt .off dd { font-weight: 500; color: var(--color-text-muted); }
      .receipt .total { align-items: baseline; border-top: 1px solid var(--color-border); padding-top: 16px; }
      .receipt .total dt { color: var(--color-text-main); font-weight: 600; }
      .receipt .total dd { font: 700 32px var(--font-heading); }
      .receipt p { margin: 12px 0 20px; font-size: 14px; line-height: 1.5; color: var(--color-text-muted); }
      .receipt .btn { width: 100%; box-sizing: border-box; }

      .setup-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
      .setup { padding: 28px; border: 1px solid var(--color-border); border-radius: var(--radius-lg); }
      .setup header { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; flex-wrap: wrap; margin-bottom: 18px; }
      .setup h3 { margin: 0; font-size: 19px; }
      .setup strong { font: 700 24px var(--font-heading); }
      .setup small { font: 500 13px var(--font-base); color: var(--color-text-muted); }
      .setup ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; font-size: 14.5px; line-height: 1.45; }
      .setup li { display: flex; gap: 9px; }
      .setup li lucide-icon { flex: none; margin-top: 2px; color: var(--color-success); }

      .table-wrap { margin-top: 16px; border: 1px solid var(--color-border); border-radius: var(--radius-lg); background: var(--color-white); }
      table { width: 100%; min-width: 560px; border-collapse: collapse; font-size: 14.5px; }
      th, td { padding: 13px 20px; border-bottom: 1px solid var(--color-border); text-align: center; }
      tbody th { text-align: left; font-weight: 500; white-space: normal; }
      thead th { font: 600 16px var(--font-heading); }
      td { font-variant-numeric: tabular-nums; }
      .group th { background: var(--color-bg-light); font-weight: 600; }
      tbody:last-child tr:last-child > * { border-bottom: 0; }
      .yes { color: var(--color-success); }
      .no { color: var(--color-border); }

      .with-tax { margin: -8px 0 16px; font-size: 13.5px; color: var(--color-text-muted); }
      .addons { list-style: none; margin: 20px 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 0 40px; }
      .addons li { display: flex; justify-content: space-between; gap: 16px; padding: 14px 0; border-bottom: 1px solid var(--color-border); font-size: 15px; }
      .addons strong { white-space: nowrap; font-variant-numeric: tabular-nums; }

      .faq { border-bottom: 1px solid var(--color-border); }
      summary { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 18px 0; cursor: pointer; list-style: none; font: 600 16px var(--font-heading); }
      summary::-webkit-details-marker { display: none; }
      summary lucide-icon { flex: none; color: var(--color-brand); transition: transform var(--transition-fast); }
      .faq[open] summary lucide-icon { transform: rotate(180deg); }
      .faq p { margin: 0 0 20px; line-height: 1.7; color: var(--color-text-muted); }

      .end { padding: 96px 0; background: var(--color-achiote); text-align: center; }
      .end h2, .end p { color: var(--color-ink); }
      .end p { margin: 0 0 24px; font-size: 17px; }
      .end-actions { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }
      .end-main { background: var(--color-ink); color: var(--color-white); }
      .end-main:hover { background: var(--color-white); color: var(--color-ink); }
      .end-ghost { background: transparent; color: var(--color-ink); box-shadow: inset 0 0 0 2px var(--color-ink); }
      .end-ghost:hover { background: var(--color-ink); color: var(--color-white); }
      .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }

      @media (max-width: 860px) { .calc { grid-template-columns: 1fr; gap: 28px; } .setup-grid { grid-template-columns: 1fr; } }
      @media (max-width: 640px) {
        .hero { padding: 44px 0 52px; }
        .band, .end { padding: 52px 0; }
        .receipt, .setup { padding: 22px 18px; }
        .addons { grid-template-columns: 1fr; }
        table { min-width: 0; font-size: 13px; }
        th, td { padding: 11px 8px; }
        thead th { font-size: 14px; }
        .end-actions .btn { width: 100%; box-sizing: border-box; }
      }
    `,
  ],
})
export class PricingComponent {
  readonly state = inject(PricingState);
  readonly Check = Check;
  readonly ChevronDown = ChevronDown;
  readonly MessageCircle = MessageCircle;
  readonly Minus = Minus;

  readonly plans = PLANS.filter((p) => p.prices) as ((typeof PLANS)[number] & { id: PaidPlanId })[];
  readonly setups = SETUP_PACKAGES;
  readonly addons = CATALOG.addons;
  readonly addonTotal = addonTotal;
  readonly setupTotal = (id: SetupId) => money(withTax(CATALOG.setup.packages.find((p) => p.id === id)!.price.PEN, 'pen'), 'pen');
  readonly customSetup = money(withTax(3990, 'pen'), 'pen');
  readonly faqs = PRICING_FAQS;
  readonly compare = COMPARE;
  readonly creditPct = SETUP_CREDIT_PCT;
  readonly wa = waDemoUrl(environment.whatsappNumber, 'Precios');

  readonly plan = signal<PaidPlanId>('recepcion');
  readonly setup = signal<SetupId>('puesta');
  readonly planName = computed(() => this.plans.find((p) => p.id === this.plan())!.name);
  readonly setupName = computed(() => this.setups.find((s) => s.id === this.setup())!.name);
  readonly periodLabel = computed(() => (this.state.billing() === 'annual' ? 'un año' : 'tres meses'));
  readonly pay = computed(() => firstPayment(this.plan(), this.setup(), this.state.billing(), this.state.currency()));
  /** Qué se cobra después de hoy. */
  readonly later = computed(() => {
    const plan = this.m(this.pay().plan);
    if (this.state.billing() === 'monthly') return `Desde el mes 2: ${plan} al mes. `;
    return 'No hay más cobros hasta que termine tu periodo. ';
  });

  m(n: number): string {
    return money(n, this.state.currency());
  }

  constructor() {
    const seo = inject(SeoService);
    const site = environment.siteUrl.replace(/\/$/, '');
    const url = `${site}/${PRICING_PATH}`;
    const usd = PLANS[0].prices!.usd.monthly;
    const pen = PLANS[0].prices!.pen.monthly;
    const description = `Precios de Maya CRM: planes desde US$${usd} o S/ ${pen} + IGV al mes, por equipo y sin permanencia. Compara planes y calcula tu primer pago.`;
    seo.apply({ title: 'Precios de Maya CRM: planes y costo por equipo', description, path: `/${PRICING_PATH}`, image: '/og-image.png', siteUrl: environment.siteUrl });
    seo.setJsonLd('product', {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'Maya CRM',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      url: site,
      offers: this.plans.flatMap((p) =>
        (['usd', 'pen'] as const).map((c) => ({
          '@type': 'Offer',
          name: `Plan ${p.name}`,
          price: p.prices![c].monthly,
          priceCurrency: c.toUpperCase(),
          url,
          priceSpecification: {
            '@type': 'UnitPriceSpecification', price: p.prices![c].monthly, priceCurrency: c.toUpperCase(), unitCode: 'MON', valueAddedTaxIncluded: false,
          },
        })),
      ),
    });
    seo.setJsonLd('faq', {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: this.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    });
    seo.setJsonLd('breadcrumb', {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${site}/` },
        { '@type': 'ListItem', position: 2, name: 'Precios', item: url },
      ],
    });
  }
}
