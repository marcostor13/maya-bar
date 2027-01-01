import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideAngularModule, ArrowRight, ChevronRight } from 'lucide-angular';
import { SeoService } from '../../shared/seo';
import { environment } from '../../../environments/environment';
import { ContentShellComponent } from './content-shell';
import { waDemoUrl } from './wa-link';
import { longDate } from './content-page';
import { fmtNum, fmtUsd } from './facts';
import { CALC_MARKETS, FREE_SERVICE_PER_MONTH, WA_EFFECTIVE, WA_RATES, WaCounts, toCount, waEstimate } from './wa-cost';

export const CALCULATOR_PATH = 'herramientas/calculadora-costo-whatsapp';
const PRICING_URL = 'https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing';

type Field = keyof WaCounts;
const FIELDS: { key: Field; label: string; hint: string }[] = [
  { key: 'marketing', label: 'Mensajes de marketing', hint: 'Promociones, lanzamientos, invitaciones' },
  { key: 'utility', label: 'Mensajes de utilidad', hint: 'Confirmaciones, recordatorios, estado del pedido' },
  { key: 'authentication', label: 'Mensajes de autenticación', hint: 'Códigos de verificación' },
  { key: 'service', label: 'Respuestas a clientes (servicio)', hint: `Texto libre dentro de las 24 h; los primeros ${fmtNum(FREE_SERVICE_PER_MONTH)} al mes son gratis` },
];

export const CALC_FAQS = [
  {
    q: '¿Cuánto cuesta un mensaje de WhatsApp API en Perú?',
    a: `Según la tarifa de lista de Meta vigente desde el ${longDate(WA_EFFECTIVE)}, un mensaje de marketing entregado a un número de Perú cuesta ${fmtUsd(WA_RATES['Perú'][0])} uno de utilidad ${fmtUsd(WA_RATES['Perú'][1])} y uno de autenticación ${fmtUsd(WA_RATES['Perú'][2])}.`,
  },
  {
    q: '¿Qué mensajes son gratis?',
    a: `Los que te envían los clientes, los primeros ${fmtNum(FREE_SERVICE_PER_MONTH)} mensajes de servicio al mes por número y los que envías durante la ventana gratuita de hasta 7 días que abre un anuncio de clic a WhatsApp si respondes dentro de las 24 horas.`,
  },
  {
    q: '¿De qué país es la tarifa que se cobra?',
    a: 'Del país del destinatario, según el prefijo de su número; no del país de tu empresa.',
  },
  {
    q: '¿Esta calculadora incluye descuentos por volumen?',
    a: 'No. Usa la tarifa de lista. Meta aplica descuentos por volumen en utilidad y autenticación, así que el costo real puede ser menor si envías mucho.',
  },
  {
    q: '¿Maya CRM cobra un recargo por mensaje?',
    a: 'No. Con Maya CRM pagas los mensajes directamente a Meta, a su tarifa; Maya no les suma nada.',
  },
];

