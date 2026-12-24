import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { StoreSettingsComponent } from './store-settings';
import { AuthService } from '../../auth/auth.service';
import { ToastService } from '../../shared/toast';
import { ConfirmService } from '../../shared/confirm';
import { environment } from '../../../environments/environment';

const API = `${environment.apiUrl}/store`;
const OFF = { connected: false, storeUrl: null, connectedAt: null, lastError: null, suggestedUrl: null, agents: 0, catalog: null };
const ON = { ...OFF, connected: true, storeUrl: 'https://tienda.pe', connectedAt: '2026-12-23T10:00:00Z', agents: 1,
  catalog: { count: 2238, syncedAt: '2026-12-23T10:00:00Z', lastError: null, syncing: false } };

describe('Tienda online en Configuración (HU134)', () => {
  const toast = { success: vi.fn(), error: vi.fn() };
  const confirm = { confirm: vi.fn() };
  let http: HttpTestingController;

  async function setup(status: Record<string, unknown>, role = 'TENANT_ADMIN') {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({
      imports: [StoreSettingsComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(),
        { provide: AuthService, useValue: { currentUser: signal({ role }) } },
        { provide: ToastService, useValue: toast }, { provide: ConfirmService, useValue: confirm }],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const f = TestBed.createComponent(StoreSettingsComponent);
    f.detectChanges();
    http.expectOne(`${API}/status`).flush(status);
    f.detectChanges();
    return f;
  }
  const button = (f: { nativeElement: unknown }, text: string) =>
    Array.from((f.nativeElement as HTMLElement).querySelectorAll('button')).find(b => b.textContent!.includes(text));
  afterEach(() => { http.verify(); history.replaceState(null, '', '/'); });

  it('C8: propone la tienda del agente y lleva a la autorización de WordPress', async () => {
    const f = await setup({ ...OFF, suggestedUrl: 'https://tienda.pe' });
    const go = vi.spyOn(f.componentInstance, 'go').mockImplementation(() => undefined);
    button(f, 'Conectar WooCommerce')!.click();
    const req = http.expectOne(`${API}/connect`);
    expect(req.request.body).toEqual({ storeUrl: 'https://tienda.pe' });
    req.flush({ url: 'https://tienda.pe/wc-auth/v1/authorize?x=1' });
    expect(go).toHaveBeenCalledWith('https://tienda.pe/wc-auth/v1/authorize?x=1');
  });

  it('C8: si la tienda no sirve muestra el motivo', async () => {
    const f = await setup({ ...OFF, suggestedUrl: 'https://otra.pe' });
    f.componentInstance.connect();
    http.expectOne(`${API}/connect`).flush({ message: 'No encontramos WooCommerce' }, { status: 400, statusText: 'Bad' });
    expect(toast.error).toHaveBeenCalledWith('No encontramos WooCommerce');
    expect(f.componentInstance.busy()).toBe(false);
  });

  it('C8: conecta con claves y no las deja en pantalla', async () => {
    const f = await setup(OFF);
    const c = f.componentInstance;
    button(f, 'Conectar con claves')!.click();
    f.detectChanges();
    expect(button(f, 'Guardar claves')!.disabled).toBe(true);
    Object.assign(c, { storeUrl: 'https://tienda.pe', consumerKey: ' ck_1 ', consumerSecret: 'cs_1' });
    c.connectManual();
    const req = http.expectOne(`${API}/connect-manual`);
    expect(req.request.body).toEqual({ storeUrl: 'https://tienda.pe', consumerKey: 'ck_1', consumerSecret: 'cs_1' });
    req.flush({ connected: true });
    http.expectOne(`${API}/status`).flush(ON);
    expect(c.consumerKey + c.consumerSecret).toBe('');
    expect(toast.success).toHaveBeenCalledWith('Tienda conectada');
  });

  it('C8: al volver de WordPress avisa el resultado y limpia la dirección', async () => {
    history.replaceState(null, '', '/settings?woo=return&success=1&user_id=codigo');
    await setup(ON);
    expect(toast.success).toHaveBeenCalledWith('Tienda conectada');
    expect(window.location.search).toBe('');
  });

  it('C8: si no aprobó, dice que no quedó conectada', async () => {
    history.replaceState(null, '', '/settings?woo=return&success=0');
    await setup(OFF);
    expect(toast.error).toHaveBeenCalled();
  });

  it('C8: conectada muestra el catálogo y desconecta solo tras confirmar', async () => {
    const f = await setup({ ...ON, lastError: 'La tienda rechazó la clave.' });
    const text = (f.nativeElement as HTMLElement).textContent!;
    expect(text).toContain('https://tienda.pe');
    expect(text).toContain('La tienda rechazó la clave.');
    expect(button(f, 'Actualizar catálogo')).toBeTruthy();
    confirm.confirm.mockResolvedValueOnce(false);
    await f.componentInstance.disconnect();
    http.expectNone(API);
    confirm.confirm.mockResolvedValueOnce(true);
    await f.componentInstance.disconnect();
    http.expectOne(r => r.url === API && r.method === 'DELETE').flush({});
    http.expectOne(`${API}/status`).flush(OFF);
    expect(toast.success).toHaveBeenCalledWith('Tienda desconectada');
  });

  it('un encargado ve el estado pero no conecta ni desconecta', async () => {
    const f = await setup(ON, 'MANAGER');
    expect(button(f, 'Desconectar')).toBeUndefined();
  });
});
