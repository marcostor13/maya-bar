import { ChangeDetectionStrategy, Component, ElementRef, HostListener, OnInit, afterNextRender, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, X, Plus, Trash2, Send, Loader2, MessageCircleQuestion } from 'lucide-angular';
import { AccountsApiService } from '../../core/api/accounts-api.service';
import { ToastService } from '../../shared/toast';
import { DialogFocusDirective } from '../../shared/dialog-focus';

/**
 * Preguntas frecuentes de Instagram (ice breakers, HU120): las ve quien abre
 * el chat por primera vez y, al tocarlas, le llegan al agente.
 */
@Component({
  selector: 'app-ig-ice-breakers',
  standalone: true,
  imports: [DialogFocusDirective, FormsModule, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="overlay" (click)="closed.emit()">
      <div class="modal animate-fade-in" role="dialog" aria-modal="true" aria-labelledby="ib-title" (click)="$event.stopPropagation()" appDialogFocus (dialogEscape)="closed.emit()">
        <button class="btn btn-ghost btn-icon btn-sm close" (click)="closed.emit()" aria-label="Cerrar">
          <lucide-icon [img]="X" [size]="16"></lucide-icon>
        </button>
        <h3 id="ib-title">Preguntas frecuentes</h3>
        <p class="muted">Aparecen en {{ username() ? '@' + username() : 'tu Instagram' }} cuando alguien abre el chat por primera vez. Al tocarlas, el cliente te las envía.</p>

        @if (loading()) {
          <p class="muted"><lucide-icon [img]="Loader2" [size]="14" class="spin"></lucide-icon> Cargando…</p>
        } @else {
          <div class="rows">
            @for (q of questions(); track $index; let i = $index) {
              <div class="row">
                <input class="input" [ngModel]="q" (ngModelChange)="setAt(i, $event)" maxlength="80"
                  [attr.aria-label]="'Pregunta ' + (i + 1)" placeholder="Ej: ¿Hacen envíos a provincia?" />
                <button class="btn btn-ghost btn-icon btn-sm" (click)="removeAt(i)" [attr.aria-label]="'Quitar pregunta ' + (i + 1)">
                  <lucide-icon [img]="Trash2" [size]="14"></lucide-icon>
                </button>
              </div>
            }
            @if (questions().length < 4) {
              <button class="btn btn-sm btn-secondary add" (click)="add()">
                <lucide-icon [img]="Plus" [size]="14"></lucide-icon> Añadir pregunta
              </button>
            }
          </div>

          <div class="preview" aria-hidden="true">
            <span class="preview-label"><lucide-icon [img]="MessageCircleQuestion" [size]="12"></lucide-icon> Vista previa</span>
            @for (q of filled(); track $index) { <span class="chip">{{ q }}</span> }
            @if (!filled().length) { <span class="muted small">Sin preguntas: no se mostrará nada.</span> }
          </div>
        }

        <div class="actions">
          <button class="btn btn-ghost" (click)="closed.emit()">Cancelar</button>
          <button class="btn btn-primary" [disabled]="saving() || loading()" (click)="save()">
            <lucide-icon [img]="Send" [size]="16"></lucide-icon> {{ saving() ? 'Publicando…' : 'Publicar en Instagram' }}
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,0.45); backdrop-filter: blur(3px); display: flex; align-items: center; justify-content: center; z-index: 100; }
    .modal { position: relative; width: calc(100% - 48px); max-width: 480px; padding: 28px 32px; background: var(--color-white); border-radius: var(--radius-lg); box-shadow: var(--shadow-lg); transition: var(--transition-spring); max-height: calc(100dvh - 48px); overflow-y: auto; box-sizing: border-box; }
    .close { position: absolute; top: 14px; right: 14px; }
    h3 { font-family: var(--font-heading); font-size: 18px; margin: 0 0 6px; }
    .muted { color: var(--color-text-muted); font-size: 13px; margin: 0 0 16px; line-height: 1.45; }
    .small { font-size: 12px; margin: 0; }
    .rows { display: flex; flex-direction: column; gap: 10px; }
    .row { display: flex; gap: 6px; align-items: center; }
    .row .input { flex: 1; min-width: 0; }
    .add { align-self: flex-start; }
    .preview { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; margin-top: 18px; padding: 14px; border-radius: var(--radius-lg); background: var(--color-bg-light); }
    .preview-label { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .4px; color: var(--color-text-muted); }
    .chip { border: 1px solid var(--color-border); background: var(--color-white); border-radius: 9999px; padding: 6px 12px; font-size: 13px; }
    .actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px; flex-wrap: wrap; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .spin { animation: spin 1s linear infinite; display: inline-block; }
    @media (max-width: 480px) { .modal { padding: 22px 20px; } }
  `],
})
export class IgIceBreakersComponent implements OnInit {
  private api = inject(AccountsApiService);
  private toast = inject(ToastService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  accountId = input.required<string>();
  username = input<string | undefined>();
  closed = output<void>();

  readonly X = X;
  readonly Plus = Plus;
  readonly Trash2 = Trash2;
  readonly Send = Send;
  readonly Loader2 = Loader2;
  readonly MessageCircleQuestion = MessageCircleQuestion;

  questions = signal<string[]>([]);
  loading = signal(true);
  saving = signal(false);

  private readonly focusOnOpen = afterNextRender(() =>
    this.host.nativeElement.querySelector<HTMLElement>('[role=dialog] button')?.focus(),
  );

  ngOnInit() {
    this.api.getIgIceBreakers(this.accountId()).subscribe({
      next: (r) => { this.questions.set(r.questions.length ? r.questions : ['']); this.loading.set(false); },
      error: () => { this.questions.set(['']); this.loading.set(false); },
    });
  }

  @HostListener('document:keydown.escape')
  onEsc() { this.closed.emit(); }

  filled() { return this.questions().map((q) => q.trim()).filter(Boolean); }
  setAt(i: number, v: string) { this.questions.update((qs) => qs.map((q, j) => (j === i ? v : q))); }
  removeAt(i: number) { this.questions.update((qs) => qs.filter((_, j) => j !== i)); }
  add() { this.questions.update((qs) => [...qs, '']); }

  save() {
    this.saving.set(true);
    this.api.setIgIceBreakers(this.accountId(), this.filled()).subscribe({
      next: (r) => {
        this.toast.success(r.questions.length ? 'Preguntas publicadas en Instagram' : 'Preguntas quitadas de Instagram');
        this.saving.set(false);
        this.closed.emit();
      },
      error: (err: { error?: { message?: string | string[] } }) => {
        const m = err.error?.message;
        this.toast.error((Array.isArray(m) ? m[0] : m) || 'No se pudieron publicar las preguntas');
        this.saving.set(false);
      },
    });
  }
}
