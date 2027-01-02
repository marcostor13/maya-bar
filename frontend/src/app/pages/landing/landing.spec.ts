import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ALT_NAMES, LandingComponent } from './landing';
import { ACTS, PLANS, ADDONS, SETUP_PACKAGES } from './landing.data';
import { PricingState } from '../pricing/pricing-state';
import { SOCIAL_LINKS } from '../../shared/company';
import CATALOG from '../../shared/catalog.generated.json';

/** HU56: precios de la landing desde el catálogo. */
describe('Landing: precios (HU56)', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
  });
  afterEach(() => vi.unstubAllGlobals());

  async function render() {
    await TestBed.configureTestingModule({
      imports: [LandingComponent],
      providers: [provideRouter([])],
    }).compileComponents();
    const f = TestBed.createComponent(LandingComponent);
    f.detectChanges();
    await f.whenStable();
    return { f, el: f.nativeElement as HTMLElement };
  }

  it('C1: el HTML trae los precios en soles de Recepción IA y Clínica', async () => {
    const { el } = await render();
    const text = el.textContent!;
    expect(text).toContain('S/ 449');
    expect(text).toContain('S/ 799');
  });

  it('HU87 C5: no ofrece prueba gratis y los CTA llevan a la demo por WhatsApp o al checkout', async () => {
    const { el } = await render();
    expect(el.textContent).not.toMatch(/14 d[ií]as|prueba gratis|sin tarjeta|Crear cuenta/i);
    expect(el.querySelector('a[href*="/register"]')).toBeNull();
    expect(el.querySelectorAll('a[href*="wa.me/"]').length).toBeGreaterThan(2);
  });

  it('HU90: "Ver demo" lleva a /demo en la cabecera, el hero y el cierre', async () => {
    const { el } = await render();
    const demo = Array.from(el.querySelectorAll('a[href="/demo"]'));
    expect(demo.length).toBeGreaterThanOrEqual(3);
    expect(demo.every(a => a.textContent?.includes('Ver demo'))).toBe(true);
  });

  it('C2: el botón de Recepción IA en anual lleva al checkout de Recepción IA anual', async () => {
    const { f, el } = await render();
    const annual = [...el.querySelectorAll('.billing-toggle button')].find(b => b.textContent!.includes('Anual')) as HTMLButtonElement;
    annual.click();
    f.detectChanges();
    const href = el.querySelector('[data-buy="recepcion"]')!.getAttribute('href')!;
    expect(href).toContain('/checkout?plan=recepcion&periodo=anual');
  });

  it('HU77: en anual tacha el precio mensual de lista y muestra el sello de pago seguro', async () => {
    const { f, el } = await render();
    expect(el.querySelector('.plan-price .was')).toBeNull();
    // El mensual es suscripción: solo tarjetas.
    expect(el.querySelector('.pay-trust [title="Yape"]')).toBeNull();
    const annual = [...el.querySelectorAll('.billing-toggle button')].find(b => b.textContent!.includes('Anual')) as HTMLButtonElement;
    annual.click();
    f.detectChanges();
    const recepcion = CATALOG.plans.find(p => p.id === 'recepcion')!.prices.USD!;
    const card = el.querySelector('[data-buy="recepcion"]')!.closest('.plan-card')!;
    expect(card.querySelector('.was')!.textContent).toContain(String(recepcion.monthly));
    expect(el.querySelector('.pay-trust [aria-label="Mercado Pago"]')).not.toBeNull();
    expect(el.querySelector('.pay-trust [title="Yape"]')).not.toBeNull();
  });

  it('trimestral muestra el equivalente mensual con el −5 % y el total del trimestre', async () => {
    const { f, el } = await render();
    const q = [...el.querySelectorAll('.billing-toggle button')].find(b => b.textContent!.includes('Trimestral')) as HTMLButtonElement;
    q.click();
    f.detectChanges();
    const recepcion = CATALOG.plans.find(p => p.id === 'recepcion')!.prices.USD!;
    expect(el.textContent).toContain(`US$${recepcion.quarterly} cada 3 meses`);
    expect(el.querySelector('[data-buy="recepcion"]')!.getAttribute('href')).toContain('periodo=trimestral');
  });

  it('en soles (zona de Lima) el botón lleva moneda=PEN y el precio de Recepción IA en S/', async () => {
    const tz = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ timeZone: 'America/Lima' } as Intl.ResolvedDateTimeFormatOptions);
    try { localStorage.removeItem('maya-landing-currency'); } catch { /* sin almacenamiento */ }
    const { f, el } = await render();
    f.detectChanges();
    tz.mockRestore();
    expect(el.querySelector('[data-buy="recepcion"]')!.getAttribute('href')).toContain('moneda=PEN');
    const recepcion = CATALOG.plans.find(p => p.id === 'recepcion')!.prices.PEN!;
    expect(el.textContent).toContain(String(recepcion.monthly));
  });

  it('muestra los cupos fundador con el enlace al checkout con el cupón', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ active: true, remaining: 37 }) }));
    const { f, el } = await render();
    await new Promise(r => setTimeout(r));
    f.detectChanges();
    const banner = el.querySelector('.founder')!;
    expect(banner.textContent).toContain('37');
    expect(banner.querySelector('a')!.getAttribute('href')).toContain('cupon=FUNDADOR');
  });

  it('C3: planes, add-ons e implementación salen del catálogo generado', () => {
    for (const id of ['recepcion', 'clinica']) {
      const c = CATALOG.plans.find(p => p.id === id)!;
      const p = PLANS.find(x => x.id === id)!;
      expect(p.prices).toEqual({ usd: c.prices.USD, pen: c.prices.PEN });
    }
    expect(ADDONS.map((a) => a.name)).toEqual(CATALOG.addons.map((a) => a.name));
    expect(SETUP_PACKAGES[0].price.pen).toBe(`S/ ${CATALOG.setup.packages[0].price.PEN}`);
    // Las cifras del copy también salen del catálogo.
    const recepcion = CATALOG.plans.find(p => p.id === 'recepcion')!;
    const features = PLANS.find(x => x.id === 'recepcion')!.features.join(' ');
    expect(features).toContain(`${recepcion.limits.aiAgents} agente de IA`);
  });
  it('HU95 C5: la marca declara sus variantes y la FAQ responde "¿Qué es Maya CRM?"', async () => {
    await render();
    const ld = [...document.head.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent!));
    for (const type of ['SoftwareApplication', 'Organization', 'WebSite']) {
      expect(ld.find((x) => x['@type'] === type)?.alternateName, type).toEqual(ALT_NAMES);
    }
    const faq = ld.find((x) => x['@type'] === 'FAQPage');
    expect(faq.mainEntity[0].name).toBe('¿Qué es Maya CRM?');
  });

  it('HU126: conexión oficial con Meta en el hero, la FAQ y el JSON-LD', async () => {
    const { el } = await render();
    const link = el.querySelector('[data-test="hero-official"]')!;
    expect(link.textContent).toContain('App aprobada por Meta');
    expect(link.getAttribute('href')).toBe('/integraciones/whatsapp-instagram-messenger');
    const ld = [...document.head.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent!));
    const app = ld.find((x) => x['@type'] === 'SoftwareApplication');
    expect(app.featureList).toEqual(expect.arrayContaining(['API oficial de WhatsApp Business Platform', 'Mensajes directos de Instagram', 'Messenger']));
    const org = ld.find((x) => x['@type'] === 'Organization');
    expect(org.knowsAbout).toEqual(['WhatsApp Business Platform', 'Instagram Messaging', 'Messenger Platform']);
    const faq = ld.find((x) => x['@type'] === 'FAQPage');
    expect(faq.mainEntity.map((q: { name: string }) => q.name)).toContain('¿La conexión con WhatsApp, Instagram y Messenger es oficial?');
  });

  it('HU101 C3: cada plan dice lo que se paga hoy según el periodo', async () => {
    const { f, el } = await render();
    expect(el.querySelector('[data-today="recepcion"]')!.textContent).toContain(
      'Hoy pagas solo la implementación',
    );
    expect(el.querySelector('[data-today="recepcion"]')!.textContent).toContain('desde el mes 2');
    TestBed.inject(PricingState).billing.set('annual');
    f.detectChanges();
    const annual = el.querySelector('[data-today="recepcion"]')!.textContent!;
    expect(annual).toContain('Hoy pagas el año más la implementación');
    expect(annual).toContain(`${Math.round(CATALOG.setup.annualCredit * 100)} % del año`);
    expect(el.querySelector('[data-today="empresa"]')).toBeNull();
  });

  it('HU136 C7: el pie muestra legales, el aviso del Libro de Reclamaciones y las redes con su enlace', async () => {
    const { el } = await render();
    const footer = el.querySelector('app-site-footer')!;
    for (const href of ['/terminos', '/cambios-y-devoluciones', '/privacidad', '/libro-de-reclamaciones'])
      expect(footer.querySelector(`nav a[href="${href}"]`), href).not.toBeNull();
    expect(footer.querySelector('[data-test="libro"]')!.getAttribute('href')).toBe('/libro-de-reclamaciones');
    expect([...footer.querySelectorAll('[data-social]')].map((a) => a.getAttribute('href'))).toEqual(SOCIAL_LINKS.map((s) => s.url));
    expect(SOCIAL_LINKS.map((s) => s.id).sort()).toEqual(['facebook', 'instagram', 'linkedin', 'tiktok', 'youtube']);
    expect(footer.querySelector('[data-test="proveedor"]')!.textContent).toContain('Lima');
    expect(el.querySelector('#precios a[href="/precios"]')).not.toBeNull();
  });

  it('HU136 C11: la portada se lee en menos de 750 palabras', async () => {
    const { el } = await render();
    const main = el.querySelector('main')!;
    expect(main.textContent!.trim().split(/\s+/).length).toBeLessThan(750);
  });
});

