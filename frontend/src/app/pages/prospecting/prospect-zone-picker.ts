import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { LucideAngularModule, MapPin, X } from 'lucide-angular';
import { ToastService } from '../../shared/toast';
import { ProspectingApiService } from '../../core/api/prospecting-api.service';
import { GeoArea, GeoPlace } from '../../shared/models/prospecting.model';

/** Radios que se ofrecen; el máximo es el de Google Places. */
export const ZONE_RADII = [1, 2, 5, 10, 20, 50];

/** Caja del mapa que cubre el círculo, con un margen para que se vea entero. */
export function zoneBbox(geo: GeoArea): [number, number, number, number] {
  const dLat = (geo.radiusKm * 1.15) / 111;
  const dLng = dLat / Math.max(0.2, Math.cos((geo.lat * Math.PI) / 180));
  return [geo.lng - dLng, geo.lat - dLat, geo.lng + dLng, geo.lat + dLat];
}

/**
 * Zona de la búsqueda (HU106): el texto, y opcionalmente un punto del mapa con
 * su radio. El mapa es una vista previa de OpenStreetMap.
 */
@Component({
  selector: 'app-prospect-zone-picker',
  standalone: true,
  imports: [FormsModule, LucideAngularModule],
  template: `
    <div class="field">
      <label class="label" for="zone-text">Zona</label>
      <div class="zone-row">
        <input id="zone-text" class="input" [ngModel]="location" (ngModelChange)="onText($event)"
          (keyup.enter)="locate()" placeholder="Ej. Miraflores, Lima" autocomplete="off" />
        <button type="button" class="btn btn-secondary" (click)="locate()" [disabled]="locating() || location.trim().length < 3">
          <lucide-icon [img]="MapPin" [size]="16"></lucide-icon> {{ locating() ? 'Buscando…' : 'Ubicar en el mapa' }}
        </button>
      </div>

      @if (places().length) {
        <ul class="places" aria-label="Lugares encontrados">
          @for (p of places(); track p.label) {
            <li><button type="button" class="place" (click)="pick(p)">
              <lucide-icon [img]="MapPin" [size]="14"></lucide-icon> <span>{{ p.label }}</span>
            </button></li>
          }
        </ul>
      }

      @if (geo; as g) {
        <div class="zone-card">
          <div class="zone-head">
            <span class="zone-label"><lucide-icon [img]="MapPin" [size]="15"></lucide-icon> {{ g.label || 'Zona elegida' }}</span>
            <button type="button" class="btn btn-ghost btn-sm" (click)="clear()"><lucide-icon [img]="X" [size]="14"></lucide-icon> Quitar</button>
          </div>
          <div class="zone-radius">
            <label class="label" for="zone-radius">Radio de búsqueda</label>
            <select id="zone-radius" class="select" [ngModel]="g.radiusKm" (ngModelChange)="setRadius($event)">
              @for (r of radii; track r) { <option [ngValue]="r">{{ r }} km</option> }
            </select>
          </div>
          <iframe class="map" [src]="mapUrl(g)" title="Mapa de la zona elegida" loading="lazy" referrerpolicy="no-referrer"></iframe>
        </div>
      } @else {
        <span class="hint">Ubícala en el mapa para limitar la búsqueda a un radio. Sin ubicarla se usa el texto.</span>
      }
    </div>
  `,
  styles: [`
    .field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
    .label { font-size: 13px; font-weight: 600; color: var(--color-text-main); }
    .hint { font-size: 12px; color: var(--color-text-muted); }
    .zone-row { display: flex; gap: 8px; }
    .zone-row .input { flex: 1; min-width: 0; }
    .zone-row .btn { flex-shrink: 0; }
    .places { list-style: none; margin: 4px 0 0; padding: 6px; background: var(--color-white); border: 1px solid var(--color-border); border-radius: var(--radius-md); box-shadow: var(--shadow-sm); display: flex; flex-direction: column; gap: 2px; }
    .place { width: 100%; display: flex; align-items: flex-start; gap: 8px; text-align: left; background: none; border: none; padding: 9px 10px; border-radius: var(--radius-sm); font: 13px var(--font-base); color: var(--color-text-main); cursor: pointer; }
    .place:hover, .place:focus-visible { background: var(--color-bg-light); outline: none; }
    .place lucide-icon { color: var(--color-brand); flex-shrink: 0; margin-top: 2px; }
    .place span { overflow-wrap: anywhere; }
    .zone-card { margin-top: 6px; padding: 16px; border-radius: var(--radius-md); background: var(--color-bg-light); display: flex; flex-direction: column; gap: 12px; }
    .zone-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
    .zone-label { display: inline-flex; gap: 6px; font-size: 13px; font-weight: 600; overflow-wrap: anywhere; min-width: 0; }
    .zone-label lucide-icon { color: var(--color-brand); flex-shrink: 0; margin-top: 2px; }
    .zone-radius { display: flex; align-items: center; gap: 10px; }
    .zone-radius .select { max-width: 140px; }
    .map { width: 100%; height: 220px; border: 0; border-radius: var(--radius-md); background: var(--color-bg-app); }
    @media (max-width: 768px) {
      .zone-row { flex-direction: column; }
      .zone-row .btn { justify-content: center; }
    }
  `],
})
export class ProspectZonePickerComponent {
  private api = inject(ProspectingApiService);
  private toast = inject(ToastService);
  private sanitizer = inject(DomSanitizer);

