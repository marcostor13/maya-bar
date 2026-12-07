import { TestBed, ComponentFixture } from '@angular/core/testing';
import { of } from 'rxjs';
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
});
