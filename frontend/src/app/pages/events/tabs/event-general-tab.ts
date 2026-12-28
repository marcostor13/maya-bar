import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { LucideAngularModule, ImagePlus, Trash2 } from 'lucide-angular';
import { EventDetailStore } from '../event-detail.store';
import { EventTicketsEditorComponent } from './event-tickets-editor';
import { EventsApiService } from '../../../core/api/events-api.service';
import { ToastService } from '../../../shared/toast';

/** Tipos de imagen que WhatsApp y las redes muestran como miniatura. */
const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const LOGO_MAX_BYTES = 5 * 1024 * 1024;

@Component({
  selector: 'app-event-general-tab',
  standalone: true,
  imports: [ReactiveFormsModule, LucideAngularModule, EventTicketsEditorComponent],
  template: `
    <div class="p-6">

      <form [formGroup]="form" (ngSubmit)="saveEvent()">

        <div class="field mb-5">
          <label for="event-general-tab-campo-1" class="field-label">Título del evento *</label>
          <input id="event-general-tab-campo-1" class="input input-lg" formControlName="title" placeholder="Ej: Cena Degustación 5 Tiempos" autofocus />
          @if (form.get('title')?.invalid && form.get('title')?.touched) {
            <span class="field-hint-error">El título es requerido</span>
          }
        </div>

        <div class="field mb-5">
          <label class="field-label" for="ev-description">Descripción</label>
          <textarea id="ev-description" class="textarea" formControlName="description" rows="4"
            placeholder="Qué es, qué incluye, cómo llegar..."></textarea>
          <span class="field-hint">Se muestra en la página pública del evento.</span>
        </div>

        <!-- HU96: logo = miniatura al compartir el enlace -->
        <div class="field mb-5">
          <span class="field-label" id="ev-logo-label">Logo del evento</span>
          <div class="logo-row">
            <div class="logo-thumb" aria-hidden="true">
              @if (store.logoUrl()) {
                <img [src]="store.logoUrl()" alt="" />
              } @else {
                <lucide-icon [img]="ImagePlus" [size]="24"></lucide-icon>
              }
            </div>
            <div class="logo-actions">
              <button type="button" class="btn btn-secondary btn-sm" (click)="logoInput.click()" [disabled]="uploadingLogo()"
                aria-describedby="ev-logo-label">
                <lucide-icon [img]="ImagePlus" [size]="14"></lucide-icon>
                {{ uploadingLogo() ? 'Subiendo...' : (store.logoUrl() ? 'Cambiar logo' : 'Subir logo') }}
              </button>
              @if (store.logoUrl()) {
                <button type="button" class="btn btn-ghost btn-sm" (click)="removeLogo()">
                  <lucide-icon [img]="Trash2" [size]="14"></lucide-icon> Quitar
                </button>
              }
            </div>
            <input #logoInput type="file" hidden accept="image/png,image/jpeg,image/webp" (change)="onLogoChange($event)" />
          </div>
          <span class="field-hint">Es la miniatura que aparece al compartir el enlace por WhatsApp, Facebook o LinkedIn. Cuadrado, PNG o JPG, mínimo 300 × 300 px. Sin logo se usa la portada o el logo de tu empresa.</span>
        </div>

        <div class="field mb-5">
          <label class="field-label" for="ev-location">Lugar (opcional)</label>
          <input id="ev-location" class="input" formControlName="location" maxlength="200"
            placeholder="Vacío = la dirección del local" autocomplete="street-address" />
          <span class="field-hint">Los invitados lo ven con un botón "Cómo llegar".</span>
        </div>

        <div class="field mb-5">
          <label class="field-label" for="ev-maps-link">Link de Google Maps (opcional)</label>
          <input id="ev-maps-link" class="input" formControlName="mapsLink" maxlength="500" type="url" inputmode="url"
            placeholder="https://maps.app.goo.gl/..." />
          @if (store.form.controls.mapsLink.invalid && store.form.controls.mapsLink.touched) {
            <span class="field-error">El link debe empezar con https://</span>
          } @else {
            <span class="field-hint">En Google Maps toca "Compartir" y pega el link. "Cómo llegar" abre este link; vacío = se busca el lugar.</span>
          }
        </div>

        <div class="field-row mb-5">
          <div class="field">
            <label for="event-general-tab-campo-2" class="field-label">Fecha *</label>
            <input id="event-general-tab-campo-2" class="input" type="date" formControlName="date" />
            @if (form.get('date')?.invalid && form.get('date')?.touched) {
              <span class="field-hint-error">La fecha es requerida</span>
            }
          </div>
          <div class="field">
            <label for="event-general-tab-campo-3" class="field-label">Estado</label>
            <select id="event-general-tab-campo-3" class="input" formControlName="status">
              <option value="draft">Borrador</option>
              <option value="published">Publicado</option>
              <option value="cancelled">Cancelado</option>
            </select>
          </div>
        </div>

        <div class="field-row mb-5">
          <div class="field">
            <label for="event-general-tab-campo-4" class="field-label">{{ store.onlinePayment() ? 'Precio de referencia (S/)' : 'Precio en el local (S/)' }}</label>
            <input id="event-general-tab-campo-4" class="input" type="number" formControlName="price" min="0" />
          </div>
          <div class="field">
            <label for="event-general-tab-campo-5" class="field-label">Capacidad máx. (0 = ilimitada)</label>
            <input id="event-general-tab-campo-5" class="input" type="number" formControlName="capacity" min="0" />
          </div>
        </div>

        <div class="field-row mb-6">
          <div class="field">
            <label for="event-general-tab-campo-6" class="field-label">Hora inicio</label>
            <input id="event-general-tab-campo-6" class="input" type="time" formControlName="startTime" />
          </div>
          <div class="field">
            <label for="event-general-tab-campo-7" class="field-label">Hora fin</label>
            <input id="event-general-tab-campo-7" class="input" type="time" formControlName="endTime" />
          </div>
        </div>

        <!-- Guardar: barra fija del detalle (HU29). Enter en un campo también guarda. -->
        <button type="submit" hidden aria-hidden="true" tabindex="-1"></button>
      </form>
    </div>
    <app-event-tickets-editor />
  `,
  styles: [`
    :host { display: block; }

    .p-6 { padding: 24px; }
    .mb-5 { margin-bottom: 20px; } .mb-6 { margin-bottom: 24px; }
    .field-hint { font-size: 12px; color: var(--color-text-muted); }

    /* ── Fields ── */
    .field { display: flex; flex-direction: column; gap: 8px; }
    .field-row { display: flex; gap: 20px; }
    .field-row .field { flex: 1; }
    .field-label { font-size: 14px; font-weight: 600; color: var(--color-text-main); }
    .input-lg { font-size: 16px; padding: 12px 16px; }
    .field-hint-error { font-size: 12px; color: var(--color-error-text); margin-top: 2px; }

    .logo-row { display: flex; align-items: center; gap: 16px; }
    .logo-thumb { width: 72px; height: 72px; flex-shrink: 0; border-radius: var(--radius-md, 12px); border: 1px dashed var(--color-border);
      background: var(--color-bg-app); display: flex; align-items: center; justify-content: center; overflow: hidden; color: var(--color-text-muted); }
    .logo-thumb img { width: 100%; height: 100%; object-fit: cover; }
    .logo-actions { display: flex; flex-wrap: wrap; gap: 8px; }

    @media (max-width: 768px) {
      .p-6 { padding: 16px; }

      .field-row { flex-direction: column; gap: 16px; }
    }
  `],
})
export class EventGeneralTabComponent {
  store = inject(EventDetailStore);

  private api = inject(EventsApiService);
  private toast = inject(ToastService);

  readonly ImagePlus = ImagePlus;
  readonly Trash2 = Trash2;

  form = this.store.form;
  uploadingLogo = signal(false);

  saveEvent() { this.store.saveEvent(); }

  /** Sube el logo; queda pendiente de guardar como el resto del formulario (HU96). */
  async onLogoChange(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!LOGO_TYPES.includes(file.type)) {
      this.toast.error('El logo debe ser PNG, JPG o WebP');
      return;
    }
    if (file.size > LOGO_MAX_BYTES) {
      this.toast.error('El logo pesa más de 5 MB');
      return;
    }
    this.uploadingLogo.set(true);
    try {
      const res = await firstValueFrom(this.api.upload(file));
      this.store.logoUrl.set(res.url);
      this.toast.success('Logo listo. Guarda el evento para aplicarlo.');
    } catch (err: unknown) {
      const e = err as { error?: { message?: string } };
      this.toast.error(e.error?.message || 'No se pudo subir el logo');
    } finally {
      this.uploadingLogo.set(false);
    }
  }

  removeLogo() { this.store.logoUrl.set(''); }
}
