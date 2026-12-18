import { TestBed, ComponentFixture } from '@angular/core/testing';
import { of } from 'rxjs';
import { WaSetupChecklistComponent } from './wa-setup-checklist';
import { AccountsApiService } from '../../core/api/accounts-api.service';
import { ToastService } from '../../shared/toast';
import type { WaAccount } from '../../shared/models/accounts.model';

const base: WaAccount = {
  _id: 'wa-1',
  label: 'Tienda',
  provider: 'cloudapi',
  phoneNumber: '+51 999 111 222',
  waBusinessAccountId: '310',
  hasToken: true,
  active: true,
};

const mockApi = {
  retryWaSetup: vi.fn(),
  refreshWaMetaStatus: vi.fn(),
  revealWaPin: vi.fn(),
};
const mockToast = { success: vi.fn(), error: vi.fn(), info: vi.fn() };

describe('WaSetupChecklistComponent (HU125)', () => {
  let fixture: ComponentFixture<WaSetupChecklistComponent>;
  const el = () => fixture.nativeElement as HTMLElement;
  const render = (acc: WaAccount) => {
    fixture = TestBed.createComponent(WaSetupChecklistComponent);
    fixture.componentRef.setInput('account', acc);
    fixture.detectChanges();
  };
  const step = (title: string) =>
    Array.from(el().querySelectorAll('.step')).find((s) => s.textContent?.includes(title)) as HTMLElement | undefined;

  beforeEach(async () => {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({
      imports: [WaSetupChecklistComponent],
      providers: [
        { provide: AccountsApiService, useValue: mockApi },
        { provide: ToastService, useValue: mockToast },
      ],
    }).compileComponents();
  });

  it('C3: muestra en revisión, sin pago y la prueba pendiente, abierta mientras falte algo', () => {
    render({
      ...base,
      setup: { registered: true, webhook: true, checkedAt: '' },
      metaStatus: { accountReview: 'PENDING', nameStatus: 'PENDING_REVIEW', paymentMethod: false, messagingLimit: 'TIER_250', quality: 'GREEN' },
    });
    expect(step('Meta está revisando tu empresa')?.dataset['state']).toBe('wait');
    expect(step('Agrega un método de pago')?.dataset['state']).toBe('warn');
    expect(step('Agrega un método de pago')?.querySelector('a')?.getAttribute('href')).toContain('waba_id=310');
    expect(step('Calidad buena')?.textContent).toContain('hasta 250');
    expect(step('Haz la prueba')?.querySelector('a')?.getAttribute('href')).toBe('https://wa.me/51999111222?text=hola');
    expect(step('Recibe mensajes')?.dataset['state']).toBe('ok');
  });

  it('C3: con PIN distinto pide el PIN en un modal y reintenta con él', () => {
    render({ ...base, setup: { registered: false, needsPin: true, registerError: 'Escríbelo', webhook: true, checkedAt: '' } });
    mockApi.retryWaSetup.mockReturnValue(of({ ...base, setup: { registered: true, webhook: true, checkedAt: '' } }));
    (step('Falta el PIN')!.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    const input = el().querySelector('.modal input') as HTMLInputElement;
    expect(input).toBeTruthy();
    input.value = '12';
    input.dispatchEvent(new Event('input'));
    (el().querySelector('.modal .btn-primary') as HTMLButtonElement).click();
    expect(mockToast.error).toHaveBeenCalledWith('El PIN son 6 dígitos');
    input.value = '246810';
    input.dispatchEvent(new Event('input'));
    (el().querySelector('.modal .btn-primary') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(mockApi.retryWaSetup).toHaveBeenCalledWith('wa-1', '246810');
    expect(mockToast.success).toHaveBeenCalledWith('Número listo');
    expect(el().querySelector('.modal')).toBeNull();
  });

  it('C3: webhook caído ofrece Reintentar', () => {
    render({ ...base, setup: { registered: true, webhook: false, webhookError: 'Sin permiso', checkedAt: '' } });
    mockApi.retryWaSetup.mockReturnValue(of({ ...base, setup: { registered: true, webhook: false, webhookError: 'Sin permiso', checkedAt: '' } }));
    expect(step('No recibe mensajes')?.textContent).toContain('Sin permiso');
    (step('No recibe mensajes')!.querySelector('button') as HTMLButtonElement).click();
    expect(mockApi.retryWaSetup).toHaveBeenCalledWith('wa-1', undefined);
    expect(mockToast.error).toHaveBeenCalledWith('Sin permiso');
  });

  it('C4: «Actualizar estado» emite la cuenta nueva', () => {
    render({ ...base });
    const updated = { ...base, metaStatus: { accountReview: 'APPROVED' } };
    mockApi.refreshWaMetaStatus.mockReturnValue(of(updated));
    let emitted: WaAccount | undefined;
    fixture.componentInstance.changed.subscribe((a) => (emitted = a));
    (el().querySelector('.setup-head .btn-ghost') as HTMLButtonElement).click();
    expect(emitted).toEqual(updated);
    expect(mockToast.success).toHaveBeenCalledWith('Estado actualizado');
  });

  it('todo listo queda plegado y se puede abrir', () => {
    render({
      ...base,
      firstInboundAt: '2026-12-18',
      setup: { registered: true, webhook: true, checkedAt: '' },
      metaStatus: { accountReview: 'APPROVED', nameStatus: 'APPROVED', paymentMethod: true },
    });
    expect(el().querySelector('.badge-success')?.textContent).toContain('6/6');
    expect(el().querySelector('.steps')).toBeNull();
    (el().querySelector('.setup-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el().querySelectorAll('.step').length).toBe(6);
  });

  it('C3: «Ver» muestra el PIN guardado', () => {
    render({ ...base, setup: { registered: false, webhook: true, checkedAt: '' } });
    mockApi.revealWaPin.mockReturnValue(of({ pin: '482913' }));
    (Array.from(el().querySelectorAll('.pin-row button'))[0] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el().querySelector('.pin-row code')?.textContent).toBe('482913');
  });
});
