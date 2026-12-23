import { Component, computed, input } from '@angular/core';
import { environment } from '../../environments/environment';

export type MadeWithSource = 'cotizacion' | 'evento';

/**
 * Enlace del sello (HU131): solo UTMs fijas. Nunca lleva el token, el nombre
 * ni el slug de la empresa o del cliente final.
 */
export function madeWithUrl(siteUrl: string, source: MadeWithSource): string {
  const base = siteUrl.replace(/\/$/, '');
  return `${base}/?utm_source=sello&utm_medium=referral&utm_campaign=${source}`;
}

/** Sello «Hecho con Maya CRM» al pie de las páginas públicas de los clientes (HU131). */
@Component({
  selector: 'app-made-with',
  standalone: true,
  template: `
    <a class="mw" [class.mw-dark]="dark()" [href]="url()" target="_blank" rel="noopener"
       aria-label="Hecho con Maya CRM: conoce el CRM para WhatsApp con IA (se abre en otra pestaña)">
      Hecho con <strong>Maya CRM</strong>
    </a>
  `,
  styles: [`
    :host { display: flex; justify-content: center; padding: 16px 0 24px; }
    .mw { font-size: 12px; color: var(--color-text-muted); text-decoration: none; padding: 6px 14px;
      border-radius: var(--radius-pill, 9999px); border: 1px solid var(--color-border); background: var(--color-white); }
    .mw strong { color: var(--color-brand); font-weight: 700; }
    .mw:hover, .mw:focus-visible { border-color: var(--color-brand); outline: 2px solid transparent; box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-brand) 25%, transparent); }
    .mw-dark { background: rgba(255, 255, 255, 0.08); border-color: rgba(255, 255, 255, 0.2); color: rgba(255, 255, 255, 0.75); }
    .mw-dark strong { color: var(--color-white); }
  `],
})
export class MadeWithComponent {
  readonly source = input.required<MadeWithSource>();
  readonly dark = input(false);
  readonly url = computed(() => madeWithUrl(environment.siteUrl, this.source()));
}
