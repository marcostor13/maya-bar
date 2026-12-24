import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { StoreOrdersComponent } from './store-orders';
import { ToastService } from '../../shared/toast';
import { environment } from '../../../environments/environment';

const API = environment.apiUrl;

describe('Pedidos de la tienda en el contacto (HU134)', () => {
  const toast = { success: vi.fn(), error: vi.fn() };
  let http: HttpTestingController;

  async function setup(connected: boolean) {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({
      imports: [StoreOrdersComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: ToastService, useValue: toast }],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const f = TestBed.createComponent(StoreOrdersComponent);
    f.componentRef.setInput('customerId', 'c1');
    f.detectChanges();
    http.expectOne(`${API}/store/enabled`).flush({ connected, storeUrl: null });
    f.detectChanges();
    return { f, el: f.nativeElement as HTMLElement };
  }
  afterEach(() => http.verify());

  it('C9: sin tienda conectada no muestra nada', async () => {
    const { el } = await setup(false);
    expect(el.textContent!.trim()).toBe('');
  });

  it('C9: consulta solo al pulsar y muestra los pedidos', async () => {
    const { f, el } = await setup(true);
    el.querySelector('button')!.click();
    http.expectOne(`${API}/customers/c1/store-orders`).flush([
      { id: 1, number: '20561', status: 'processing', statusLabel: 'En preparación', date: '2026-12-20T10:00:00Z',
        total: 'S/ 89.00', items: [{ name: 'OFF!', quantity: 2 }], shipping: 'Delivery' },
    ]);
    f.detectChanges();
    expect(el.textContent).toContain('20561');
    expect(el.textContent).toContain('En preparación');
    expect(el.textContent).toContain('2 × OFF!');
    // Al cambiar de contacto no quedan a la vista los pedidos del anterior.
    f.componentRef.setInput('customerId', 'c2');
    f.detectChanges();
    expect(el.textContent).not.toContain('20561');
  });

  it('C9: una respuesta tardía del contacto anterior se descarta', async () => {
    const { f, el } = await setup(true);
    f.componentInstance.load();
    const late = http.expectOne(`${API}/customers/c1/store-orders`);
    f.componentRef.setInput('customerId', 'c2');
    f.detectChanges();
    late.flush([{ id: 1, number: '1', status: 'x', statusLabel: 'x', date: null, total: '', items: [], shipping: null }]);
    f.detectChanges();
    expect(f.componentInstance.orders()).toBeNull();
    expect(el.querySelector('button')).toBeTruthy();
  });

  it('C9: si la tienda falla avisa con el motivo', async () => {
    const { f } = await setup(true);
    f.componentInstance.load();
    http.expectOne(`${API}/customers/c1/store-orders`).flush({ message: 'La tienda rechazó la clave.' }, { status: 502, statusText: 'Bad' });
    expect(toast.error).toHaveBeenCalledWith('La tienda rechazó la clave.');
  });
});
