import { HttpClient } from '@angular/common/http';
import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { LucideAngularModule, Search, UserRound, type LucideIconData } from 'lucide-angular';
import { catchError, debounceTime, map, of, switchMap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DialogFocusDirective } from '../../shared/dialog-focus';
import { AuthService } from '../../auth/auth.service';
import { searchPages, searchSettings, type NavGroup } from './nav-model';

interface Contact { _id: string; name: string; email?: string; phone?: string }

interface Result {
  id: string;
  label: string;
  hint: string;
  icon: LucideIconData;
  route: string;
  view?: string;
}

const MAX_CONTACTS = 6;
const MAX_PAGES = 8;

/** Buscador global (Ctrl + K): páginas del menú y clientes. */
@Component({
  selector: 'app-command-palette',
  standalone: true,
  imports: [LucideAngularModule, DialogFocusDirective],
  template: `
    <div class="overlay" (click)="closed.emit()">
      <div class="palette" role="dialog" aria-modal="true" aria-label="Buscar" appDialogFocus
        (dialogEscape)="closed.emit()" (click)="$event.stopPropagation()">
        <div class="field">
          <lucide-icon [img]="Search" [size]="18" aria-hidden="true"></lucide-icon>
          <input autofocus type="text" role="combobox" aria-expanded="true" aria-controls="palette-list" aria-autocomplete="list"
            [attr.aria-activedescendant]="results().length ? 'palette-' + index() : null"
            [attr.aria-label]="contacts() ? 'Buscar una página o un cliente' : 'Buscar una página'"
            [placeholder]="contacts() ? 'Busca una página o un cliente' : 'Busca una página'"
            autocomplete="off" spellcheck="false"
            [value]="query()" (input)="onQuery($any($event.target).value)" (keydown)="onKey($event)" />
          <button type="button" class="btn btn-ghost btn-sm" (click)="closed.emit()">Cerrar</button>
        </div>

        <ul id="palette-list" class="list" role="listbox" aria-label="Resultados">
          @for (r of results(); track r.id; let i = $index) {
            <li [id]="'palette-' + i" class="row" role="option" [attr.aria-selected]="i === index()"
              [class.on]="i === index()" (mousemove)="index.set(i)" (click)="open(r)">
              <span class="ico"><lucide-icon [img]="r.icon" [size]="17" aria-hidden="true"></lucide-icon></span>
              <span class="name">{{ r.label }}</span>
              <span class="hint">{{ r.hint }}</span>
            </li>
          }
        </ul>
        <p class="status" role="status">{{ status() }}</p>
      </div>
    </div>
  `,
  styles: [`
    .overlay { position: fixed; inset: 0; z-index: 300; background: rgba(15, 23, 42, 0.45); backdrop-filter: blur(3px);
      display: flex; align-items: flex-start; justify-content: center; }
    .palette { width: calc(100% - 32px); max-width: 560px; margin-top: min(12dvh, 96px); max-height: 70dvh; display: flex; flex-direction: column;
      background: var(--color-white); border-radius: var(--radius-lg); box-shadow: var(--shadow-lg); overflow: hidden; outline: none; }
    .field { display: flex; align-items: center; gap: 10px; padding: 10px 12px 10px 20px; border-bottom: 1px solid var(--color-border); color: var(--color-text-muted); }
    .field input { flex: 1; min-width: 0; height: 44px; border: 0; outline: 0; background: transparent; font: inherit; font-size: 16px; color: var(--color-text-main); }
    .list { list-style: none; margin: 0; padding: 8px; overflow-y: auto; }
    .row { display: flex; align-items: center; gap: 12px; min-height: 46px; padding: 6px 12px; border-radius: var(--radius-md); cursor: pointer; }
    .row.on { background: var(--color-bg-app); box-shadow: inset 3px 0 0 var(--color-brand); }
    .ico { display: flex; color: var(--color-text-muted); }
    .name { flex: 1; min-width: 0; font-size: 14px; font-weight: 600; color: var(--color-text-main); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .hint { font-size: 12.5px; color: var(--color-text-muted); max-width: 45%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .status { margin: 0; padding: 0 20px 14px; font-size: 13px; color: var(--color-text-muted); }
    .status:empty { padding: 0; }
  `],
})
export class CommandPaletteComponent {
  private http = inject(HttpClient);
  private router = inject(Router);
  private role = inject(AuthService).currentUser()?.role ?? '';

  groups = input.required<NavGroup[]>();
  /** Con permiso de Clientes también se buscan personas. */
  contacts = input(false);
  closed = output<void>();

  readonly Search = Search;

  query = signal('');
  index = signal(0);
  private people = signal<Contact[]>([]);
  private state = signal<'idle' | 'loading' | 'error'>('idle');

  results = computed<Result[]>(() => {
    const groups = this.groups();
    const groupOf = (key: string) => groups.find(g => g.items.some(i => i.key === key))?.label ?? '';
    const pages = searchPages(groups, this.query()).slice(0, MAX_PAGES).map(i => ({
      id: i.key, label: i.label, hint: groupOf(i.key) === i.label ? 'Página' : groupOf(i.key), icon: i.icon, route: i.route,
    }));
    const people = this.people().map(c => ({
      id: c._id, label: c.name, hint: c.phone || c.email || 'Cliente', icon: UserRound, route: '/customers', view: c._id,
    }));
    const settings = searchSettings(groups, this.role, this.query()).slice(0, MAX_PAGES).map(i => ({
      id: i.key, label: i.label, hint: 'Configuración', icon: i.icon, route: i.route,
    }));
    return [...pages, ...settings, ...people];
  });

  status = computed(() => {
    if (this.state() === 'loading') return 'Buscando clientes…';
    if (this.state() === 'error') return 'No se pudieron buscar clientes. Las páginas sí aparecen.';
    return this.results().length ? '' : 'Sin resultados. Prueba con otra palabra.';
  });

  constructor() {
    toObservable(this.query).pipe(
      map(q => (this.contacts() ? q.trim() : '')),
      debounceTime(250),
      switchMap(q => {
        if (q.length < 2) return of({ list: [] as Contact[], state: 'idle' as const });
        this.state.set('loading');
        return this.http.get<Contact[]>(`${environment.apiUrl}/customers`, { params: { search: q } }).pipe(
          map(list => ({ list: list.slice(0, MAX_CONTACTS), state: 'idle' as const })),
          catchError(() => of({ list: [] as Contact[], state: 'error' as const })),
        );
      }),
      takeUntilDestroyed(),
    ).subscribe(({ list, state }) => { this.people.set(list); this.state.set(state); });

    // La opción marcada con las flechas siempre a la vista.
    effect(() => document.getElementById(`palette-${this.index()}`)?.scrollIntoView?.({ block: 'nearest' }));
  }

  onQuery(value: string) {
    if (value.trim() !== this.query().trim()) this.people.set([]);
    this.query.set(value);
    this.index.set(0);
  }

  onKey(e: KeyboardEvent) {
    const total = this.results().length;
    if (!total) return;
    if (e.key === 'ArrowDown') this.index.update(i => (i + 1) % total);
    else if (e.key === 'ArrowUp') this.index.update(i => (i - 1 + total) % total);
    else if (e.key === 'Enter') this.open(this.results()[this.index()]);
    else return;
    e.preventDefault();
  }

  open(r: Result | undefined) {
    if (!r) return;
    this.closed.emit();
    void this.router.navigate([r.route], r.view ? { queryParams: { view: r.view } } : {});
  }
}
