import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PermissionsService } from '../../auth/permissions.service';
import { CustomersComponent } from './customers';

const person = (n: number, extra = {}) => ({
  _id: `c${n}`, name: `Cliente ${String(n).padStart(3, '0')}`, email: `c${n}@x.pe`, tags: [], source: 'manual',
  totalReservations: 0, totalEvents: 0, createdAt: '2026-12-01T00:00:00Z', ...extra,
});

describe('CustomersComponent (HU141)', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;
  let cmp: CustomersComponent;
  const el = () => harness.routeNativeElement as HTMLElement;
  const tick = async () => { await new Promise(r => setTimeout(r, 30)); await harness.fixture.whenStable(); harness.detectChanges(); };

  /** Responde lo que la página pide al abrir; lo secundario, vacío. */
  const answer = (customers: object[]) => {
    for (const r of http.match(() => true)) {
      if (r.cancelled) continue;
      const path = new URL(r.request.url, 'http://x').pathname;
      r.flush(path.endsWith('/customers') ? customers : path.endsWith('/conversations') ? [{ _id: 'chat1' }] : []);
    }
  };

  const open = async (url: string, customers: object[]) => {
    cmp = await harness.navigateByUrl(url, CustomersComponent);
    answer(customers);
    await tick();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'customers', component: CustomersComponent }]),
        provideHttpClient(), provideHttpClientTesting(),
        { provide: PermissionsService, useValue: { can: () => true, canAct: () => true } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  it('C1: los filtros aplicados salen como píldoras y se quitan de una en una o todos', async () => {
    await open('/customers', [person(1, { tags: ['vip'], source: 'whatsapp' }), person(2)]);
    cmp.selectedTag.set('vip');
    cmp.selectedSource.set('whatsapp');
    cmp.setColumnFilter('contact', 'cliente');
    await tick();
    const chips = () => [...el().querySelectorAll('.chip[aria-label^="Quitar filtro"]')].map(c => c.textContent!.trim());
    expect(chips()).toEqual(['vip', 'Origen: WhatsApp', 'Contacto: cliente']);
    expect(el().querySelectorAll('tbody tr')).toHaveLength(1);

    el().querySelector<HTMLButtonElement>('[aria-label="Quitar filtro vip"]')!.click();
    await tick();
    expect(chips()).toEqual(['Origen: WhatsApp', 'Contacto: cliente']);

    cmp.clearFilters();
    await tick();
    expect(chips()).toEqual([]);
    expect(el().querySelectorAll('tbody tr')).toHaveLength(2);
  });

  it('pinta de 100 en 100, pero busca en todos', async () => {
    await open('/customers', Array.from({ length: 130 }, (_, i) => person(i + 1)));
    expect(el().querySelectorAll('tbody tr')).toHaveLength(100);
    expect(el().querySelector('.table-footer')!.textContent).toContain('100 de 130');
    el().querySelector<HTMLButtonElement>('.table-footer button')!.click();
    await tick();
    expect(el().querySelectorAll('tbody tr')).toHaveLength(130);

    cmp.limit.set(100);
    cmp.searchQuery.set('Cliente 129');
    await tick();
    expect(el().querySelectorAll('tbody tr')).toHaveLength(1);
  }, 20_000);

  it('C3: ?view= abre la ficha con acceso al chat, también estando ya en la página', async () => {
    const list = [person(1), person(2)];
    await open('/customers?view=c1', list);
    await vi.waitFor(() => expect(cmp.viewing()?._id).toBe('c1'), 3000);
    await tick();
    answer(list);
    await tick();
    expect(el().querySelector('app-contact-sheet a[href="/inbox?c=chat1"]')?.textContent).toContain('Abrir chat');

    await harness.navigateByUrl('/customers?view=c2');
    await vi.waitFor(() => expect(cmp.viewing()?._id).toBe('c2'), 3000);
    // Y sigue abierta cuando la URL se asienta.
    await tick();
    expect(cmp.viewing()?._id).toBe('c2');
  });

  it('C5: casillas y botones de icono dicen a quién afectan', async () => {
    await open('/customers', [person(7)]);
    expect(el().querySelector('[aria-label="Seleccionar a Cliente 007"]')).not.toBeNull();
    expect(el().querySelector('[aria-label="Editar a Cliente 007"]')).not.toBeNull();
    for (const b of el().querySelectorAll('button'))
      expect(b.getAttribute('aria-label') || b.textContent!.trim(), b.outerHTML).toBeTruthy();
  });
});
