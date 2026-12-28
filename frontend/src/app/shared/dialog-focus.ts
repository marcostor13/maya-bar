import { DestroyRef, Directive, ElementRef, HostListener, afterNextRender, booleanAttribute, inject, input, output } from '@angular/core';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

/**
 * Foco de un diálogo. Se pone en el elemento con `role="dialog"`:
 *
 * - al abrir, enfoca el elemento con `autofocus` o el primero enfocable;
 * - Tab da la vuelta dentro del diálogo;
 * - Escape emite `dialogEscape`. Solo lo recibe el diálogo que tiene el foco,
 *   así que uno abierto encima no cierra también el de abajo;
 * - al cerrar, el foco vuelve a lo que lo abrió.
 *
 * Con `[appDialogFocus]="false"` (panel no modal) solo atiende a Escape.
 */
@Directive({ selector: '[appDialogFocus]', standalone: true })
export class DialogFocusDirective {
  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  modal = input(true, { alias: 'appDialogFocus', transform: booleanAttribute });
  dialogEscape = output<void>();

  constructor() {
    const active = this.host.ownerDocument.activeElement as HTMLElement | null;
    // Abierto desde un menú que se cierra a la vez: se vuelve al botón del menú.
    const trigger = active?.closest('[role="menu"]')?.parentElement?.querySelector<HTMLElement>('[aria-haspopup="menu"]');
    const opener = trigger ?? active;
    afterNextRender(() => {
      if (!this.modal()) return;
      // Un clic en una zona vacía deja el foco en el diálogo y Escape sigue funcionando.
      this.host.tabIndex = -1;
      if (this.host.contains(this.host.ownerDocument.activeElement)) return;
      const target = this.host.querySelector<HTMLElement>('[autofocus]') ?? this.focusables()[0];
      (target ?? this.host).focus();
    });
    inject(DestroyRef).onDestroy(() => {
      if (this.modal() && opener?.isConnected) opener.focus();
    });
  }

  @HostListener('keydown', ['$event'])
  onKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      // `preventDefault` avisa a los atajos de la página de que ya se atendió.
      e.preventDefault();
      e.stopPropagation();
      this.dialogEscape.emit();
      return;
    }
    if (e.key !== 'Tab' || !this.modal()) return;
    const list = this.focusables();
    if (!list.length) { e.preventDefault(); return; }
    const active = this.host.ownerDocument.activeElement;
    const edge = e.shiftKey ? list[0] : list[list.length - 1];
    if (active === edge || !this.host.contains(active) || active === this.host) {
      e.preventDefault();
      (e.shiftKey ? list[list.length - 1] : list[0]).focus();
    }
  }

  private focusables(): HTMLElement[] {
    return [...this.host.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(el => !el.closest('[hidden], [inert]'));
  }
}