/** Calculadora pública del costo de WhatsApp Business Platform (HU92). */
@Component({
  selector: 'app-wa-calculator',
  standalone: true,
  imports: [RouterLink, LucideAngularModule, ContentShellComponent],
  template: `
    <app-content-shell>
      <nav class="crumbs" aria-label="Ruta de navegación">
        <a routerLink="/">Inicio</a>
        <lucide-icon [img]="ChevronRight" [size]="14" aria-hidden="true" />
        <a routerLink="/recursos">Recursos</a>
        <lucide-icon [img]="ChevronRight" [size]="14" aria-hidden="true" />
        <span>Herramientas</span>
      </nav>

      <article>
        <h1>Calculadora del costo de WhatsApp Business API</h1>
        <p class="updated">Tarifas de Meta vigentes desde el <time [attr.datetime]="effective">{{ effectiveLong }}</time></p>
        <p class="answer">{{ answer }}</p>

        <section class="card calc" aria-labelledby="calc-title">
          <h2 id="calc-title">Calcula tu costo mensual</h2>
          <div class="field">
            <label for="calc-market">País de tus clientes</label>
            <select id="calc-market" class="select" [value]="market()" (change)="market.set($any($event.target).value)">
              @for (m of markets; track m) { <option [value]="m">{{ m }}</option> }
            </select>
          </div>
          <div class="grid">
            @for (f of fields; track f.key) {
              <div class="field">
                <label [for]="'calc-' + f.key">{{ f.label }}</label>
                <input class="input" type="number" inputmode="numeric" min="0" [id]="'calc-' + f.key"
                  [value]="counts()[f.key] || ''" placeholder="0" (input)="set(f.key, $any($event.target).value)" />
                <small>{{ f.hint }}</small>
              </div>
            }
          </div>
          <div class="result" aria-live="polite">
            <p class="total">Total estimado: <strong>{{ usd(estimate().total) }}</strong> al mes</p>
            <ul>
              <li>Marketing: {{ usd(estimate().marketing) }}</li>
              <li>Utilidad: {{ usd(estimate().utility) }}</li>
              <li>Autenticación: {{ usd(estimate().authentication) }}</li>
              <li>Servicio: {{ usd(estimate().service) }} ({{ num(estimate().billableService) }} cobrados después de los {{ num(free) }} gratis)</li>
            </ul>
          </div>
          <p class="note">Precio de lista de Meta en USD por mensaje entregado, para un número. No incluye descuentos por volumen ni impuestos.</p>
        </section>

        <section class="block">
          <h2>Tarifas por país</h2>
          <div class="table-wrap">
            <table>
              <thead><tr><th scope="col">País</th><th scope="col">Marketing</th><th scope="col">Utilidad y servicio</th><th scope="col">Autenticación</th></tr></thead>
              <tbody>
                @for (r of table; track r.market) {
                  <tr><th scope="row">{{ r.market }}</th><td>{{ r.marketing }}</td><td>{{ r.utility }}</td><td>{{ r.auth }}</td></tr>
                }
              </tbody>
            </table>
          </div>
          <p class="note">Fuente: <a [href]="pricingUrl" target="_blank" rel="noopener">Meta, precios de WhatsApp Business Platform</a>. Meta solo cambia sus tarifas el día 1 de cada trimestre.</p>
        </section>

        <section class="block">
          <h2>Preguntas frecuentes</h2>
          @for (f of faqs; track f.q) {
            <details class="faq"><summary>{{ f.q }}</summary><p>{{ f.a }}</p></details>
          }
        </section>

        <p class="more">¿Quieres el detalle con ejemplos? Lee <a routerLink="/guias/costo-mensajes-whatsapp-peru">cuánto cuesta enviar mensajes de WhatsApp en Perú</a> y <a routerLink="/guias/ventana-24-horas-whatsapp">cómo funciona la ventana de 24 horas</a>.</p>
      </article>

      <section class="card cta">
        <h2>Envía y responde por WhatsApp desde un solo CRM</h2>
        <p>Maya CRM usa la API oficial, estima el costo de cada envío y no les suma recargo a los mensajes de Meta.</p>
        <div class="cta-actions">
          <a class="btn btn-primary btn-lg" [href]="demoUrl" target="_blank" rel="noopener">Pide tu demo <lucide-icon [img]="ArrowRight" [size]="18" /></a>
          <a class="btn btn-secondary btn-lg" routerLink="/demo">Explora la demo sin registrarte</a>
        </div>
      </section>
    </app-content-shell>
  `,
  styles: [
    `
      .crumbs { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 13px; color: var(--color-ink); margin-bottom: 20px; }
      .crumbs a { color: var(--color-ink); text-decoration: none; }
      h1 { font-family: var(--font-heading); font-size: clamp(34px, 5.4vw, 60px); font-weight: 800; letter-spacing: -0.03em; line-height: 1; color: var(--color-ink); margin: 0 0 16px; text-wrap: balance; }
      .updated { color: var(--color-ink); font-size: 13px; margin: 0 0 24px; }
      .answer { font-size: 18px; line-height: 1.7; color: var(--color-text-main); background: var(--color-white); border-left: 4px solid var(--color-brand); border-radius: var(--radius-md, 12px); padding: 20px 24px; margin: 0 0 32px; box-shadow: var(--shadow-sm); }
      h2 { font-family: var(--font-heading); font-size: 24px; color: var(--color-text-main); margin: 0 0 14px; }
      h3 { font-family: var(--font-heading); font-size: 17px; color: var(--color-text-main); margin: 0 0 6px; }
      p, li { color: var(--color-text-main); line-height: 1.7; font-size: 16px; }
      .calc { padding: 24px; margin-bottom: 36px; display: grid; gap: 16px; }
      .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; }
      .field { display: grid; gap: 6px; }
      .field label { font-weight: 600; font-size: 14px; color: var(--color-text-main); }
      .field small { color: var(--color-text-muted); font-size: 12px; line-height: 1.4; }
      .result { background: var(--color-bg-app); border-radius: var(--radius-lg); padding: 16px 20px; }
      .result ul { margin: 8px 0 0; padding-left: 20px; }
      .result li { font-size: 14px; }
      .total { margin: 0; font-size: 18px; }
      .total strong { color: var(--color-brand); font-size: 22px; }
      .block { margin-bottom: 36px; }
      .table-wrap { overflow-x: auto; border: 1px solid var(--color-border); border-radius: var(--radius-lg); background: var(--color-white); }
      table { width: 100%; border-collapse: collapse; font-size: 14px; min-width: 480px; }
      th, td { text-align: left; padding: 12px 16px; border-bottom: 1px solid var(--color-border); color: var(--color-text-main); }
      thead th { background: var(--color-bg-app); font-weight: 600; }
      tr:last-child th, tr:last-child td { border-bottom: none; }
      .note { font-size: 13px; color: var(--color-text-muted); margin: 8px 0 0; }
      .note a, .more a { color: var(--color-brand); }
      .faq summary { cursor: pointer; font: 600 16px var(--font-heading); color: var(--color-text-main); }
      .faq[open] summary { margin-bottom: 8px; }
      .faq { padding: 16px 0; border-bottom: 1px solid var(--color-border); }
      .faq:last-child { border-bottom: none; }
      .faq p { margin: 0; }
      .cta { padding: 28px; margin: 8px 0 40px; text-align: center; }
      .cta-actions { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; margin-top: 16px; }
      @media (max-width: 640px) {
        .answer { font-size: 16px; padding: 16px 18px; }
        h2 { font-size: 20px; }
        .calc, .cta { padding: 20px 16px; }
        .cta-actions .btn { width: 100%; justify-content: center; }
      }
    `,
  ],
})
export class WaCalculatorComponent {
  readonly demoUrl = waDemoUrl(environment.whatsappNumber, 'la calculadora de costo de WhatsApp');
  readonly ArrowRight = ArrowRight;
  readonly ChevronRight = ChevronRight;
  readonly markets = CALC_MARKETS;
  readonly fields = FIELDS;
  readonly faqs = CALC_FAQS;
  readonly free = FREE_SERVICE_PER_MONTH;
  readonly effective = WA_EFFECTIVE;
  readonly effectiveLong = longDate(WA_EFFECTIVE);
  readonly pricingUrl = PRICING_URL;
  readonly usd = fmtUsd;
  readonly num = fmtNum;