/** HU152: la portada explica el producto sin depender de las animaciones. */
describe('Landing: rediseño (HU152)', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false })));
  afterEach(() => vi.unstubAllGlobals());

  async function render() {
    await TestBed.configureTestingModule({ imports: [LandingComponent], providers: [provideRouter([])] }).compileComponents();
    const f = TestBed.createComponent(LandingComponent);
    f.detectChanges();
    await f.whenStable();
    return f.nativeElement as HTMLElement;
  }

  it('C1: el único h1 nombra la clínica y la cita', async () => {
    const h1 = (await render()).querySelectorAll('h1');
    expect(h1.length).toBe(1);
    expect(h1[0].textContent).toMatch(/clínica.*cita/i);
  });

  it('C2: cada acto tiene su título en el DOM y la palabra gigante no se lee dos veces', async () => {
    const el = await render();
    expect(el.querySelectorAll('.act').length).toBe(ACTS.length);
    for (const a of ACTS) {
      const act = el.querySelector(`#${a.id}`)!;
      expect(act.querySelector('h2')!.textContent).toBe(a.title);
      expect(act.textContent).toContain(a.body);
      expect(act.querySelector('.word')!.getAttribute('aria-hidden')).toBe('true');
    }
  });

  it('R6: no promete recordatorios automáticos, que aún no existen', async () => {
    expect((await render()).querySelector('main')!.textContent).not.toMatch(/recordatorio/i);
  });
});
