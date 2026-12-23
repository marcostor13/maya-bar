import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import CATALOG from '../../shared/catalog.generated.json';
import { WaCalculatorComponent } from './calculator';
import { CALC_MARKETS, FREE_SERVICE_PER_MONTH, WA_EFFECTIVE, WA_RATES, toCount, waEstimate } from './wa-cost';

describe('Calculadora del costo de WhatsApp (HU92)', () => {
  it('C1: las tarifas salen del catálogo generado desde el backend', () => {
    expect(WA_EFFECTIVE).toBe(CATALOG.waRates.effective);
    expect(WA_RATES['Perú']).toEqual([0.0703, 0.03, 0.03, null]);
    for (const m of CALC_MARKETS) expect(WA_RATES[m], m).toHaveLength(4);
  });

  it('C2: Perú, 1.000 de marketing y 2.000 de servicio = US$ 100,30', () => {
    const e = waEstimate(WA_RATES['Perú'], { marketing: 1000, utility: 0, authentication: 0, service: 2000 });
    expect(e.marketing).toBe(70.3);
    expect(e.billableService).toBe(2000 - FREE_SERVICE_PER_MONTH);
    expect(e.service).toBe(30);
    expect(e.total).toBe(100.3);
  });

  it('C2: el servicio dentro de los gratis no cuesta', () => {
    expect(waEstimate(WA_RATES['Perú'], { marketing: 0, utility: 0, authentication: 0, service: 800 }).total).toBe(0);
  });

  it('C3: cantidades inválidas valen 0', () => {
    expect(toCount('-5')).toBe(0);
    expect(toCount('abc')).toBe(0);
    expect(toCount('')).toBe(0);
    expect(toCount(undefined)).toBe(0);
    expect(toCount('1.500')).toBe(1500);
    expect(toCount('12,7')).toBe(12);
    expect(toCount('2.5')).toBe(2);
  });

  describe('página', () => {
    const render = async () => {
      await TestBed.configureTestingModule({ imports: [WaCalculatorComponent], providers: [provideRouter([])] }).compileComponents();
      const f = TestBed.createComponent(WaCalculatorComponent);
      f.detectChanges();
      return f;
    };

    it('C2: recalcula al cambiar país y cantidades', async () => {
      const f = await render();
      const el = f.nativeElement as HTMLElement;
      const input = el.querySelector<HTMLInputElement>('#calc-marketing')!;
      input.value = '1000';
      input.dispatchEvent(new Event('input'));
      for (const k of ['utility', 'authentication', 'service']) {
        const i = el.querySelector<HTMLInputElement>(`#calc-${k}`)!;
        i.value = k === 'service' ? '2000' : '0';
        i.dispatchEvent(new Event('input'));
      }
      f.detectChanges();
      expect(el.querySelector('.total strong')?.textContent).toBe('US$ 100,30');
      const sel = el.querySelector<HTMLSelectElement>('#calc-market')!;
      sel.value = 'Colombia';
      sel.dispatchEvent(new Event('change'));
      f.detectChanges();
      expect(el.querySelector('.total strong')?.textContent).toBe('US$ 13,30');
    });

    it('C4–C6: tabla, preguntas, JSON-LD, demo y accesibilidad', async () => {
      const f = await render();
      const el = f.nativeElement as HTMLElement;
      expect(el.querySelectorAll('tbody tr').length).toBe(CALC_MARKETS.length);
      expect(el.querySelectorAll('.faq').length).toBeGreaterThanOrEqual(4);
      expect(el.querySelector('a[href="/demo"]')).toBeTruthy();
      const wa = el.querySelector<HTMLAnchorElement>('.cta-actions a[href^="https://wa.me/"]')!;
      expect(new URL(wa.href).searchParams.get('text')).toContain('calculadora');
      expect(el.querySelector('[aria-live="polite"]')).toBeTruthy();
      for (const i of el.querySelectorAll('input, select')) expect(el.querySelector(`label[for="${i.id}"]`), i.id).toBeTruthy();
      const types = [...document.head.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent!)['@type']);
      expect(types).toEqual(expect.arrayContaining(['WebApplication', 'FAQPage']));
    });
  });
});
