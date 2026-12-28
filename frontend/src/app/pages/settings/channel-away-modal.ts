import { ChangeDetectionStrategy, Component, ElementRef, HostListener, OnInit, afterNextRender, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, X, Moon, Loader2 } from 'lucide-angular';
import { AccountsApiService } from '../../core/api/accounts-api.service';
import { ToastService } from '../../shared/toast';
import type { AwayMessage } from '../../shared/models/accounts.model';
import { DialogFocusDirective } from '../../shared/dialog-focus';

/**
 * Respuesta fuera de horario de una cuenta de Instagram o Messenger (HU122):
 * fuera del horario de atención, quien escribe la recibe una vez por noche.
 */
@Component({
  selector: 'app-channel-away-modal',
  standalone: true,
  imports: [DialogFocusDirective, FormsModule, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="overlay" (click)="closed.emit()">
      <div class="modal animate-fade-in" role="dialog" aria-modal="true" aria-labelledby="away-title" (click)="$event.stopPropagation()" appDialogFocus (dialogEscape)="closed.emit()">
        <button class="btn btn-ghost btn-icon btn-sm close" (click)="closed.emit()" aria-label="Cerrar">
          <lucide-icon [img]="X" [size]="16"></lucide-icon>
        </button>
        <h3 id="away-title"><lucide-icon [img]="Moon" [size]="18" aria-hidden="true"></lucide-icon> Fuera de horario</h3>
        <p class="muted">Fuera de tu horario de atención, a quien escriba por {{ channelName() }} le llega este mensaje una sola vez hasta que vuelvas a abrir.</p>

        @if (loading()) {
          <p class="muted"><lucide-icon [img]="Loader2" [size]="14" class="spin"></lucide-icon> Cargando…</p>
        } @else {
          <label class="switch-row">
            <input type="checkbox" role="switch" class="switch" [(ngModel)]="form.enabled" />
            <span>Enviar respuesta fuera de horario</span>
          </label>
          <div class="hours">
            <label>Abre a las
              <select class="select" [(ngModel)]="form.from" aria-label="Hora de apertura">
                @for (h of openHours; track h) { <option [ngValue]="h">{{ hh(h) }}</option> }
              </select>
            </label>
            <label>Cierra a las
              <select class="select" [(ngModel)]="form.to" aria-label="Hora de cierre">
                @for (h of closeHours; track h) { <option [ngValue]="h">{{ hh(h) }}</option> }
              </select>
            </label>
          </div>
          <label class="field">Mensaje
            <textarea class="textarea" rows="4" maxlength="640" [(ngModel)]="form.text"
              placeholder="¡Gracias por escribir! Ahora estamos cerrados; te respondemos mañana desde las 9 a. m."></textarea>
          </label>
          <p class="muted small">Hora de Lima. Si tu agente IA responde a toda hora, no necesitas esto.</p>
        }

        <div class="actions">
          <button class="btn btn-ghost" (click)="closed.emit()">Cancelar</button>
          <button class="btn btn-primary" [disabled]="saving() || loading()" (click)="save()">{{ saving() ? 'Guardando…' : 'Guardar' }}</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,0.45); backdrop-filter: blur(3px); display: flex; align-items: center; justify-content: center; z-index: 100; }
    .modal { position: relative; width: calc(100% - 48px); max-width: 480px; padding: 28px 32px; background: var(--color-white); border-radius: var(--radius-lg); box-shadow: var(--shadow-lg); transition: var(--transition-spring); max-height: calc(100dvh - 48px); overflow-y: auto; box-sizing: border-box; display: flex; flex-direction: column; gap: 14px; }
    .close { position: absolute; top: 14px; right: 14px; }
    h3 { display: flex; align-items: center; gap: 8px; font-family: var(--font-heading); font-size: 18px; margin: 0; }
    .muted { color: var(--color-text-muted); font-size: 13px; margin: 0; line-height: 1.45; }
    .small { font-size: 12px; }
    .switch-row { display: flex; align-items: center; gap: 10px; font-size: 14px; font-weight: 600; cursor: pointer; }
    .switch { appearance: none; width: 40px; height: 24px; border-radius: var(--radius-pill); background: var(--color-border); position: relative; cursor: pointer; transition: background .2s; flex-shrink: 0; margin: 0; }
    .switch::after { content: ''; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: var(--color-white); transition: transform .2s; }
    .switch:checked { background: var(--color-brand); }
    .switch:checked::after { transform: translateX(16px); }
    .switch:focus-visible { outline: 2px solid var(--color-brand); outline-offset: 2px; }
    .hours { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .hours label, .field { display: flex; flex-direction: column; gap: 6px; font-size: 13px; font-weight: 600; }
    .actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 6px; flex-wrap: wrap; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .spin { animation: spin 1s linear infinite; display: inline-block; }
    @media (max-width: 480px) { .modal { padding: 22px 20px; } .hours { grid-template-columns: 1fr; } }
  `],
})
export class ChannelAwayModalComponent implements OnInit {
  private api = inject(AccountsApiService);
  private toast = inject(ToastService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  channel = input.required<'instagram' | 'messenger'>();
  accountId = input.required<string>();
  closed = output<void>();

  readonly X = X;
  readonly Moon = Moon;
  readonly Loader2 = Loader2;
  readonly openHours = Array.from({ length: 24 }, (_, i) => i);
  readonly closeHours = Array.from({ length: 24 }, (_, i) => i + 1);

  form: AwayMessage = { enabled: false, text: '', from: 9, to: 18 };
  loading = signal(true);
  saving = signal(false);

  private readonly focusOnOpen = afterNextRender(() =>
    this.host.nativeElement.querySelector<HTMLElement>('[role=dialog] button')?.focus(),
  );

  channelName() { return this.channel() === 'instagram' ? 'Instagram' : 'Messenger'; }
  hh(h: number) { return String(h % 24).padStart(2, '0') + ':00'; }

  ngOnInit() {
    this.api.getAway(this.channel(), this.accountId()).subscribe({
      next: (a) => { this.form = { ...a }; this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  @HostListener('document:keydown.escape')
  onEsc() { this.closed.emit(); }

  save() {
    if (this.form.enabled && !this.form.text.trim()) { this.toast.error('Escribe el mensaje fuera de horario'); return; }
    if (this.form.from === this.form.to % 24) { this.toast.error('La hora de apertura y la de cierre no pueden ser iguales'); return; }
    this.saving.set(true);
    this.api.setAway(this.channel(), this.accountId(), this.form).subscribe({
      next: (a) => {
        this.saving.set(false);
        this.toast.success(a.enabled ? 'Respuesta fuera de horario activada' : 'Respuesta fuera de horario guardada (apagada)');
        this.closed.emit();
      },
      error: (err: { error?: { message?: string | string[] } }) => {
        const m = err.error?.message;
        this.toast.error((Array.isArray(m) ? m[0] : m) || 'No se pudo guardar la respuesta fuera de horario');
        this.saving.set(false);
      },
    });
  }
}
