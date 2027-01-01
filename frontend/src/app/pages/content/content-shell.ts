import { Component } from '@angular/core';
import { SiteFooterComponent } from '../../shared/site-footer';
import { SiteHeaderComponent } from '../../shared/site-header';

/** Marco de las páginas de contenido y de `/recursos` (HU79), con la cabecera y el pie del sitio. */
@Component({
  selector: 'app-content-shell',
  standalone: true,
  imports: [SiteHeaderComponent, SiteFooterComponent],
  template: `
    <app-site-header />
    <main class="cs-main"><ng-content /></main>
    <app-site-footer />
  `,
  styles: [
    `
      :host { display: block; min-height: 100vh; min-height: 100dvh; background: linear-gradient(var(--color-maya) 420px, var(--color-white) 420px); }
      .cs-main { width: 100%; max-width: 920px; margin: 0 auto; padding: 32px 24px 56px; box-sizing: border-box; }
      @media (max-width: 640px) { .cs-main { padding-left: 16px; padding-right: 16px; } }
    `,
  ],
})
export class ContentShellComponent {}
