import { ChangeDetectionStrategy, Component, ElementRef, HostListener, OnInit, afterNextRender, computed, inject, input, output, signal } from '@angular/core';
import { LucideAngularModule, Facebook, X, Loader2, AlertTriangle, CheckCircle2 } from 'lucide-angular';
import { AccountsApiService } from '../../core/api/accounts-api.service';
import { ToastService } from '../../shared/toast';
import { ConfirmService } from '../../shared/confirm';
import type { MsAccount, MsPendingPage } from '../../shared/models/accounts.model';
import { DialogFocusDirective } from '../../shared/dialog-focus';

/**
 * Selector de Páginas tras Facebook Login (HU118): solo se conectan las que
 * el usuario marca. Las que están en otra empresa piden "Mover a esta empresa".
 */
@Component({
  selector: 'app-ms-page-picker',
  standalone: true,
  imports: [DialogFocusDirective, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="overlay" (click)="close()">
      <div class="modal card animate-fade-in" role="dialog" aria-modal="true" aria-labelledby="picker-title" (click)="$event.stopPropagation()" appDialogFocus (dialogEscape)="close()">
        <button class="btn btn-ghost btn-icon btn-sm close" (click)="close()" aria-label="Cerrar">
          <lucide-icon [img]="X" [size]="16"></lucide-icon>
        </button>
        <div class="head">
          <div class="icon"><lucide-icon [img]="Facebook" [size]="20" aria-hidden="true"></lucide-icon></div>
          <div>
            <h2 id="picker-title">Elige qué Páginas conectar</h2>
            <p class="muted">Solo las marcadas recibirán mensajes en Maya.</p>
          </div>
        </div>

        @if (loading()) {
          <p class="muted center"><lucide-icon [img]="Loader2" [size]="16" class="spin"></lucide-icon> Cargando tus Páginas…</p>
        } @else if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        } @else {
          <ul class="pages">
            @for (p of pages(); track p.id) {
              <li>
                <label class="page" [class.selected]="selected().has(p.id)">
                  <input type="checkbox" [checked]="selected().has(p.id)" (change)="toggle(p.id)" [attr.aria-label]="p.name || p.id" />
                  @if (p.picture) { <img [src]="p.picture" alt="" width="36" height="36" /> }
                  @else { <span class="avatar" aria-hidden="true">{{ (p.name || '?').charAt(0) }}</span> }
                  <span class="info">
                    <span class="name">{{ p.name || 'Página ' + p.id }}</span>
                    @if (p.connectedHere) {
                      <span class="tag ok"><lucide-icon [img]="CheckCircle2" [size]="12"></lucide-icon> Ya conectada aquí</span>
                    } @else if (p.inOtherCompany) {
                      <span class="tag warn"><lucide-icon [img]="AlertTriangle" [size]="12"></lucide-icon> Conectada en otra empresa de Maya</span>
                    } @else if (p.username) {
                      <span class="sub">&#64;{{ p.username }}</span>
                    }
                  </span>
                </label>
              </li>
            }
          </ul>
        }

        <div class="actions">
          <button class="btn btn-ghost" (click)="close()">Cancelar</button>
          <button class="btn btn-primary" [disabled]="!selected().size || saving()" (click)="connect()">
            {{ saving() ? 'Conectando…' : connectText() }}
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,0.45); backdrop-filter: blur(3px); display: flex; align-items: center; justify-content: center; z-index: 100; }
    .modal { position: relative; width: calc(100% - 48px); max-width: 480px; max-height: calc(100vh - 48px); display: flex; flex-direction: column; padding: 28px 32px; border-radius: var(--radius-lg); background: var(--color-white); box-shadow: var(--shadow-lg); transition: var(--transition-spring); }
    .close { position: absolute; top: 14px; right: 14px; }
    .head { display: flex; gap: 12px; align-items: flex-start; margin-bottom: 16px; padding-right: 28px; }
    .icon { width: 40px; height: 40px; border-radius: var(--radius-lg); display: grid; place-items: center; flex-shrink: 0; background: var(--color-messenger-light); color: var(--color-messenger); }
    h2 { font-family: var(--font-heading); font-size: 18px; margin: 0 0 2px; }
    .muted { color: var(--color-text-muted); font-size: 13px; margin: 0; }
    .center { display: flex; align-items: center; gap: 8px; justify-content: center; padding: 24px 0; }
    .error { color: var(--color-error-text); font-size: 14px; }
    .pages { list-style: none; margin: 0; padding: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; }
    .page { display: flex; align-items: center; gap: 12px; padding: 10px 14px; border: 1px solid var(--color-border); border-radius: var(--radius-lg); cursor: pointer; transition: border-color .15s, background .15s; }
    .page.selected { border-color: var(--color-brand); background: var(--color-brand-light); }
    .page input { width: 18px; height: 18px; accent-color: var(--color-brand); flex-shrink: 0; }
    .page img, .avatar { width: 36px; height: 36px; border-radius: var(--radius-pill); flex-shrink: 0; object-fit: cover; }
    .avatar { display: grid; place-items: center; background: var(--color-messenger-light); color: var(--color-messenger); font-weight: 700; }
    .info { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .name { font-weight: 600; font-size: 14px; color: var(--color-text-main); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .sub { font-size: 12px; color: var(--color-text-muted); }
    .tag { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 600; }
    .tag.ok { color: var(--color-success-text); }
    .tag.warn { color: var(--color-warning-text); }
    .actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .spin { animation: spin 1s linear infinite; display: inline-block; }
    @media (max-width: 480px) { .modal { padding: 24px 18px; } .actions .btn { flex: 1; justify-content: center; } }
  `],
})
export class MsPagePickerComponent implements OnInit {
  private api = inject(AccountsApiService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  // El foco entra al diálogo al abrirlo (teclado y lectores de pantalla).
  private readonly focusOnOpen = afterNextRender(() =>
    this.host.nativeElement.querySelector<HTMLElement>('[role=dialog] button')?.focus(),
  );

  pendingId = input.required<string>();
  connected = output<MsAccount[]>();
  closed = output<void>();

  readonly Facebook = Facebook;
  readonly X = X;
  readonly Loader2 = Loader2;
  readonly AlertTriangle = AlertTriangle;
  readonly CheckCircle2 = CheckCircle2;

  pages = signal<MsPendingPage[]>([]);
  selected = signal<Set<string>>(new Set());
  loading = signal(true);
  saving = signal(false);
  error = signal('');
  connectText = computed(() => {
    const n = this.selected().size;
    return n === 1 ? 'Conectar 1 Página' : `Conectar ${n} Páginas`;
  });

  ngOnInit() {
    this.api.getMsPendingPages(this.pendingId()).subscribe({
      next: ({ pages }) => {
        this.pages.set(pages);
        // Preselección: si hay una sola, o las que ya estaban conectadas aquí.
        const pre = pages.length === 1 ? pages : pages.filter((p) => p.connectedHere);
        this.selected.set(new Set(pre.map((p) => p.id)));
        this.loading.set(false);
      },
      error: (err: { error?: { message?: string } }) => {
        this.error.set(err.error?.message || 'No se pudieron cargar tus Páginas.');
        this.loading.set(false);
      },
    });
  }

  @HostListener('document:keydown.escape')
  close() { this.closed.emit(); }

  toggle(id: string) {
    const next = new Set(this.selected());
    if (next.has(id)) next.delete(id); else next.add(id);
    this.selected.set(next);
  }

  connect(move = false) {
    this.saving.set(true);
    this.api.connectMsPendingPages(this.pendingId(), [...this.selected()], move).subscribe({
      next: (accounts) => {
        this.saving.set(false);
        this.toast.success(accounts.length === 1 ? 'Página conectada' : `${accounts.length} Páginas conectadas`);
        this.connected.emit(accounts);
      },
      error: async (err: { status?: number; error?: { message?: string; conflicts?: { name?: string }[] } }) => {
        this.saving.set(false);
        if (err.status === 409 && !move) {
          const names = (err.error?.conflicts ?? []).map((c) => c.name).filter(Boolean).join(', ');
          const ok = await this.confirm.confirm({
            title: 'Mover a esta empresa',
            message: `${names || 'Algunas Páginas'} ya están conectadas en otra empresa de Maya. Si continúas, dejarán de funcionar allí y se avisará a sus administradores.`,
            confirmText: 'Mover a esta empresa',
          });
          if (ok) this.connect(true);
          return;
        }
        this.toast.error(err.error?.message || 'No se pudieron conectar las Páginas');
      },
    });
  }
}
