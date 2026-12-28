import { AfterContentInit, Component, ElementRef, effect, inject, input } from '@angular/core';
import { LucideAngularModule, type LucideIconData } from 'lucide-angular';

/** Cabecera de página: título, una línea de ayuda y las acciones en `[actions]`. */
@Component({
  selector: 'app-page-header',
  standalone: true,
  template: `
    <div class="titles">
      <h1>{{ title() }}</h1>
      @if (subtitle()) { <p>{{ subtitle() }}</p> }
    </div>
    <div class="actions"><ng-content select="[actions]" /></div>
  `,
  styles: [`
    :host { display: flex; align-items: center; justify-content: space-between; gap: 12px 16px; flex-wrap: wrap; margin-bottom: 20px; }
    .titles { min-width: 0; }
    h1 { margin: 0; font-size: 24px; font-weight: 700; }
    p { margin: 4px 0 0; font-size: 14px; color: var(--color-text-muted); }
    .actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .actions:empty { display: none; }
    @media (max-width: 768px) { :host { margin-bottom: 14px; } p { display: none; } }
  `],
})
export class PageHeaderComponent {
  title = input.required<string>();
  subtitle = input('');
}

/** Estado vacío: qué falta y qué hacer, con la acción como contenido. */
@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [LucideAngularModule],
  template: `
    @if (icon(); as i) { <lucide-icon [img]="i" [size]="36" [strokeWidth]="1.6" aria-hidden="true"></lucide-icon> }
    <h2>{{ title() }}</h2>
    @if (text()) { <p>{{ text() }}</p> }
    <div class="action"><ng-content /></div>
  `,
  styles: [`
    :host { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 40px 24px; text-align: center;
      background: var(--color-white); border: 1px solid var(--color-border); border-radius: var(--radius-lg); }
    lucide-icon { display: flex; color: var(--color-text-muted); }
    h2 { margin: 4px 0 0; font-size: 17px; }
    p { margin: 0; max-width: 46ch; font-size: 14px; line-height: 1.5; color: var(--color-text-muted); }
    .action { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; margin-top: 8px; }
    .action:empty { display: none; }
  `],
})
export class EmptyStateComponent {
  title = input.required<string>();
  text = input('');
  icon = input<LucideIconData>();
}

let seq = 0;

/**
 * Campo de formulario: une la etiqueta, la ayuda y el error al `input`, `select`
 * o `textarea` que lleva dentro, para que un lector de pantalla los lea juntos.
 */
@Component({
  selector: 'app-field',
  standalone: true,
  template: `
    <label [attr.for]="id">{{ label() }}@if (required()) { <span aria-hidden="true"> *</span> }</label>
    <ng-content />
    @if (error()) { <p class="err" [id]="id + '-error'">{{ error() }}</p> }
    @else if (hint()) { <p class="hint" [id]="id + '-hint'">{{ hint() }}</p> }
  `,
  styles: [`
    :host { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
    label { font-size: 13px; font-weight: 600; color: var(--color-text-main); }
    p { margin: 0; font-size: 12.5px; line-height: 1.4; }
    .hint { color: var(--color-text-muted); }
    .err { color: var(--color-error-text); }
  `],
})
export class FieldComponent implements AfterContentInit {
  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  label = input.required<string>();
  hint = input('');
  error = input('');
  required = input(false);
  /** Id del campo; si el campo ya trae uno, se respeta. */
  id = `field-${++seq}`;

  constructor() {
    effect(() => {
      const control = this.control();
      if (!control) return;
      const set = (name: string, value: string | null) => (value ? control.setAttribute(name, value) : control.removeAttribute(name));
      set('aria-describedby', this.error() ? `${this.id}-error` : this.hint() ? `${this.id}-hint` : null);
      set('aria-invalid', this.error() ? 'true' : null);
      set('aria-required', this.required() ? 'true' : null);
    });
  }

  ngAfterContentInit() {
    const control = this.control();
    if (!control) return;
    if (control.id) this.id = control.id;
    else control.id = this.id;
  }

  private control() {
    return this.host.querySelector<HTMLElement>('input, select, textarea');
  }
}
