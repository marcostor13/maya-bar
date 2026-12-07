import { TestBed } from '@angular/core/testing';
import { RESPONSE_INIT } from '@angular/core';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TenantLegalComponent } from './tenant-legal';
import { ToastService } from '../../shared/toast';
import type { PublicLegalProfile } from './tenant-legal.data';

const profile: PublicLegalProfile = {
  slug: 'sol', name: 'Bodega Sol', legalName: 'Bodega Sol SAC', ruc: '20123456789',
  address: 'Av. Lima 123', privacyEmail: 'privacidad@sol.pe', retentionMonths: 24, updatedAt: '2026-12-01T15:00:00Z',
};
const toast = { success: vi.fn(), error: vi.fn() };

function create(data: Record<string, unknown>) {
  const init: { status?: number } = {};
  TestBed.configureTestingModule({
    imports: [TenantLegalComponent],
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: ToastService, useValue: toast },
      { provide: RESPONSE_INIT, useValue: init },
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { data, paramMap: convertToParamMap({ slug: 'sol' }), url: [] } },
      },
    ],
  });
  const fixture = TestBed.createComponent(TenantLegalComponent);
  fixture.detectChanges();
  return { fixture, init, el: fixture.nativeElement as HTMLElement };
}

describe('TenantLegalComponent (HU105)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('C2: pinta la privacidad con los datos de la empresa', () => {
    const { el, init } = create({ doc: 'privacy', profile });
    expect(el.querySelector('h1')?.textContent).toContain('Política de privacidad');
    expect(el.textContent).toContain('Bodega Sol SAC (RUC 20123456789)');
    expect(el.textContent).toContain('Maya CRM');
    expect(init.status).toBeUndefined();
  });

  it('C3: sin ficha pública responde 404 y muestra "no disponible"', () => {
    const { el, init } = create({ doc: 'privacy', profile: null });
    expect(el.textContent).toContain('Página no disponible');
    expect(init.status).toBe(404);
  });

  it('un fallo de la API que no es 404 responde 503, no "no existe"', () => {
    const { el, init } = create({ doc: 'privacy', profile: 'unavailable' });
    expect(el.textContent).toContain('No pudimos cargar esta página');
    expect(init.status).toBe(503);
  });

  it('C5: la página de eliminación envía la solicitud y muestra el código', () => {
    const { fixture, el } = create({ doc: 'deletion', profile });
    const c = fixture.componentInstance;
    c.phone = '999 888 777';
    // En pruebas no hay clave de Turnstile que exigir si el entorno no la trae.
    c.captcha.set('tok');
    c.submit();
    const req = TestBed.inject(HttpTestingController).expectOne((r) => r.url.endsWith('/public/legal/sol/data-deletion'));
    expect(req.request.body).toMatchObject({ phone: '999 888 777', captchaToken: 'tok' });
    req.flush({ code: 'ABCDEFGHJK', status: 'pending' });
    fixture.detectChanges();
    expect(el.textContent).toContain('ABCDEFGHJK');
    expect(toast.success).toHaveBeenCalled();
  });

  it('muestra el estado de una solicitud sin datos personales', () => {
    const { el } = create({
      doc: 'deletion', statusPage: true, profile,
      status: { code: 'ABCDEFGHJK', status: 'done', createdAt: '2026-12-01T15:00:00Z', resolvedAt: '2026-12-02T15:00:00Z' },
    });
    expect(el.textContent).toContain('Completada');
    expect(el.textContent).toContain('ABCDEFGHJK');
  });

  it('un código inexistente responde 404', () => {
    const { el, init } = create({ doc: 'deletion', statusPage: true, profile, status: null });
    expect(el.textContent).toContain('No encontramos una solicitud');
    expect(init.status).toBe(404);
  });
});
