import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RenderMode } from '@angular/ssr';
import { routes } from '../../app.routes';
import { serverRoutes } from '../../app.routes.server';
import CATALOG from '../../shared/catalog.generated.json';
import { CONTENT_PAGES } from '../content/content.data';
import { buildLlms, buildSitemap } from '../content/seo-files';
import { SETUP_PACKAGES } from '../landing/landing.data';
import { PricingComponent } from './pricing';
import { PricingState } from './pricing-state';
import { addonTotal, firstPayment, money } from './pricing.math';

const SITE = 'https://mayacrm.site';

describe('Página de precios (HU136)', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false })));
  afterEach(() => vi.unstubAllGlobals());

  async function render() {
    try { localStorage.setItem('maya-landing-currency', 'pen'); } catch { /* sin almacenamiento */ }
    await TestBed.configureTestingModule({ imports: [PricingComponent], providers: [provideRouter([])] }).compileComponents();
    const f = TestBed.createComponent(PricingComponent);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    return { f, el: f.nativeElement as HTMLElement, state: TestBed.inject(PricingState) };
  }

  it('C12: las páginas nuevas están en las rutas, el prerender, el sitemap y llms.txt', () => {
    for (const path of ['precios', 'cambios-y-devoluciones', 'libro-de-reclamaciones', 'terminos']) {
      expect(routes.some((r) => r.path === path), path).toBe(true);
      expect(serverRoutes.find((r) => r.path === path)?.renderMode, path).toBe(RenderMode.Prerender);
      expect(buildSitemap(SITE, CONTENT_PAGES)).toContain(`<loc>${SITE}/${path}</loc>`);
      expect(buildLlms('# Maya CRM', SITE, CONTENT_PAGES)).toContain(`${SITE}/${path}`);
    }
  });

  it('C10: el primer pago suma como el checkout (IGV solo en soles, crédito anual del 10 %)', () => {
    // Mensual: hoy solo la implementación. 990 + 18 % = 1.168,20; Recepción IA 449 + 18 % = 529,82.
    expect(firstPayment('recepcion', 'puesta', 'monthly', 'pen')).toEqual({ plan: 529.82, setup: 1168.2, setupDiscount: 0, today: 1168.2 });
    // Anual: 4490 → 5298,20; 990 − 449 = 541 → 638,38.
    expect(firstPayment('recepcion', 'puesta', 'annual', 'pen')).toEqual({ plan: 5298.2, setup: 638.38, setupDiscount: 449, today: 5936.58 });
    // 10 % de 7.990.
    expect(firstPayment('clinica', 'puesta', 'annual', 'pen').setupDiscount).toBe(799);
    expect(firstPayment('recepcion', 'pro', 'quarterly', 'usd')).toEqual({ plan: 396, setup: 599, setupDiscount: 0, today: 995 });
  });

  it('formatea con punto de miles y coma decimal', () => {
    expect(money(5298.2, 'pen')).toBe('S/ 5.298,20');
    expect(money(1690, 'usd')).toBe('US$1.690');
  });

  it('C10: en soles cada plan muestra su total con IGV', async () => {
    const { el } = await render();
    const card = el.querySelector('[data-buy="recepcion"]')!.closest('.plan-card')!;
    expect(card.textContent).toContain('S/ 449');
    expect(card.textContent).toContain('S/ 529,82 con IGV cada mes');
  });

  it('C10: la calculadora sigue el plan, el paquete y el periodo, y lleva al checkout', async () => {
    const { f, el, state } = await render();
    const today = () => el.querySelector('[data-test="hoy"]')!.textContent;
    expect(today()).toBe('S/ 1.168,20');
    el.querySelector<HTMLButtonElement>('[data-pkg="pro"]')!.click();
    el.querySelector<HTMLButtonElement>('[data-plan="clinica"]')!.click();
    state.billing.set('annual');
    f.detectChanges();
    expect(today()).toBe(money(firstPayment('clinica', 'pro', 'annual', 'pen').today, 'pen'));
    const href = el.querySelector('[data-setup]')!.getAttribute('href')!;
    for (const q of ['plan=clinica', 'implementacion=pro', 'periodo=anual', 'moneda=PEN']) expect(href).toContain(q);
  });

  it('C10: implementación y complementos muestran el total con IGV en soles', async () => {
    const { el } = await render();
    expect(el.querySelector('#implementacion')!.textContent).toContain('S/ 1.168,20 con IGV');
    expect(el.querySelector('#implementacion')!.textContent).toContain('S/ 4.708,20 con IGV');
    expect(el.querySelector('.addons')!.textContent).toContain('S/ 46,02/mes');
    expect(addonTotal('extra_user', 'usd')).toBe('US$12/mes');
  });

  it('C10: la comparativa sale del catálogo', async () => {
    const { el } = await render();
    const row = [...el.querySelectorAll('tbody tr')].find((r) => r.textContent!.includes('Campañas masivas de WhatsApp'))!;
    const plans = CATALOG.plans.filter((p) => !p.custom);
    expect([...row.querySelectorAll('td')].map((d) => d.textContent!.trim() === 'Incluido')).toEqual(
      plans.map((p) => (p.features as string[]).includes('whatsapp-campaigns')),
    );
  });

  it('HU101: la implementación va con toda cuenta nueva, sin opción de saltársela', async () => {
    const { el } = await render();
    expect(el.textContent).not.toMatch(/Autoservicio|Lo configuras tú|prueba gratis/i);
    expect(SETUP_PACKAGES.map((p) => p.id)).toEqual(['puesta', 'pro']);
    const faq = [...document.head.querySelectorAll('script[type="application/ld+json"]')]
      .map((s) => JSON.parse(s.textContent!))
      .find((x) => x['@type'] === 'FAQPage');
    const q = (faq.mainEntity as { name: string; acceptedAnswer: { text: string } }[]).find((x) => x.name === '¿Tengo que pagar la implementación?')!;
    expect(q.acceptedAnswer.text).toMatch(/^Sí\. Toda cuenta nueva incluye una implementación/);
    expect(q.acceptedAnswer.text).toContain('hoy pagas solo la implementación');
  });
});
