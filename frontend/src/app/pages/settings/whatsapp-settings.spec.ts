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
};
const mockToast = { success: vi.fn(), error: vi.fn() };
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
});