  readonly answer = `Con la API oficial de WhatsApp, Meta cobra por cada mensaje que la empresa envía y se entrega, según la categoría y el país del destinatario. En Perú, desde el ${longDate(WA_EFFECTIVE)}, un mensaje de marketing cuesta ${fmtUsd(WA_RATES['Perú'][0])} y uno de utilidad ${fmtUsd(WA_RATES['Perú'][1])}; lo que escribe el cliente no se cobra y los primeros ${fmtNum(FREE_SERVICE_PER_MONTH)} mensajes de servicio al mes por número son gratis. Elige el país y la cantidad de mensajes para estimar tu costo mensual.`;

  readonly table = CALC_MARKETS.map((m) => {
    const r = WA_RATES[m];
    return { market: m, marketing: fmtUsd(r[0]), utility: fmtUsd(r[1]), auth: fmtUsd(r[2]) };
  });

  readonly market = signal<string>('Perú');
  readonly counts = signal<WaCounts>({ marketing: 1000, utility: 500, authentication: 0, service: 1500 });
  readonly estimate = computed(() => waEstimate(WA_RATES[this.market()] ?? WA_RATES['Otros'], this.counts()));

  set(key: Field, value: unknown): void {
    this.counts.update((c) => ({ ...c, [key]: toCount(value) }));
  }

  constructor() {
    const seo = inject(SeoService);
    const site = environment.siteUrl.replace(/\/$/, '');
    seo.apply({
      title: 'Calculadora del costo de WhatsApp Business API (2026)',
      description: 'Calcula gratis cuánto cuesta enviar mensajes por la API de WhatsApp en Perú, México, Colombia y más países, con las tarifas oficiales de Meta.',
      path: `/${CALCULATOR_PATH}`,
      image: '/og-image.png',
      siteUrl: environment.siteUrl,
    });
    seo.setJsonLd('app', {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Calculadora del costo de WhatsApp Business API',
      url: `${site}/${CALCULATOR_PATH}`,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      inLanguage: 'es',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      dateModified: WA_EFFECTIVE,
      publisher: { '@type': 'Organization', name: 'Maya CRM', url: site },
    });
    seo.setJsonLd('faq', {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: CALC_FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    });
  }
}
