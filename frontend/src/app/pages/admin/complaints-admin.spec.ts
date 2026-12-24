import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { ConfirmService } from '../../shared/confirm';
import { ToastService } from '../../shared/toast';
import { AdminComplaintsComponent, type AdminComplaint } from './complaints-admin';

const API = `${environment.apiUrl}/admin/complaints`;
const row = (id: string, dueAt: string, status: AdminComplaint['status'] = 'open'): AdminComplaint => ({
  id, code: `00000000${id}-2026`, type: 'reclamo', status, dueAt, createdAt: '2026-12-01T15:00:00Z', copySentAt: '2026-12-01T15:00:01Z',
  provider: { legalName: 'P', ruc: '', address: 'Lima', code: 'X' },
  consumer: { name: 'Ana', docType: 'DNI', docNumber: '45678912', address: 'Lima', email: 'ana@correo.test' },
  good: { type: 'servicio', description: 'Plan' }, detail: 'd',
});

describe('Reclamaciones del superadmin (HU136 C13)', () => {
  const toast = { success: vi.fn(), error: vi.fn() };
  const confirm = { confirm: vi.fn().mockResolvedValue(true) };
  function render() {
    toast.success.mockReset();
    toast.error.mockReset();
    TestBed.configureTestingModule({
      imports: [AdminComplaintsComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: ToastService, useValue: toast }, { provide: ConfirmService, useValue: confirm }],
    });
    const f = TestBed.createComponent(AdminComplaintsComponent);
    f.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(API).flush([row('1', '2027-01-10T04:59:59Z'), row('2', '2026-12-30T04:59:59Z'), row('3', '2026-12-20T04:59:59Z', 'answered')]);
    f.detectChanges();
    return { f, c: f.componentInstance, el: f.nativeElement as HTMLElement, http };
  }

  it('lista primero la que vence antes y marca la urgencia', () => {
    const { c, el } = render();
    expect([...el.querySelectorAll('[data-hoja]')].map((r) => r.getAttribute('data-hoja'))).toEqual(['000000002-2026', '000000001-2026']);
    const r = row('9', '2026-12-30T04:59:59Z');
    expect(c.due(r, Date.parse('2026-12-31T00:00:00Z'))).toEqual({ label: 'Vencida', tone: 'danger' });
    expect(c.due(r, Date.parse('2026-12-29T12:00:00Z')).label).toBe('Vence hoy');
    expect(c.due(r, Date.parse('2026-12-27T00:00:00Z'))).toEqual({ label: 'Vence en 3 días', tone: 'warning' });
  });

  it('responde tras confirmar; si el correo falla conserva el texto y sigue abierta', async () => {
    const { c, http } = render();
    const target = c.visible()[0];
    c.openSheet(target);
    c.response = 'Te devolvemos el cobro.';
    await c.respond(target);
    http.expectOne(`${API}/2/respond`).flush({ message: 'No se pudo enviar' }, { status: 502, statusText: 'Bad Gateway' });
    expect(toast.error).toHaveBeenCalledWith('No se pudo enviar');
    expect(c.response).toBe('Te devolvemos el cobro.');
    expect(c.selected()).not.toBeNull();
    await c.respond(target);
    http.expectOne(`${API}/2/respond`).flush({ ...target, status: 'answered' });
    expect(toast.success).toHaveBeenCalled();
    expect(c.selected()).toBeNull();
    expect(c.visible().map((r) => r.id)).toEqual(['1']);
  });
});
