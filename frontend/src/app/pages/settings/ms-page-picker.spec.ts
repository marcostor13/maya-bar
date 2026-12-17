import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { MsPagePickerComponent } from './ms-page-picker';
import { AccountsApiService } from '../../core/api/accounts-api.service';
import { ToastService } from '../../shared/toast';
import { ConfirmService } from '../../shared/confirm';

describe('MsPagePickerComponent (HU118)', () => {
  const api = { getMsPendingPages: vi.fn(), connectMsPendingPages: vi.fn() };
  const toast = { success: vi.fn(), error: vi.fn() };
  const confirm = { confirm: vi.fn() };

  const setup = () => {
    TestBed.configureTestingModule({
      imports: [MsPagePickerComponent],
      providers: [
        { provide: AccountsApiService, useValue: api },
        { provide: ToastService, useValue: toast },
        { provide: ConfirmService, useValue: confirm },
      ],
    });
    const f = TestBed.createComponent(MsPagePickerComponent);
    f.componentRef.setInput('pendingId', 'pend-1');
    f.detectChanges();
    return f;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    api.getMsPendingPages.mockReturnValue(of({
      pages: [
        { id: 'p1', name: 'Tienda', connectedHere: false, inOtherCompany: false },
        { id: 'p2', name: 'Cheleros', connectedHere: false, inOtherCompany: true },
      ],
    }));
  });

  it('C2: lista las Páginas y solo conecta las marcadas', () => {
    const f = setup();
    const el = f.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Tienda');
    expect(el.textContent).toContain('Conectada en otra empresa de Maya');
    const btn = [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Conectar'))!;
    expect(btn.disabled).toBe(true);

    api.connectMsPendingPages.mockReturnValue(of([{ _id: 'a1', label: 'Tienda', active: true }]));
    const emitted: unknown[] = [];
    f.componentInstance.connected.subscribe((a) => emitted.push(a));
    f.componentInstance.toggle('p1');
    f.componentInstance.connect();
    expect(api.connectMsPendingPages).toHaveBeenCalledWith('pend-1', ['p1'], false);
    expect(toast.success).toHaveBeenCalledWith('Página conectada');
    expect(emitted).toHaveLength(1);
  });

  it('C4: si una Página está en otra empresa pide confirmar y la mueve', async () => {
    const f = setup();
    api.connectMsPendingPages
      .mockReturnValueOnce(throwError(() => ({ status: 409, error: { conflicts: [{ id: 'p2', name: 'Cheleros' }] } })))
      .mockReturnValueOnce(of([{ _id: 'a2', label: 'Cheleros', active: true }]));
    confirm.confirm.mockResolvedValue(true);
    f.componentInstance.toggle('p2');
    f.componentInstance.connect();
    await vi.waitFor(() => expect(api.connectMsPendingPages).toHaveBeenCalledTimes(2));
    expect(confirm.confirm).toHaveBeenCalledWith(expect.objectContaining({ confirmText: 'Mover a esta empresa' }));
    expect(api.connectMsPendingPages).toHaveBeenLastCalledWith('pend-1', ['p2'], true);
  });
});