  readonly MapPin = MapPin; readonly X = X;
  readonly radii = ZONE_RADII;

  @Input() location = '';
  @Output() locationChange = new EventEmitter<string>();
  @Input() geo: GeoArea | null = null;
  @Output() geoChange = new EventEmitter<GeoArea | null>();

  places = signal<GeoPlace[]>([]);
  locating = signal(false);
  /** El iframe solo se recarga cuando cambia la zona, no en cada detección de cambios. */
  private mapKey = '';
  private mapSafe: SafeResourceUrl | null = null;

  onText(value: string) {
    this.location = value;
    this.locationChange.emit(value);
    this.places.set([]);
    // El punto del mapa ya no corresponde al texto nuevo.
    if (this.geo) this.setGeo(null);
  }

  locate() {
    const q = this.location.trim();
    if (q.length < 3 || this.locating()) return;
    this.locating.set(true);
    this.api.geocode(q).subscribe({
      next: (list) => {
        this.locating.set(false);
        this.places.set(list);
        if (!list.length) this.toast.error('No encontramos esa zona. Prueba con ciudad y país.');
      },
      error: (err: { error?: { message?: string } }) => {
        this.locating.set(false);
        this.toast.error(err.error?.message || 'No se pudo consultar el mapa');
      },
    });
  }

  pick(p: GeoPlace) {
    this.places.set([]);
    // El texto queda corto ("Miraflores, Lima"): es el que usan las búsquedas.
    this.location = p.label.split(',').slice(0, 2).map(s => s.trim()).join(', ');
    this.locationChange.emit(this.location);
    this.setGeo({
      lat: p.lat,
      lng: p.lng,
      radiusKm: ZONE_RADII.find(r => r >= p.radiusKm) ?? ZONE_RADII[ZONE_RADII.length - 1],
      label: p.label,
    });
  }

  setRadius(radiusKm: number) {
    if (this.geo) this.setGeo({ ...this.geo, radiusKm });
  }

  clear() { this.setGeo(null); }

  private setGeo(geo: GeoArea | null) {
    this.geo = geo;
    this.geoChange.emit(geo);
  }

  mapUrl(g: GeoArea): SafeResourceUrl {
    const key = `${g.lat},${g.lng},${g.radiusKm}`;
    if (key !== this.mapKey || !this.mapSafe) {
      this.mapKey = key;
      const bbox = zoneBbox(g).map(n => Number(n).toFixed(5)).join(',');
      // Solo números propios en la URL: es seguro marcarla como recurso de confianza.
      this.mapSafe = this.sanitizer.bypassSecurityTrustResourceUrl(
        `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${Number(g.lat).toFixed(5)},${Number(g.lng).toFixed(5)}`,
      );
    }
    return this.mapSafe;
  }
}
