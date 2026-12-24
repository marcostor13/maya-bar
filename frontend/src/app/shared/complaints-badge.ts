import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Aviso del Libro de Reclamaciones para portales web (HU136): el nombre y el
 * libro abierto del Anexo III del D.S. 011-2011-PCM, con enlace al libro.
 */
@Component({
  selector: 'app-complaints-badge',
  standalone: true,
  imports: [RouterLink],
  template: `
    <a class="cb" routerLink="/libro-de-reclamaciones" data-test="libro">
      <strong>Libro de Reclamaciones</strong>
      <svg viewBox="0 0 120 58" aria-hidden="true" focusable="false">
        <path class="cover" d="M8 46 22 14h76l14 32-46 6a10 10 0 0 1-12 0Z" />
        <path class="page" d="M60 48C48 38 30 37 14 42L26 10c13-4 26-2 34 7Z" />
        <path class="page" d="M60 48c12-10 30-11 46-6L94 10c-13-4-26-2-34 7Z" />
        <path class="line" d="M60 17v31M30 19c9-2 17-1 24 4M26 28c10-2 20-1 28 4M90 19c-9-2-17-1-24 4M94 28c-10-2-20-1-28 4" />
      </svg>
    </a>
  `,
  styles: [
    `
      .cb { display: inline-grid; justify-items: center; gap: 8px; padding: 14px 20px 10px; box-sizing: border-box; background: var(--color-white);
        border: 1px solid var(--color-border); border-radius: var(--radius-sm); text-decoration: none; transition: box-shadow var(--transition-fast); }
      .cb:hover { box-shadow: var(--shadow-md); }
      .cb:focus-visible { outline: 2px solid var(--color-brand); outline-offset: 3px; }
      strong { font-family: var(--font-heading); font-size: 16px; line-height: 1.15; max-width: 9em; text-align: center; color: var(--color-text-main); }
      svg { width: 92px; height: auto; }
      .cover { fill: var(--color-text-muted); }
      .page { fill: var(--color-bg-light); stroke: var(--color-text-muted); stroke-width: 1.5; stroke-linejoin: round; }
      .line { fill: none; stroke: var(--color-text-muted); stroke-width: 1.5; stroke-linecap: round; opacity: 0.6; }
    `,
  ],
})
export class ComplaintsBadgeComponent {}
