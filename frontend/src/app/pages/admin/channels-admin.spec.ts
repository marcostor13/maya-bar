import { TestBed, ComponentFixture } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { AdminChannelsComponent, type HealthReport } from './channels-admin';
import { AccountsApiService } from '../../core/api/accounts-api.service';
import { ToastService } from '../../shared/toast';
import { environment } from '../../../environments/environment';

const URL = `${environment.apiUrl}/admin/channels/health`;
const row = (over: Partial<HealthReport['rows'][number]>): HealthReport['rows'][number] => ({
  channel: 'instagram', accountId: 'a1', tenantId: 't1', tenantName: 'Tienda', label: 'IG', handle: 'tienda',
  active: true, health: 'ok', lastError: null, conversations: 4, lastInboundAt: '2026-12-17T10:00:00Z',
  lastSentAt: '2026-12-17T10:01:00Z', failed24h: 0, stale: false, ...over,
});

describe('AdminChannelsComponent — salud de las cuentas (HU123)', () => {
  let fixture: ComponentFixture<AdminChannelsComponent>;
  let http: HttpTestingController;
  const toast = { success: vi.fn(), error: vi.fn() };
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({
      imports: [AdminChannelsComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ToastService, useValue: toast },
        { provide: AccountsApiService, useValue: { getIgWebhookConfig: () => of({}), getMsWebhookConfig: () => of({}) } },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminChannelsComponent);
    fixture.detectChanges();
  });
  afterEach(() => http.verify());

  it('C1: marca la cuenta sin recibir, la que hay que reconectar y los secretos que faltan', () => {
    http.expectOne(URL).flush({
      generatedAt: '2026-12-17T12:00:00Z',
      staleHours: 48,
      server: { instagramAppSecret: false, facebookAppSecret: true, instagramAppId: true, facebookAppId: true },
      rows: [
        row({ accountId: 'a1', stale: true, lastInboundAt: null }),
        row({ accountId: 'a2', channel: 'messenger', health: 'needs_reconnect', lastError: 'Token vencido' }),
        row({ accountId: 'a3', channel: 'whatsapp' }),
      ],
    } satisfies HealthReport);
    fixture.detectChanges();
    const rows = el().querySelectorAll('tbody tr');
    expect(rows).toHaveLength(3);
    expect(rows[0].textContent).toContain('Sin recibir');
    expect(rows[0].textContent).toContain('Hace más de 30 días');
    expect(rows[1].textContent).toContain('Reconectar');
    expect(rows[1].textContent).toContain('Token vencido');
    expect(rows[2].textContent).toContain('Funcionando');
    expect(el().querySelector('.chip.bad')?.textContent).toContain('Secreto de Instagram');
  });

  it('si falla, avisa con un toast', () => {
    http.expectOne(URL).flush({ message: 'Prohibido' }, { status: 403, statusText: 'Forbidden' });
    expect(toast.error).toHaveBeenCalledWith('Prohibido');
  });
});
