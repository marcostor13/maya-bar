import { TestBed, ComponentFixture } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdsResultsComponent, type AdsResults } from './ads-results';
import { environment } from '../../../environments/environment';

const URL = `${environment.apiUrl}/reports/ads`;
const DATA: AdsResults = {
  days: 30,
  rows: [
    { adId: 'ad1', name: 'Demo gratis', channels: ['instagram', 'whatsapp'], chats: 12, qualified: 5, sales: 2, amount: 980, sentToMeta: 3 },
    { adId: 'ad2', name: 'Precios', chats: 4, qualified: 1, sales: 0, amount: 0, sentToMeta: 0 },
  ],
  totals: { chats: 16, qualified: 6, sales: 2, amount: 980, sentToMeta: 3 },
};

describe('AdsResultsComponent (HU114)', () => {
  let fixture: ComponentFixture<AdsResultsComponent>;
  let http: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdsResultsComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdsResultsComponent);
    fixture.detectChanges();
  });
  afterEach(() => http.verify());

  it('C7: muestra una fila por anuncio y los totales en una tabla accesible', () => {
    const req = http.expectOne((r) => r.url === URL);
    expect(req.request.params.get('days')).toBe('30');
    req.flush(DATA);
    fixture.detectChanges();
    const rows = el().querySelectorAll('tbody tr');
    expect(rows).toHaveLength(2);
    expect(rows[0].querySelector('th[scope="row"]')?.textContent).toContain('Demo gratis');
    expect(rows[0].textContent).toContain('980');
    expect(el().querySelectorAll('thead th[scope="col"]')).toHaveLength(6);
    expect(el().querySelector('tfoot')?.textContent).toContain('16');
  });

  it('C7: sin anuncios muestra el mensaje vacío y al cambiar periodo vuelve a pedir', () => {
    http.expectOne((r) => r.url === URL).flush({ ...DATA, rows: [] });
    fixture.detectChanges();
    expect(el().textContent).toContain('Sin chats de anuncios en los últimos 30 días');
    const btn = Array.from(el().querySelectorAll<HTMLButtonElement>('.ads-period button')).find((b) => b.textContent?.includes('7 días'))!;
    btn.click();
    fixture.detectChanges();
    const req = http.expectOne((r) => r.url === URL);
    expect(req.request.params.get('days')).toBe('7');
    req.flush({ ...DATA, days: 7 });
    fixture.detectChanges();
    expect(btn.getAttribute('aria-pressed')).toBe('true');
  });

  it('HU121: muestra los canales de cada anuncio y filtra por canal', () => {
    http.expectOne((r) => r.url === URL).flush(DATA);
    fixture.detectChanges();
    expect(el().querySelector('tbody tr .ch-instagram')?.textContent).toContain('Instagram');
    const select = el().querySelector<HTMLSelectElement>('select[aria-label="Canal"]')!;
    select.value = 'messenger';
    select.dispatchEvent(new Event('change'));
    const req = http.expectOne((r) => r.url === URL);
    expect(req.request.params.get('channel')).toBe('messenger');
    req.flush({ ...DATA, rows: [] });
  });

  it('HU154: con pedidos de la tienda añade sus columnas, aparte de las ventas', () => {
    http.expectOne((r) => r.url === URL).flush({
      ...DATA,
      rows: [{ ...DATA.rows[0], storeOrders: 3, storeAmounts: [{ currency: 'PEN', amount: 267 }] }, DATA.rows[1]],
      totals: { ...DATA.totals, storeOrders: 3, storeAmounts: [{ currency: 'PEN', amount: 267 }] },
    });
    fixture.detectChanges();
    expect(el().querySelectorAll('thead th[scope="col"]')).toHaveLength(8);
    const cells = el().querySelectorAll('tbody tr')[0].querySelectorAll('td');
    expect(cells[2].textContent).toBe('2');
    expect(cells[4].textContent).toBe('3');
    expect(cells[5].textContent).toContain('267');
  });

  it('C7: si falla, muestra el error', () => {
    http.expectOne((r) => r.url === URL).flush({ message: 'Sin permiso' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(el().querySelector('[role="alert"]')?.textContent).toContain('Sin permiso');
  });
});
