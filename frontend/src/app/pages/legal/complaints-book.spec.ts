import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { ToastService } from '../../shared/toast';
import { ComplaintsBookComponent } from './complaints-book';

const SHEET = {
  code: '000000007-2026', type: 'reclamo', copySent: true, createdAt: '2026-12-23T15:00:00Z',
  provider: { legalName: 'Proveedor SAC', ruc: '20123456786', address: 'Lima', code: 'MAYACRM-WEB' },
  consumer: { name: 'Ana Pérez', docType: 'DNI', docNumber: '45678912', address: 'Jr. Lima 1', email: 'ana@correo.test' },
  good: { type: 'servicio', description: 'Plan Crece', amount: 293.82, currency: 'PEN' },
  detail: 'Cobro doble', request: 'Devolución',
};

describe('Libro de Reclamaciones (HU136 C8)', () => {
  const toast = { success: vi.fn(), error: vi.fn() };
  function render() {
    vi.stubGlobal('scrollTo', vi.fn());
    toast.success.mockReset();
    toast.error.mockReset();
    TestBed.configureTestingModule({
      imports: [ComplaintsBookComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: ToastService, useValue: toast }],
    });
    const f = TestBed.createComponent(ComplaintsBookComponent);
    f.detectChanges();
    return { f, c: f.componentInstance, el: f.nativeElement as HTMLElement, http: TestBed.inject(HttpTestingController) };
  }
  function fill(c: ComplaintsBookComponent) {
    Object.assign(c.f, { name: 'Ana Pérez', docNumber: '45678912', address: 'Jr. Lima 1', email: 'ana@correo.test', goodDescription: 'Plan Crece', detail: 'Cobro doble', request: 'Devolución', accepted: true });
    c.captcha.set('token');
  }
  afterEach(() => vi.unstubAllGlobals());

  it('es un formulario propio con los datos del Anexo I y los avisos de ley', () => {
    const { el } = render();
    expect(el.querySelector('iframe')).toBeNull();
    for (const n of ['type', 'name', 'docType', 'docNumber', 'address', 'email', 'phone', 'isMinor', 'goodType', 'amount', 'goodDescription', 'detail', 'request', 'accepted'])
      expect(el.querySelector(`[name="${n}"]`), n).not.toBeNull();
    expect(el.textContent).toContain('15 días hábiles');
    expect(el.textContent).toContain('no impide acudir a otras vías');
  });

  it('no envía si falta un dato mínimo y dice cuál', () => {
    const { f, c, el, http } = render();
    fill(c);
    c.f.request = ' ';
    c.submit();
    f.detectChanges();
    http.expectNone(`${environment.apiUrl}/public/complaints`);
    expect(el.querySelector('[role="alert"]')!.textContent).toContain('qué solución pides');
    expect(toast.error).toHaveBeenCalled();
    // En una queja el pedido es opcional.
    c.f.type = 'queja';
    c.submit();
    http.expectOne(`${environment.apiUrl}/public/complaints`);
  });

  it('muestra la hoja numerada, la imprime y avisa si la copia no salió', () => {
    const { f, c, el, http } = render();
    vi.stubGlobal('print', vi.fn());
    fill(c);
    c.submit();
    http.expectOne(`${environment.apiUrl}/public/complaints`).flush({ ...SHEET, copySent: false });
    f.detectChanges();
    expect(el.querySelector('[data-test="registrada"]')!.textContent).toContain('000000007-2026');
    expect(el.querySelector('[data-test="registrada"]')!.textContent).toContain('No pudimos enviarte la copia');
    const hoja = el.querySelector('app-complaint-sheet')!.textContent!;
    for (const t of ['RUC 20123456786', 'Ana Pérez', '45678912', 'S/ 293.82', 'Cobro doble', 'Devolución', '10:00']) expect(hoja).toContain(t);
    el.querySelector<HTMLButtonElement>('[data-test="registrada"] button')!.click();
    expect(window.print).toHaveBeenCalled();
  });

  it('muestra el error de la API sin perder lo escrito', () => {
    const { f, c, el, http } = render();
    fill(c);
    c.submit();
    http.expectOne(`${environment.apiUrl}/public/complaints`).flush({ message: ['El número de DNI no es válido'] }, { status: 400, statusText: 'Bad Request' });
    f.detectChanges();
    expect(el.querySelector('[role="alert"]')!.textContent).toContain('DNI no es válido');
    expect(c.f.detail).toBe('Cobro doble');
  });
});
