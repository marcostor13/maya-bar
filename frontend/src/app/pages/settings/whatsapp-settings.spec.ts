import { TestBed, ComponentFixture } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { provideRouter } from '@angular/router';
import { WhatsappSettingsComponent } from './whatsapp-settings';
import { AccountsApiService } from '../../core/api/accounts-api.service';
import { ToastService } from '../../shared/toast';
import { ConfirmService } from '../../shared/confirm';
import { WaAccount } from '../../shared/models/accounts.model';
import { AuthService } from '../../auth/auth.service';
import { LegalPagesApiService, LegalPagesState } from '../../core/api/legal-pages-api.service';

const accounts: WaAccount[] = [
  { _id: 'wa-1', label: 'Línea Reservas', provider: 'cloudapi', phoneNumber: '+51 999', active: true, isDefault: true },
  { _id: 'wa-2', label: 'Línea Ventas', provider: 'cloudapi', active: true, tokenExpiresAt: '2027-01-01' },
];

const legalState = (enabled: boolean): LegalPagesState => ({
  slug: 'sol',
  profile: enabled
    ? { legalName: 'Sol SAC', address: 'Lima', privacyEmail: 'p@sol.pe', retentionMonths: 24, enabled: true }
    : null,
  urls: {
    privacy: 'https://mayacrm.site/l/sol/privacidad',
    terms: 'https://mayacrm.site/l/sol/terminos',
    deletion: 'https://mayacrm.site/l/sol/eliminacion-datos',
  },
  suggested: {},
});
let role = 'MANAGER';
const mockAuth = { currentUser: () => ({ role }) };
const mockLegal = { getMine: vi.fn() };

const mockApi = {
  getWaAccounts: vi.fn(),
  setDefaultWaAccount: vi.fn(),
  getWaStatus: vi.fn(),
  waWebhookUrl: vi.fn((a: Pick<WaAccount, '_id'>) => `http://api/wa/webhook/cloud/${a._id}`),
  getWaWebhookConfig: vi.fn(),
  setWaMetaConversions: vi.fn(),
  getWaAdAccounts: vi.fn(),
  setWaMetaAudience: vi.fn(),
  syncWaMetaAudience: vi.fn(),
  getWaPendingSignup: vi.fn(),
  dismissWaPendingSignup: vi.fn(),
  reportWaSignupEvent: vi.fn(),
  connectWaOauth: vi.fn(),
};
const mockToast = { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() };
const mockConfirm = { confirm: vi.fn().mockResolvedValue(true) };

