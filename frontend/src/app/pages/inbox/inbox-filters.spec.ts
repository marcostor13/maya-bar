import { TestBed, ComponentFixture } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { InboxFiltersComponent } from './inbox-filters';
import { environment } from '../../../environments/environment';

const API = environment.apiUrl;
const campaigns = [
  { key: 'ad:120', kind: 'ad', id: '120', name: 'Promo verano', count: 4 },
  { key: 'campaign:abc', kind: 'campaign', id: 'abc', name: 'Black Friday', count: 2 },
];

describe('InboxFiltersComponent · campaña', () => {
  let fixture: ComponentFixture<InboxFiltersComponent>;
  let component: InboxFiltersComponent;
  let http: HttpTestingController;

  function flushOptions() {
    http.match(`${API}/conversations/agents`).forEach(r => r.flush([]));
    http.match(`${API}/conversations/tags`).forEach(r => r.flush([]));
    http.match(`${API}/conversations/campaigns`).forEach(r => r.flush(campaigns));
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InboxFiltersComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(InboxFiltersComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    flushOptions();
  });

  afterEach(() => http.verify());

  it('carga las campañas de origen de los chats', () => {
    expect(component.campaigns().map(c => c.key)).toEqual(['ad:120', 'campaign:abc']);
  });

  it('aplicar una campaña la deja activa y pide la lista al servidor', () => {
    const emitted = vi.fn();
    component.serverChange.subscribe(emitted);
    component.openPanel();
    flushOptions();
    component.draftCampaign.set('campaign:abc');
    component.apply();
    expect(component.campaign()).toBe('campaign:abc');
    expect(component.campaignName()).toBe('Black Friday');
    expect(component.activeCount()).toBe(1);
    expect(emitted).toHaveBeenCalledTimes(1);
  });

  it('la cuenta y «responde la IA» se aplican desde el panel y se limpian', () => {
    fixture.componentRef.setInput('accounts', [{ channel: 'whatsapp', label: 'WhatsApp', accounts: [
      { _id: 'a1', label: 'Recepción', detail: '', active: true, total: 3, unread: 0 },
      { _id: 'a2', label: 'Ventas', detail: '', active: true, total: 1, unread: 0 },
    ] }]);
    component.openPanel();
    flushOptions();
    component.draftAccount.set('a2');
    component.draftAuto.set(true);
    component.apply();
    expect(component.account()).toBe('a2');
    expect(component.accountName()).toBe('Ventas');
    expect(component.status()).toBe('auto');
    expect(component.activeCount()).toBe(2);
    component.clear();
    expect(component.account()).toBe('');
    expect(component.status()).toBe('all');
  });

  it('limpiar quita también la campaña', () => {
    component.campaign.set('ad:120');
    component.clear();
    expect(component.campaign()).toBe('');
    expect(component.activeCount()).toBe(0);
  });
});
