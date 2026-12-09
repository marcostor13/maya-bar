import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ProspectingComponent } from './prospecting';
import { ProspectingApiService } from '../../core/api/prospecting-api.service';
import { AuthService } from '../../auth/auth.service';
import { ToastService } from '../../shared/toast';
import { ConfirmService } from '../../shared/confirm';
import { ProspectSearch } from '../../shared/models/prospecting.model';

const search = (extra: Partial<ProspectSearch> = {}): ProspectSearch => ({
  _id: 'b1', name: 'Clínicas', services: 'CRM', idealCustomer: '', location: 'Lima', industries: [], maxResults: 20,
  status: 'done', queries: [], idealProfile: '', sources: ['osm'], progress: '', found: 4, createdAt: '2026-12-09T15:00:00.000Z',
  ...extra,
});

describe('ProspectingComponent — costo, canales y programación (HU106–HU108)', () => {
  const api = {
    integrations: vi.fn(), searches: vi.fn(), prospects: vi.fn(), schedules: vi.fn(),
    createSearch: vi.fn(), createSchedule: vi.fn(), updateSchedule: vi.fn(),
  };
  const toast = { success: vi.fn(), error: vi.fn() };
  const user = signal<{ role: string } | null>({ role: 'MANAGER' });

  function render(list: ProspectSearch[] = []) {
    api.integrations.mockReturnValue(of({ ai: true, places: false, serper: false, hunter: false, pageSpeed: false, osm: true }));
    api.searches.mockReturnValue(of(list));
    api.schedules.mockReturnValue(of([]));
    TestBed.configureTestingModule({
      imports: [ProspectingComponent],
      providers: [
        provideRouter([]),
        { provide: ProspectingApiService, useValue: api },
        { provide: AuthService, useValue: { currentUser: user } },
        { provide: ToastService, useValue: toast },
        { provide: ConfirmService, useValue: { confirm: vi.fn() } },
      ],
    });
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ProspectingComponent);
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(() => { vi.clearAllMocks(); user.set({ role: 'MANAGER' }); });

  it('HU107 C6: la tarjeta muestra "Costo estimado" con el importe y su desglose', () => {
    const fixture = render([search({
      cost: {
        totalUsd: 0.052, aiUsd: 0.012, aiCalls: 2, aiInputTokens: 900, aiOutputTokens: 300,
        placesUsd: 0.04, placesCalls: 1, serperUsd: 0, serperCalls: 0, osmCalls: 0, hunterCalls: 0, webPages: 3,
      },
    })]);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Costo estimado US$ 0.05');
    const chip = Array.from(el.querySelectorAll('.stats span')).find(s => s.textContent?.includes('Costo estimado'));
    expect(chip?.getAttribute('title')).toContain('Google Places: US$ 0.04 (1 llamada)');
    expect(chip?.getAttribute('title')).toContain('IA: US$ 0.01');
  });

  it('HU108: solo gestión ve el botón "Programar"', () => {
    expect((render().nativeElement as HTMLElement).textContent).toContain('Programar');
    TestBed.resetTestingModule();
    user.set({ role: 'MARKETING' });
    const el = render().nativeElement as HTMLElement;
    expect(Array.from(el.querySelectorAll('.head-actions button')).map(b => b.textContent?.trim())).toEqual(['Nueva búsqueda']);
  });

  it('HU106 C9: la búsqueda envía canales, fuente, zona e indicaciones', () => {
    const c = render().componentInstance;
    api.createSearch.mockReturnValue(of(search()));
    c.openForm();
    c.form.services = 'CRM con WhatsApp';
    c.toggleChannel('email');
    c.toggleChannel('whatsapp');
    c.toggleChannel('email');
    c.form.source = 'osm';
    c.form.instructions = 'solo clínicas con más de una sede';
    c.form.location = 'Miraflores, Lima';
    c.form.geo = { lat: -12.12, lng: -77.03, radiusKm: 5, label: 'Miraflores, Lima, Perú' };
    c.create();
    expect(api.createSearch).toHaveBeenCalledWith(expect.objectContaining({
      services: 'CRM con WhatsApp', channels: ['whatsapp'], source: 'osm',
      instructions: 'solo clínicas con más de una sede',
      geo: { lat: -12.12, lng: -77.03, radiusKm: 5, label: 'Miraflores, Lima, Perú' },
    }));
  });

  it('HU108 C9: programar envía el ritmo y el tope; sin ritmo válido avisa y no guarda', () => {
    const c = render().componentInstance;
    api.createSchedule.mockReturnValue(of({}));
    c.openSchedule();
    c.form.services = 'CRM';
    c.form.name = 'Clínicas cada 2 días';
    c.form.everyValue = 0;
    c.saveSchedule();
    expect(api.createSchedule).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('Indica cada cuánto se repite');

    c.form.everyValue = 2;
    c.form.everyUnit = 'days';
    c.form.maxCostUsd = 5;
    c.saveSchedule();
    expect(api.createSchedule).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Clínicas cada 2 días', everyValue: 2, everyUnit: 'days', maxCostUsd: 5,
    }));
    expect(c.view()).toBe('schedules');
    expect(toast.success).toHaveBeenCalled();
  });
});
