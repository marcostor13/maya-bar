import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideAngularModule, Facebook, Instagram, Linkedin, Youtube, type LucideIconData } from 'lucide-angular';
import { environment } from '../../environments/environment';
import { MetaTrackingService } from '../core/meta-tracking.service';
import { FUNCTION_LINKS, SOLUTION_LINKS } from '../pages/content/content.links';
import { waDemoUrl } from '../pages/content/wa-link';
import { COMPANY, SOCIAL_LINKS, type SocialId } from './company';
import { ComplaintsBadgeComponent } from './complaints-badge';

/** Documentos legales de la plataforma, en el orden en que se muestran. */
export const LEGAL_LINKS = [
  { path: '/terminos', label: 'Términos y Condiciones' },
  { path: '/cambios-y-devoluciones', label: 'Cambios y devoluciones' },
  { path: '/privacidad', label: 'Política de privacidad' },
  { path: '/eliminacion-datos', label: 'Eliminación de datos' },
  { path: '/libro-de-reclamaciones', label: 'Libro de Reclamaciones' },
] as const;

/** Pie de todas las páginas públicas (HU136): legales, libro, redes y proveedor. */
@Component({
  selector: 'app-site-footer',
  standalone: true,
  imports: [RouterLink, LucideAngularModule, ComplaintsBadgeComponent],
  template: `
    <footer class="sf">
      <div class="sf-wrap sf-top">
        <div class="sf-brand">
          <a routerLink="/" aria-label="Maya CRM, inicio"><img src="/logo-light.png?v=2" alt="Maya CRM" width="132" height="36" /></a>
          <p>Vende más por WhatsApp, Instagram y Messenger.</p>
          <ul class="sf-social" aria-label="Redes sociales">
            @for (s of social; track s.id) {
              <li>
                <a [href]="s.url" target="_blank" rel="noopener me" [attr.aria-label]="s.label + ' de Maya CRM'" [title]="s.label" [attr.data-social]="s.id">
                  @if (icons[s.id]; as icon) {
                    <lucide-icon [img]="icon" [size]="19" aria-hidden="true" />
                  } @else {
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M16.6 5.8A4.8 4.8 0 0 1 15.4 2.6h-3.3v13.2a2.8 2.8 0 1 1-2-2.7V9.7a6.1 6.1 0 1 0 5.3 6.1V9.1a8 8 0 0 0 4.7 1.5V7.3a4.8 4.8 0 0 1-3.5-1.5Z" /></svg>
                  }
                </a>
              </li>
            }
          </ul>
        </div>
        <nav aria-label="Producto">
          <h3>Producto</h3>
          <a routerLink="/precios">Precios</a>
          <a routerLink="/demo">Ver demo</a>
          <a routerLink="/recursos">Recursos</a>
          <a routerLink="/blog">Blog</a>
          <a routerLink="/partners">Partners para agencias</a>
          <a [href]="wa" target="_blank" rel="noopener">Hablar por WhatsApp</a>
        </nav>
        <nav aria-label="Legal">
          <h3>Legal</h3>
          @for (l of legal; track l.path) {
            <a [routerLink]="l.path">{{ l.label }}</a>
          }
          @if (tracking.pixelId || tracking.gaId) {
            <button type="button" class="sf-link" (click)="tracking.reopen()">Preferencias de cookies</button>
          }
        </nav>
        <app-complaints-badge class="sf-book" />
      </div>

      <div class="sf-wrap sf-more">
        <details>
          <summary>Más de Maya CRM</summary>
          <div class="sf-links">
            @for (l of more; track l.slug) {
              <a [routerLink]="'/' + l.slug">{{ l.label }}</a>
            }
            <a routerLink="/herramientas/calculadora-costo-whatsapp">Calculadora de costo de WhatsApp</a>
          </div>
        </details>
      </div>

      <div class="sf-wrap sf-bottom">
        <span data-test="proveedor">{{ company.legalName }}@if (company.ruc) { · RUC {{ company.ruc }} } · {{ company.address }}</span>
        <span><a [href]="'mailto:' + company.email">{{ company.email }}</a> · © {{ year }} Maya CRM</span>
      </div>
    </footer>
  `,
  styles: [
    `
      .sf { background: var(--color-text-main); color: rgba(255, 255, 255, 0.72); font-size: 14px; }
      .sf-wrap { width: 100%; max-width: 1160px; margin: 0 auto; padding: 0 24px; box-sizing: border-box; }
      .sf-top { display: grid; grid-template-columns: 1.6fr 1fr 1.2fr auto; gap: 40px; padding-top: 52px; padding-bottom: 32px; align-items: start; }
      .sf-brand img { height: 36px; width: auto; }
      .sf-brand p { margin: 12px 0 18px; line-height: 1.6; }
      .sf-social { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
      .sf-social a { display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; border-radius: 50%;
        background: rgba(255, 255, 255, 0.1); color: var(--color-white); transition: background var(--transition-fast); }
      .sf-social a:hover { background: var(--color-brand); }
      nav { display: grid; gap: 10px; justify-items: start; }
      h3 { color: var(--color-white); font-size: 14px; margin: 0 0 4px; }
      a, .sf-link { color: rgba(255, 255, 255, 0.72); text-decoration: none; }
      a:hover, .sf-link:hover { color: var(--color-white); }
      .sf-link { background: none; border: 0; padding: 0; font: inherit; cursor: pointer; text-align: left; }
      .sf-more { padding-bottom: 24px; }
      summary { cursor: pointer; width: fit-content; }
      .sf-links { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 10px 24px; padding-top: 16px; }
      .sf-bottom { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px 24px; padding-top: 20px; padding-bottom: 28px; font-size: 13px; line-height: 1.6; }
      .sf-bottom::before { content: ''; flex-basis: 100%; border-top: 1px solid rgba(255, 255, 255, 0.14); margin-bottom: 8px; }
      a:focus-visible, button:focus-visible, summary:focus-visible { outline: 2px solid var(--color-white); outline-offset: 3px; border-radius: 4px; }
      @media (max-width: 960px) { .sf-top { grid-template-columns: 1fr 1fr; } }
      @media (max-width: 520px) { .sf-wrap { padding-left: 16px; padding-right: 16px; } .sf-top { grid-template-columns: 1fr; gap: 28px; padding-top: 40px; } }
      @media print { :host { display: none; } }
    `,
  ],
})
export class SiteFooterComponent {
  readonly tracking = inject(MetaTrackingService);
  readonly company = COMPANY;
  readonly social = SOCIAL_LINKS;
  readonly legal = LEGAL_LINKS;
  readonly more = [...FUNCTION_LINKS, ...SOLUTION_LINKS];
  readonly wa = waDemoUrl(environment.whatsappNumber);
  readonly year = new Date().getFullYear();
  /** TikTok no está en Lucide: va como SVG en la plantilla. */
  readonly icons: Partial<Record<SocialId, LucideIconData>> = {
    linkedin: Linkedin, facebook: Facebook, instagram: Instagram, youtube: Youtube,
  };
}