describe('WhatsappSettingsComponent', () => {
  let fixture: ComponentFixture<WhatsappSettingsComponent>;
  let component: WhatsappSettingsComponent;

  beforeEach(async () => {
    vi.clearAllMocks();
    mockApi.getWaAccounts.mockReturnValue(of(accounts));
    mockApi.setDefaultWaAccount.mockReturnValue(of({}));
    mockApi.getWaStatus.mockReturnValue(of({ connected: true }));
    mockApi.getWaWebhookConfig.mockReturnValue(of({ url: 'https://api.test/wa/webhook/cloud', verifyToken: 'vtok' }));
    mockLegal.getMine.mockReturnValue(of(legalState(true)));
    mockApi.getWaPendingSignup.mockReturnValue(of({ pending: null }));
    mockApi.dismissWaPendingSignup.mockReturnValue(of({ ok: true }));
    mockApi.reportWaSignupEvent.mockReturnValue(of({ ok: true }));

    await TestBed.configureTestingModule({
      imports: [WhatsappSettingsComponent],
      providers: [
        { provide: AccountsApiService, useValue: mockApi },
        { provide: ToastService, useValue: mockToast },
        { provide: ConfirmService, useValue: mockConfirm },
        { provide: AuthService, useValue: mockAuth },
        { provide: LegalPagesApiService, useValue: mockLegal },
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(WhatsappSettingsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges(); // ngOnInit
  });

  describe('URLs legales de la app propia (HU105)', () => {
    const render = () => {
      fixture = TestBed.createComponent(WhatsappSettingsComponent);
      fixture.detectChanges();
      return fixture.nativeElement as HTMLElement;
    };
    afterEach(() => (role = 'MANAGER'));

    it('C1: el admin ve las 3 URLs solo en la cuenta manual (sin token de OAuth)', () => {
      role = 'TENANT_ADMIN';
      const el = render();
      const manual = el.querySelector('[data-testid="legal-urls-wa-1"]')?.textContent ?? '';
      expect(manual).toContain('https://mayacrm.site/l/sol/privacidad');
      expect(manual).toContain('https://mayacrm.site/l/sol/terminos');
      expect(manual).toContain('https://mayacrm.site/l/sol/eliminacion-datos');
      expect(el.querySelector('[data-testid="legal-urls-wa-2"]')).toBeNull();
    });

    it('sin ficha publicada muestra el aviso con enlace a Páginas legales', () => {
      role = 'TENANT_ADMIN';
      mockLegal.getMine.mockReturnValue(of(legalState(false)));
      const el = render();
      const manual = el.querySelector('[data-testid="legal-urls-wa-1"]') as HTMLElement;
      expect(manual.textContent).toContain('Genéralas en Páginas legales');
      expect(manual.querySelector('a')?.getAttribute('href')).toBe('/settings/legal');
    });

    it('quien no es admin no las pide ni las ve', () => {
      mockLegal.getMine.mockClear();
      const el = render();
      expect(mockLegal.getMine).not.toHaveBeenCalled();
      expect(el.querySelector('[data-testid^="legal-urls-"]')).toBeNull();
    });
  });

  it('carga las cuentas al iniciar y las renderiza', () => {
    expect(mockApi.getWaAccounts).toHaveBeenCalled();
    expect(component.accounts()).toHaveLength(2);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Línea Reservas');
    expect(text).toContain('Línea Ventas');
    expect(text).toContain('Predeterminada');
  });

  it('no ofrece conexión por QR ni datos de WAHA', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).not.toContain('QR');
    expect(text).not.toContain('WAHA');
    component.newAccount();
    fixture.detectChanges();
    const form = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(form).toContain('Phone Number ID');
    expect(form).not.toContain('WAHA');
  });

  it('muestra la URL del webhook de Cloud API de cada cuenta', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('https://api.test/wa/webhook/cloud/wa-1');
  });

  it('setDefault llama al service, muestra toast y recarga cuentas', () => {
    mockApi.getWaAccounts.mockClear();
    component.setDefault(accounts[1]);
    expect(mockApi.setDefaultWaAccount).toHaveBeenCalledWith('wa-2');
    expect(mockToast.success).toHaveBeenCalled();
    expect(mockApi.getWaAccounts).toHaveBeenCalled();
  });

  it('checkStatus guarda el estado en statusMap', () => {
    component.checkStatus(accounts[0]);
    expect(mockApi.getWaStatus).toHaveBeenCalledWith('wa-1');
    expect(component.statusMap()['wa-1']).toEqual({ connected: true });
  });

  describe('Conversiones a Meta Ads (HU109)', () => {
    const el = () => fixture.nativeElement as HTMLElement;
    const toggle = (id: string) =>
      el().querySelector<HTMLInputElement>(`#meta-conv-input-${id}`)!;

    it('C11: cada cuenta tiene un interruptor accesible con su etiqueta', () => {
      const input = toggle('wa-1');
      expect(input).toBeTruthy();
      expect(input.getAttribute('role')).toBe('switch');
      expect(input.checked).toBe(false);
      const label = el().querySelector(`label[for="meta-conv-input-wa-1"]`);
      expect(label?.textContent).toContain('Enviar conversiones a Meta Ads');
    });

    it('C11: al activar llama a la API, muestra el dataset y avisa con un toast', () => {
      mockApi.setWaMetaConversions.mockReturnValue(of({ enabled: true, datasetId: 'DS1', sent: 0 }));
      const input = toggle('wa-1');
      input.checked = true;
      input.dispatchEvent(new Event('change'));
      fixture.detectChanges();

      expect(mockApi.setWaMetaConversions).toHaveBeenCalledWith('wa-1', true);
      expect(mockToast.success).toHaveBeenCalledWith('Conversiones a Meta Ads activadas');
      expect(el().querySelector('[data-testid="meta-conv-wa-1"]')?.textContent).toContain('DS1');
    });

    it('C11: si Meta lo rechaza, muestra el error y el interruptor vuelve a apagado', () => {
      mockApi.setWaMetaConversions.mockReturnValue(
        throwError(() => ({ error: { message: 'Meta rechazó la activación' } })),
      );
      const input = toggle('wa-1');
      input.checked = true;
      input.dispatchEvent(new Event('change'));

      expect(mockToast.error).toHaveBeenCalledWith('Meta rechazó la activación');
      expect(input.checked).toBe(false);
    });

    it('C11: muestra enviados y el último error guardado en la cuenta', () => {
      mockApi.getWaAccounts.mockReturnValue(of([
        { ...accounts[0], metaConversions: { enabled: true, datasetId: 'DS9', sent: 7, lastError: 'Meta: (#200) Permissions error' } },
      ]));
      fixture = TestBed.createComponent(WhatsappSettingsComponent);
      fixture.detectChanges();
      const block = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="meta-conv-wa-1"]')!;
      expect(block.textContent).toContain('Enviados: 7');
      expect(block.querySelector('[role="alert"]')?.textContent).toContain('Permissions error');
      expect((fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#meta-conv-input-wa-1')!.checked).toBe(true);
    });
  });

  describe('Público de compradores (HU113)', () => {
    const el = () => fixture.nativeElement as HTMLElement;
    const toggle = () => el().querySelector<HTMLInputElement>('#meta-aud-input-wa-1')!;
    const turnOn = () => {
      const input = toggle();
      input.checked = true;
      input.dispatchEvent(new Event('change'));
      fixture.detectChanges();
      return input;
    };

    it('C8: activar pide la cuenta publicitaria, crea el público y avisa', () => {
      mockApi.getWaAdAccounts.mockReturnValue(of([{ id: '123456', name: 'Maya CRM', status: 1 }]));
      mockApi.setWaMetaAudience.mockReturnValue(of({ enabled: true, adAccountId: '123456', adAccountName: 'Maya CRM', audienceId: 'aud1', uploaded: 3, lastSyncAt: '2026-12-14T10:00:00Z' }));
      expect(el().querySelector('label[for="meta-aud-input-wa-1"]')?.textContent).toContain('Público de compradores');
      turnOn();
      expect(mockApi.getWaAdAccounts).toHaveBeenCalledWith('wa-1');
      const select = el().querySelector<HTMLSelectElement>('#meta-aud-select-wa-1')!;
      expect(select.textContent).toContain('Maya CRM (123456)');
      // Una sola cuenta: queda elegida.
      expect(component.audPick()).toBe('123456');
      (Array.from(el().querySelectorAll<HTMLButtonElement>('.meta-aud-setup button')).find((b) => b.textContent?.includes('Crear público'))!).click();
      fixture.detectChanges();
      expect(mockApi.setWaMetaAudience).toHaveBeenCalledWith('wa-1', true, '123456');
      expect(mockToast.success).toHaveBeenCalledWith('Público creado: 3 compradores subidos');
      const box = el().querySelector('[data-testid="meta-aud-wa-1"]')!;
      expect(box.textContent).toContain('Compradores subidos: 3');
      expect(box.querySelector('.meta-aud-setup')).toBeNull();
    });

    it('C8: si no se pueden leer las cuentas, avisa y el interruptor vuelve a apagado', () => {
      mockApi.getWaAdAccounts.mockReturnValue(throwError(() => ({ error: { message: 'Sin ads_management' } })));
      const input = turnOn();
      expect(mockToast.error).toHaveBeenCalledWith('Sin ads_management');
      expect(input.checked).toBe(false);
      expect(el().querySelector('.meta-aud-setup')).toBeNull();
    });

    it('C8: muestra el error guardado, sincroniza y desactiva', () => {
      mockApi.getWaAccounts.mockReturnValue(of([
        { ...accounts[0], metaAudience: { enabled: true, adAccountId: '123456', audienceId: 'aud1', uploaded: 2, lastError: 'Meta pide aceptar los términos' } },
      ]));
      fixture = TestBed.createComponent(WhatsappSettingsComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
      const box = el().querySelector('[data-testid="meta-aud-wa-1"]')!;
      expect(box.querySelector('[role="alert"]')?.textContent).toContain('aceptar los términos');
      expect(toggle().checked).toBe(true);

      mockApi.syncWaMetaAudience.mockReturnValue(of({ enabled: true, adAccountId: '123456', audienceId: 'aud1', uploaded: 5 }));
      (Array.from(box.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.includes('Sincronizar ahora'))!).click();
      expect(mockApi.syncWaMetaAudience).toHaveBeenCalledWith('wa-1');
      expect(mockToast.success).toHaveBeenCalledWith('Sincronizado: 5 compradores');

      mockApi.setWaMetaAudience.mockReturnValue(of({ enabled: false, adAccountId: '123456', audienceId: 'aud1' }));
      const input = toggle();
      input.checked = false;
      input.dispatchEvent(new Event('change'));
      expect(mockApi.setWaMetaAudience).toHaveBeenCalledWith('wa-1', false);
      expect(mockToast.success).toHaveBeenCalledWith('Público de compradores desactivado');
    });
  });

  describe('Alta con Meta robusta (HU125)', () => {
    const el = () => fixture.nativeElement as HTMLElement;
    const fromMeta = (data: unknown) =>
      window.dispatchEvent(new MessageEvent('message', { origin: 'https://www.facebook.com', data: JSON.stringify(data) }));
    const c = () => component as unknown as {
      finishWaConnect(code: string): void;
      onClosedWithoutCode(): void;
      wizard(): { id: string; label: string } | null;
    };

    it('C1: antes de abrir Meta dice qué botón pulsar al final', () => {
      expect(el().querySelector('[data-testid="es-hint"]')?.textContent).toContain('Ir a la configuración de la función');
    });

    it('C1: CANCEL avisa el paso y lo registra en el servidor', () => {
      fromMeta({ type: 'WA_EMBEDDED_SIGNUP', event: 'CANCEL', data: { current_step: 'PHONE_NUMBER_VERIFICATION' } });
      expect(mockToast.info).toHaveBeenCalledWith(expect.stringContaining('verificación del número'));
      expect(mockApi.reportWaSignupEvent).toHaveBeenCalledWith({ event: 'CANCEL', step: 'PHONE_NUMBER_VERIFICATION' });
    });

    it('C1: ERROR muestra el mensaje de Meta', () => {
      fromMeta({ type: 'WA_EMBEDDED_SIGNUP', event: 'ERROR', data: { error_message: 'Número en uso', error_code: 2388 } });
      expect(mockToast.error).toHaveBeenCalledWith(expect.stringContaining('Número en uso'));
      expect(mockApi.reportWaSignupEvent).toHaveBeenCalledWith(expect.objectContaining({ event: 'ERROR', errorCode: '2388' }));
    });

    it('C1: mensajes de otro origen se ignoran', () => {
      window.dispatchEvent(new MessageEvent('message', { origin: 'https://evil.test', data: JSON.stringify({ type: 'WA_EMBEDDED_SIGNUP', event: 'CANCEL' }) }));
      expect(mockApi.reportWaSignupEvent).not.toHaveBeenCalled();
    });

    it('C1: FINISH y ventana cerrada sin código deja «Falta un paso»', () => {
      vi.useFakeTimers();
      try {
        fromMeta({ type: 'WA_EMBEDDED_SIGNUP', event: 'FINISH', data: { waba_id: '310', phone_number_id: '320' } });
        expect(mockApi.reportWaSignupEvent).toHaveBeenCalledWith({ event: 'FINISH', wabaId: '310', phoneNumberId: '320', businessId: undefined });
        c().onClosedWithoutCode();
        vi.advanceTimersByTime(1600);
        fixture.detectChanges();
        expect(mockApi.reportWaSignupEvent).toHaveBeenCalledWith(expect.objectContaining({ event: 'NO_CODE', wabaId: '310' }));
        expect(el().querySelector('[data-testid="es-pending"]')?.textContent).toContain('Falta un paso');
      } finally {
        vi.useRealTimers();
      }
    });

    it('C1: el alta pendiente del servidor aparece al entrar y se puede descartar', () => {
      mockApi.getWaPendingSignup.mockReturnValue(of({ pending: { wabaId: '310', at: '2026-12-18', metaConfirmed: true } }));
      fixture = TestBed.createComponent(WhatsappSettingsComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
      const banner = el().querySelector('[data-testid="es-pending"]') as HTMLElement;
      expect(banner.textContent).toContain('confirmó');
      (banner.querySelector('.btn-ghost') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(mockApi.dismissWaPendingSignup).toHaveBeenCalled();
      expect(el().querySelector('[data-testid="es-pending"]')).toBeNull();
    });

    it('C1: al conectar bien abre el asistente; con pasos pendientes avisa', () => {
      const ok = { _id: 'wa-9', label: 'Nueva', provider: 'cloudapi', active: true, setup: { registered: true, webhook: true, checkedAt: '' } };
      mockApi.connectWaOauth.mockReturnValue(of(ok));
      (component as unknown as { waSignupData: unknown }).waSignupData = { wabaId: '310', phoneNumberId: '320' };
      c().finishWaConnect('CODE');
      expect(mockToast.success).toHaveBeenCalledWith('Cuenta de WhatsApp conectada');
      expect(c().wizard()).toEqual({ id: 'wa-9', label: 'Nueva' });

      mockApi.connectWaOauth.mockReturnValue(of({ ...ok, setup: { registered: false, needsPin: true, webhook: true, checkedAt: '' } }));
      c().finishWaConnect('CODE');
      expect(mockToast.warning).toHaveBeenCalledWith(expect.stringContaining('Puesta en marcha'));
    });
  });
});
