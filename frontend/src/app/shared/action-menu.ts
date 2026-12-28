import { Component, input, signal } from '@angular/core';
import { EllipsisVertical, LucideAngularModule } from 'lucide-angular';
import { DialogFocusDirective } from './dialog-focus';

/**
 * Menú «Más» para las acciones ocasionales. Las opciones son botones o enlaces
 * con `role="menuitem"`; se recorre con las flechas y se cierra al elegir.
 */
@Component({
  selector: 'app-action-menu',
  standalone: true,
  imports: [LucideAngularModule, DialogFocusDirective],
  template: `
    <button type="button" class="btn btn-secondary trigger" [class.icon-only]="!label()" aria-haspopup="menu" [attr.aria-expanded]="open()"
      [attr.aria-label]="label() ? null : name()" [title]="label() ? '' : name()" (click)="open.set(!open())">
      @if (label()) { <span>{{ label() }}</span> }
      <lucide-icon [img]="Dots" [size]="17"></lucide-icon>
    </button>
    @if (open()) {
      <div class="backdrop" (click)="open.set(false)"></div>
      <div class="menu" role="menu" [attr.aria-label]="name()" appDialogFocus (dialogEscape)="open.set(false)"
        (keydown)="onKey($event)" (click)="open.set(false)">
        <ng-content />
      </div>
    }
  `,
  styles: [`
    :host { position: relative; display: inline-flex; }
    .trigger { min-height: 42px; }
    .trigger.icon-only { width: 42px; padding: 0; }
    .backdrop { position: fixed; inset: 0; z-index: 89; }
    .menu { position: absolute; top: calc(100% + 6px); right: 0; z-index: 90; min-width: 220px; padding: 6px; outline: none;
      background: var(--color-white); border: 1px solid var(--color-border); border-radius: var(--radius-md); box-shadow: var(--shadow-lg); }
    :host ::ng-deep [role='menuitem'] { display: flex; align-items: center; gap: 10px; width: 100%; box-sizing: border-box; min-height: 42px; padding: 8px 14px;
      border: 0; border-radius: var(--radius-sm); background: none; font: inherit; font-size: 14px; font-weight: 500; text-align: left; text-decoration: none;
      color: var(--color-text-main); cursor: pointer; }
    :host ::ng-deep [role='menuitem']:hover:not(:disabled) { background: var(--color-bg-app); }
    :host ::ng-deep [role='menuitem']:disabled { opacity: 0.55; cursor: not-allowed; }
    :host ::ng-deep [role='menuitem'].danger { color: var(--color-error-text); }
  `],
})
export class ActionMenuComponent {
  /** Texto visible; sin él, solo el icono. */
  label = input('');
  /** Nombre del menú para lectores de pantalla. */
  name = input('Más acciones');
  open = signal(false);
  readonly Dots = EllipsisVertical;

  onKey(e: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1, Home: 0, End: 0 }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    const items = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])')];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : (at + step + items.length) % items.length;
    items[next]?.focus();
  }
}
