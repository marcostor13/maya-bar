import { ChangeDetectionStrategy, Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, Plus, Trash2, Send, Loader2, Link, MessageSquare } from 'lucide-angular';
import { AccountsApiService } from '../../core/api/accounts-api.service';
import { ToastService } from '../../shared/toast';
import { FormPageComponent, snapshotOf } from '../../shared/form-page';
import type { MsMenuItem, MsProfile } from '../../shared/models/accounts.model';

/**
 * Saludo, botón "Empezar" y menú fijo de una Página de Messenger (HU120). Es
 * un formulario de más de 5 campos: va a pantalla completa.
 */
@Component({
  selector: 'app-ms-profile-form',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, FormPageComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-form-page title="Saludo y menú" [subtitle]="pageName() || 'Messenger'" backLabel="Configuración"
      [urlKey]="'ms-perfil-' + accountId()" [dirty]="dirty()" (closed)="closed.emit()">
      <ng-container formActions>
        <button class="btn btn-primary" [disabled]="saving() || loading()" (click)="save()">
          <lucide-icon [img]="Send" [size]="16"></lucide-icon> {{ saving() ? 'Publicando…' : 'Publicar en Messenger' }}
        </button>
      </ng-container>

      @if (loading()) {
        <p class="muted"><lucide-icon [img]="Loader2" [size]="14" class="spin"></lucide-icon> Cargando…</p>
      } @else {
        <div class="layout">
          <div class="form">
            <section class="card">
              <h2>Saludo</h2>
              <p class="muted">Lo ve quien abre tu chat por primera vez, antes de escribir.</p>
              <textarea class="textarea" rows="3" maxlength="160" [(ngModel)]="form.greeting" aria-label="Saludo"
                placeholder="Ej: ¡Hola! Te respondemos al instante. ¿En qué te ayudamos?"></textarea>
              <span class="count">{{ form.greeting.length }}/160</span>
            </section>

            <section class="card">
              <label class="toggle">
                <input type="checkbox" [(ngModel)]="form.getStarted" [disabled]="form.menu.length > 0" />
                <span>
                  <strong>Botón «Empezar»</strong>
                  <small>Inicia la conversación con un toque. Es obligatorio si usas el menú.</small>
                </span>
              </label>
            </section>

            <section class="card">
              <h2>Menú</h2>
              <p class="muted">Hasta 3 opciones fijas en el chat: abren un enlace o le envían un mensaje al agente.</p>
              @for (item of form.menu; track $index; let i = $index) {
                <div class="menu-row">
                  <select class="select" [(ngModel)]="item.type" [attr.aria-label]="'Tipo de la opción ' + (i + 1)">
                    <option value="message">Mensaje</option>
                    <option value="url">Enlace</option>
                  </select>
                  <input class="input" maxlength="30" [(ngModel)]="item.title" [attr.aria-label]="'Título de la opción ' + (i + 1)" placeholder="Título (ej: Ver precios)" />
                  <input class="input" [(ngModel)]="item.value" [attr.aria-label]="(item.type === 'url' ? 'Enlace' : 'Mensaje') + ' de la opción ' + (i + 1)"
                    [placeholder]="item.type === 'url' ? 'https://…' : 'Lo que recibe el agente'" />
                  <button class="btn btn-ghost btn-icon btn-sm" (click)="removeItem(i)" [attr.aria-label]="'Quitar opción ' + (i + 1)">
                    <lucide-icon [img]="Trash2" [size]="14"></lucide-icon>
                  </button>
                </div>
              }
              @if (form.menu.length < 3) {
                <button class="btn btn-sm btn-secondary" (click)="addItem()"><lucide-icon [img]="Plus" [size]="14"></lucide-icon> Añadir opción</button>
              }
            </section>
          </div>

          <aside class="preview" aria-label="Vista previa">
            <span class="preview-label">Vista previa</span>
            <div class="phone">
              @if (form.greeting.trim()) { <p class="greeting">{{ form.greeting }}</p> }
              @if (form.getStarted || form.menu.length) { <span class="start">Empezar</span> }
              @if (form.menu.length) {
                <div class="menu">
                  @for (item of form.menu; track $index) {
                    <span class="menu-item">
                      <lucide-icon [img]="item.type === 'url' ? Link : MessageSquare" [size]="13"></lucide-icon>
                      {{ item.title || 'Sin título' }}
                    </span>
                  }
                </div>
              }
              @if (!form.greeting.trim() && !form.getStarted && !form.menu.length) {
                <p class="muted small">Sin saludo ni menú: el chat se ve como siempre.</p>
              }
            </div>
          </aside>
        </div>
      }
    </app-form-page>
  `,
  styles: [`
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 24px; align-items: start; }
    .form { display: flex; flex-direction: column; gap: 20px; }
    .card { background: var(--color-white); border: 1px solid var(--color-border); border-radius: var(--radius-lg); padding: 24px; display: flex; flex-direction: column; gap: 10px; }
    h2 { font-family: var(--font-heading); font-size: 16px; margin: 0; }
    .muted { color: var(--color-text-muted); font-size: 13px; margin: 0; line-height: 1.45; }
    .small { font-size: 12px; }
    .count { align-self: flex-end; font-size: 11px; color: var(--color-text-muted); }
    .toggle { display: flex; gap: 12px; align-items: flex-start; cursor: pointer; }
    .toggle span { display: flex; flex-direction: column; gap: 2px; }
    .toggle small { color: var(--color-text-muted); font-size: 12px; }
    .menu-row { display: grid; grid-template-columns: 120px minmax(0, 1fr) minmax(0, 1.4fr) auto; gap: 8px; align-items: center; }
    .preview { position: sticky; top: 0; display: flex; flex-direction: column; gap: 8px; }
    .preview-label { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .4px; color: var(--color-text-muted); }
    .phone { background: var(--color-white); border: 1px solid var(--color-border); border-radius: var(--radius-lg); padding: 20px; box-shadow: var(--shadow-lg); display: flex; flex-direction: column; gap: 12px; min-height: 220px; }
    .greeting { margin: 0; padding: 10px 14px; border-radius: 16px; background: var(--color-bg-light); font-size: 13px; line-height: 1.4; }
    .start { align-self: center; padding: 8px 20px; border-radius: 9999px; background: var(--color-messenger); color: var(--color-white); font-weight: 700; font-size: 13px; }
    .menu { display: flex; flex-direction: column; border-top: 1px solid var(--color-border); margin-top: auto; }
    .menu-item { display: flex; align-items: center; gap: 8px; padding: 10px 4px; border-bottom: 1px solid var(--color-border); font-size: 13px; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .spin { animation: spin 1s linear infinite; display: inline-block; }
    @media (max-width: 900px) {
      .layout { grid-template-columns: 1fr; }
      .preview { position: static; }
      .menu-row { grid-template-columns: 1fr auto; }
      .menu-row .select, .menu-row .input { grid-column: 1; }
      .menu-row button { grid-column: 2; grid-row: 1; }
    }
  `],
})
export class MsProfileFormComponent implements OnInit {
  private api = inject(AccountsApiService);
  private toast = inject(ToastService);

  accountId = input.required<string>();
  pageName = input<string | undefined>();
  closed = output<void>();

  readonly Plus = Plus;
  readonly Trash2 = Trash2;
  readonly Send = Send;
  readonly Loader2 = Loader2;
  readonly Link = Link;
  readonly MessageSquare = MessageSquare;

  form: MsProfile = { greeting: '', getStarted: false, menu: [] };
  private snapshot = snapshotOf(this.form);
  loading = signal(true);
  saving = signal(false);

  ngOnInit() {
    this.api.getMsProfile(this.accountId()).subscribe({
      next: (p) => {
        this.form = { greeting: p.greeting ?? '', getStarted: !!p.getStarted, menu: (p.menu ?? []).map((m) => ({ ...m })) };
        this.snapshot = snapshotOf(this.form);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  dirty() { return snapshotOf(this.form) !== this.snapshot; }

  addItem() {
    const item: MsMenuItem = { title: '', type: 'message', value: '' };
    this.form.menu = [...this.form.menu, item];
    this.form.getStarted = true;
  }

  removeItem(i: number) { this.form.menu = this.form.menu.filter((_, j) => j !== i); }

  save() {
    const incomplete = this.form.menu.find((m) => !m.title.trim() || !m.value.trim());
    if (incomplete) { this.toast.error('Completa el título y el destino de cada opción del menú'); return; }
    const badUrl = this.form.menu.find((m) => m.type === 'url' && !/^https:\/\/\S+$/i.test(m.value.trim()));
    if (badUrl) { this.toast.error(`El enlace de «${badUrl.title}» debe empezar con https://`); return; }
    this.saving.set(true);
    this.api.setMsProfile(this.accountId(), this.form).subscribe({
      next: (p) => {
        this.form = { ...p, menu: p.menu.map((m) => ({ ...m })) };
        this.snapshot = snapshotOf(this.form);
        this.saving.set(false);
        this.toast.success('Saludo y menú publicados en Messenger');
        this.closed.emit();
      },
      error: (err: { error?: { message?: string | string[] } }) => {
        const m = err.error?.message;
        this.toast.error((Array.isArray(m) ? m[0] : m) || 'No se pudo publicar en Messenger');
        this.saving.set(false);
      },
    });
  }
}
