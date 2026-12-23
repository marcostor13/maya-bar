import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ReferralsPanelComponent, ReferralProgram } from './referrals-panel';
import { ToastService } from '../../shared/toast';
import { environment } from '../../../environments/environment';

const API = `${environment.apiUrl}/billing/referrals`;
const LINK = 'https://mayacrm.site/checkout?cupon=AMIGOABC234&utm_source=referido&utm_medium=referral';
const PROGRAM: ReferralProgram = {
  code: 'AMIGOABC234', link: LINK, discountPct: 15, rewardMonths: 1, monthsEarned: 1,
  referrals: [
    { company: 'Acme SAC', status: 'credited', createdAt: '2026-12-20T12:00:00Z' },
    { company: 'Beta SAC', status: 'pending', createdAt: '2026-12-21T12:00:00Z' },
  ],
};

describe('ReferralsPanelComponent (HU132 C8)', () => {
  let http: HttpTestingController;
  const toast = { success: vi.fn(), error: vi.fn() };

  async function create() {
    await TestBed.configureTestingModule({
      imports: [ReferralsPanelComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: ToastService, useValue: toast }],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const f = TestBed.createComponent(ReferralsPanelComponent);
    f.detectChanges();
    return f;
  }
  async function render(p: ReferralProgram) {
    const f = await create();
    http.expectOne(API).flush(p);
    f.detectChanges();
    return f.nativeElement as HTMLElement;
  }
  const stubClipboard = (writeText: () => Promise<void>) =>
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

  afterEach(() => { http.verify(); vi.clearAllMocks(); });

  it('muestra el enlace, los referidos con su estado y los meses ganados', async () => {
    const el = await render(PROGRAM);
    expect(el.querySelector('input')!.value).toBe(LINK);
    const items = [...el.querySelectorAll('.item')].map((i) => i.textContent);
    expect(items[0]).toContain('Acme SAC');
    expect(items[0]).toContain('Mes acreditado');
    expect(items[1]).toContain('Premio por aplicar');
    expect(el.querySelector('.earned')!.textContent).toContain('1 mes');
    const share = new URL(el.querySelector<HTMLAnchorElement>('a[href^="https://wa.me/"]')!.href);
    expect(share.searchParams.get('text')).toContain(LINK);
  });

  it('C12: sin programa (demo o marca blanca) avisa a «Mi plan» y no pinta el enlace', async () => {
    const f = await create();
    const off = vi.fn();
    f.componentInstance.unavailable.subscribe(off);
    http.expectOne(API).flush({ available: false });
    f.detectChanges();
    expect(off).toHaveBeenCalledTimes(1);
    expect((f.nativeElement as HTMLElement).querySelector('input')).toBeNull();
  });

  it('copia el enlace y avisa con toast', async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    stubClipboard(write);
    const el = await render({ ...PROGRAM, referrals: [], monthsEarned: 0 });
    expect(el.textContent).toContain('Todavía no tienes empresas recomendadas');
    el.querySelector('button')!.click();
    await vi.waitFor(() => expect(toast.success).toHaveBeenCalledWith('Enlace copiado'));
    expect(write).toHaveBeenCalledWith(LINK);
  });

  it('si no puede copiar, avisa del error', async () => {
    stubClipboard(() => Promise.reject(new Error('denied')));
    const el = await render(PROGRAM);
    el.querySelector('button')!.click();
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('si la carga falla, lo dice y avisa con toast', async () => {
    const f = await create();
    http.expectOne(API).flush({}, { status: 500, statusText: 'Error' });
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).textContent).toContain('No se pudo cargar');
    expect(toast.error).toHaveBeenCalled();
  });
});
