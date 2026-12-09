import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ProspectZonePickerComponent, zoneBbox } from './prospect-zone-picker';
import { ProspectingApiService } from '../../core/api/prospecting-api.service';
import { ToastService } from '../../shared/toast';
import { GeoArea } from '../../shared/models/prospecting.model';

describe('ProspectZonePickerComponent (HU106)', () => {
  const api = { geocode: vi.fn() };
  const toast = { success: vi.fn(), error: vi.fn() };

  function render() {
    TestBed.configureTestingModule({
      imports: [ProspectZonePickerComponent],
      providers: [
        { provide: ProspectingApiService, useValue: api },
        { provide: ToastService, useValue: toast },
      ],
    });
    const fixture = TestBed.createComponent(ProspectZonePickerComponent);
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(() => vi.clearAllMocks());

  it('ubicar pide los lugares y elegir uno fija el punto, el radio y el texto corto', () => {
    const fixture = render();
    const c = fixture.componentInstance;
    const geos: (GeoArea | null)[] = [];
    const texts: string[] = [];
    c.geoChange.subscribe(g => geos.push(g));
    c.locationChange.subscribe(t => texts.push(t));
    api.geocode.mockReturnValue(of([{ label: 'Miraflores, Lima, Perú', lat: -12.12, lng: -77.03, radiusKm: 3.1 }]));

    c.onText('Miraflores');
    c.locate();
    expect(api.geocode).toHaveBeenCalledWith('Miraflores');
    expect(c.places()).toHaveLength(1);

    c.pick(c.places()[0]);
    expect(geos.at(-1)).toEqual({ lat: -12.12, lng: -77.03, radiusKm: 5, label: 'Miraflores, Lima, Perú' });
    expect(texts.at(-1)).toBe('Miraflores, Lima');
    expect(c.places()).toHaveLength(0);

    fixture.detectChanges();
    const iframe = (fixture.nativeElement as HTMLElement).querySelector('iframe');
    expect(iframe?.getAttribute('src')).toContain('openstreetmap.org/export/embed.html');
    expect(iframe?.getAttribute('title')).toBe('Mapa de la zona elegida');
  });

  it('cambiar el radio o el texto actualiza o quita el punto', () => {
    const c = render().componentInstance;
    const geos: (GeoArea | null)[] = [];
    c.geoChange.subscribe(g => geos.push(g));
    c.geo = { lat: -12, lng: -77, radiusKm: 5, label: 'Lima' };
    c.setRadius(20);
    expect(geos.at(-1)?.radiusKm).toBe(20);
    c.onText('Cusco');
    expect(geos.at(-1)).toBeNull();
  });

  it('no consulta con menos de 3 letras y avisa si el mapa falla o no encuentra', () => {
    const c = render().componentInstance;
    c.onText('Li');
    c.locate();
    expect(api.geocode).not.toHaveBeenCalled();

    c.onText('Zzzz');
    api.geocode.mockReturnValue(of([]));
    c.locate();
    expect(toast.error).toHaveBeenCalledWith('No encontramos esa zona. Prueba con ciudad y país.');

    api.geocode.mockReturnValue(throwError(() => ({ error: { message: 'El mapa no respondió.' } })));
    c.locate();
    expect(toast.error).toHaveBeenCalledWith('El mapa no respondió.');
    expect(c.locating()).toBe(false);
  });

  it('la caja del mapa rodea el círculo elegido', () => {
    const [w, s, e, n] = zoneBbox({ lat: -12, lng: -77, radiusKm: 10 });
    expect(w).toBeLessThan(-77);
    expect(e).toBeGreaterThan(-77);
    expect(s).toBeLessThan(-12);
    expect(n).toBeGreaterThan(-12);
    // ~10 km son ~0,09° de latitud; con margen, la caja mide algo más del doble.
    expect(n - s).toBeGreaterThan(0.18);
    expect(n - s).toBeLessThan(0.25);
  });
});
