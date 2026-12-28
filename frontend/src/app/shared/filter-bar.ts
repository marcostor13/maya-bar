import { Component, input, model, output, signal } from '@angular/core';
import { LucideAngularModule, Search, SlidersHorizontal, X } from 'lucide-angular';
import { DialogFocusDirective } from './dialog-focus';

/** Un filtro aplicado, para verlo y quitarlo sin abrir el panel. */
export interface FilterChip {
  key: string;
  label: string;
}

/**
 * Búsqueda + botón «Filtros» + píldoras de lo aplicado. Los controles van en
 * `[filters]` y se aplican al momento; `[tools]` admite botones propios de la página.
 */
@Component({
  selector: 'app-filter-bar',
  standalone: true,
  imports: [LucideAngularModule, DialogFocusDirective],
  template: `
    <div class="row">
      <div class="search">
        <lucide-icon [img]="Search" [size]="16" aria-hidden="true"></lucide-icon>
        <input class="input" type="search" [attr.aria-label]="placeholder()" [placeholder]="placeholder()"
          [value]="query()" (input)="query.set($any($event.target).value)" />
        @if (query()) {
          <button type="button" class="clear" (click)="query.set('')" aria-label="Limpiar búsqueda">
            <lucide-icon [img]="X" [size]="15"></lucide-icon>
          </button>
        }
      </div>
      @if (hasFilters()) {
        <button type="button" class="more" [class.on]="chips().length" (click)="open.set(true)" aria-haspopup="dialog"
          [attr.aria-label]="chips().length ? 'Filtros, ' + chips().length + ' aplicados' : 'Filtros'">
          <lucide-icon [img]="SlidersHorizontal" [size]="16"></lucide-icon>
          <span>Filtros</span>
          @if (chips().length) { <span class="n">{{ chips().length }}</span> }
        </button>
      }
      <ng-content select="[tools]" />
    </div>

    @if (chips().length) {
      <div class="chips" role="group" aria-label="Filtros aplicados">
        @for (c of chips(); track c.key) {
          <button type="button" class="chip" (click)="removed.emit(c.key)" [attr.aria-label]="'Quitar filtro ' + c.label">
            <span>{{ c.label }}</span><lucide-icon [img]="X" [size]="13" [strokeWidth]="2.6"></lucide-icon>
          </button>
        }
        <button type="button" class="reset" (click)="cleared.emit()">Limpiar todo</button>
      </div>
    }
    <span class="sr-only" role="status">{{ total() === null ? '' : total() + ' resultados' }}</span>

    @if (open()) {
      <div class="overlay" (click)="open.set(false)">
        <div class="panel" role="dialog" aria-modal="true" aria-label="Filtros" appDialogFocus (dialogEscape)="open.set(false)"
          (click)="$event.stopPropagation()">
          <div class="head">
            <h2>Filtros</h2>
            <button type="button" class="btn btn-ghost btn-icon" (click)="open.set(false)" aria-label="Cerrar">
              <lucide-icon [img]="X" [size]="18"></lucide-icon>
            </button>
          </div>
          <div class="body"><ng-content select="[filters]" /></div>
          <div class="foot">
            <button type="button" class="btn btn-secondary" [disabled]="!chips().length" (click)="cleared.emit()">Limpiar</button>
            <button type="button" class="btn btn-primary" (click)="open.set(false)">
              {{ total() === null ? 'Listo' : 'Ver ' + total() }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    :host { display: flex; flex-direction: column; gap: 10px; margin-bottom: 16px; min-width: 0; }
    .row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .search { position: relative; flex: 1 1 200px; min-width: 0; }
    .search > lucide-icon { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); display: flex; color: var(--color-text-muted); pointer-events: none; }
    .search .input { height: 44px; padding: 0 44px; background: var(--color-white); }
    .search .input::-webkit-search-cancel-button { display: none; }
    .clear { position: absolute; right: 6px; top: 6px; width: 32px; height: 32px; border: 0; border-radius: 50%; background: none;
      display: flex; align-items: center; justify-content: center; color: var(--color-text-muted); cursor: pointer; }
    .more { display: inline-flex; align-items: center; gap: 8px; height: 44px; padding: 0 18px; border-radius: var(--radius-pill); cursor: pointer;
      border: 1px solid var(--color-border); background: var(--color-white); font: inherit; font-size: 14px; font-weight: 600; color: var(--color-text-main); }
    .more:hover, .more.on { border-color: var(--color-brand); color: var(--color-brand-text); }
    .n { min-width: 20px; padding: 0 6px; border-radius: var(--radius-pill); background: var(--color-brand); color: var(--color-white); font-size: 12px; line-height: 20px; text-align: center; }
    .chips { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    .chip { display: inline-flex; align-items: center; gap: 6px; min-height: 30px; max-width: 100%; padding: 4px 12px; border: 0; border-radius: var(--radius-pill);
      background: var(--color-brand-light); color: var(--color-brand-text); font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; }
    .chip span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .reset { min-height: 30px; padding: 4px 8px; border: 0; background: none; font: inherit; font-size: 12.5px; font-weight: 600; color: var(--color-text-subtle); cursor: pointer; text-decoration: underline; }

    .overlay { position: fixed; inset: 0; z-index: 100; background: rgba(15, 23, 42, 0.45); backdrop-filter: blur(3px); display: flex; align-items: center; justify-content: center; }
    .panel { width: calc(100% - 48px); max-width: 520px; max-height: calc(100dvh - 48px); box-sizing: border-box; display: flex; flex-direction: column; gap: 16px;
      padding: 24px 28px; background: var(--color-white); border-radius: var(--radius-lg); box-shadow: var(--shadow-lg); animation: fadeInUp var(--transition-spring); outline: none; }
    .head { display: flex; align-items: center; justify-content: space-between; }
    .head h2 { margin: 0; font-size: 19px; }
    .body { display: flex; flex-direction: column; gap: 16px; overflow-y: auto; min-height: 0; margin: 0 -6px; padding: 4px 6px; }
    .foot { display: flex; justify-content: flex-end; gap: 10px; }
    @media (max-width: 768px) {
      .more { padding: 0 14px; }
      .overlay { align-items: flex-end; }
      .panel { width: 100%; max-width: none; max-height: 88dvh; border-radius: var(--radius-lg) var(--radius-lg) 0 0; padding: 20px 20px calc(20px + var(--safe-bottom)); }
      .foot .btn { flex: 1; min-height: 46px; }
    }
  `],
})
export class FilterBarComponent {
  query = model('');
  placeholder = input('Buscar');
  chips = input<FilterChip[]>([]);
  hasFilters = input(true);
  /** Resultados con lo aplicado; `null` si no se sabe. */
  total = input<number | null>(null);
  removed = output<string>();
  cleared = output<void>();

  open = signal(false);

  readonly Search = Search;
  readonly SlidersHorizontal = SlidersHorizontal;
  readonly X = X;
}
