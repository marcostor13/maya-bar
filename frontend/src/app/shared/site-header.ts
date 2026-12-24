import { Component, afterNextRender, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { LucideAngularModule, Menu, X } from 'lucide-angular';
import { environment } from '../../environments/environment';
import { waDemoUrl } from '../pages/content/wa-link';

/** Cabecera de todas las páginas públicas (HU136). */
@Component({
  selector: 'app-site-header',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, LucideAngularModule],
  template: `
    <header class="sh">
      <div class="sh-wrap">
        <a class="sh-brand" routerLink="/" aria-label="Maya CRM, inicio">
          <img src="/logo.png?v=2" alt="Maya CRM" width="147" height="40" />
        </a>
        <nav class="sh-nav" aria-label="Principal">
          @for (l of links; track l.label) {
            @if (l.route) {
              <a [routerLink]="l.route" routerLinkActive="on" ariaCurrentWhenActive="page">{{ l.label }}</a>
            } @else {
              <a [href]="l.href">{{ l.label }}</a>
            }
          }
        </nav>
        <div class="sh-actions">
          <a class="btn btn-ghost btn-sm" routerLink="/login">Ingresar</a>
          <a class="btn btn-secondary btn-sm" routerLink="/demo">Ver demo</a>
          <a class="btn btn-primary btn-sm" [href]="wa" target="_blank" rel="noopener">Pide tu demo</a>
        </div>
        <button type="button" class="sh-burger" (click)="open.set(!open())" [attr.aria-expanded]="open()"
          aria-controls="sh-menu" [attr.aria-label]="open() ? 'Cerrar menú' : 'Abrir menú'">
          <lucide-icon [img]="open() ? X : Menu" [size]="22" />
        </button>
      </div>
      @if (open()) {
        <div class="sh-mobile" id="sh-menu">
          @for (l of links; track l.label) {
            @if (l.route) {
              <a [routerLink]="l.route" (click)="open.set(false)">{{ l.label }}</a>
            } @else {
              <a [href]="l.href" (click)="open.set(false)">{{ l.label }}</a>
            }
          }
          <div class="sh-mobile-actions">
            <a class="btn btn-secondary" routerLink="/login">Ingresar</a>
            <a class="btn btn-secondary" routerLink="/demo">Ver demo</a>
            <a class="btn btn-primary" [href]="wa" target="_blank" rel="noopener">Pide tu demo</a>
          </div>
        </div>
      }
    </header>
  `,
  styles: [
    `
      :host { display: block; position: sticky; top: 0; z-index: 50; }
      .sh { background: rgba(255, 255, 255, 0.92); backdrop-filter: blur(12px); border-bottom: 1px solid var(--color-border); }
      .sh-wrap { width: 100%; max-width: 1160px; margin: 0 auto; padding: 0 24px; box-sizing: border-box; height: 72px; display: flex; align-items: center; gap: 24px; }
      .sh-brand { display: inline-flex; }
      .sh-brand img { height: 40px; width: auto; max-width: 168px; object-fit: contain; }
      .sh-nav { display: flex; gap: 28px; margin-left: auto; }
      .sh-nav a { color: var(--color-text-muted); text-decoration: none; font-size: 14px; font-weight: 500; transition: color var(--transition-fast); }
      .sh-nav a:hover, .sh-nav a.on { color: var(--color-brand); }
      .sh-actions { display: flex; gap: 8px; }
      .sh-burger { display: none; margin-left: auto; padding: 10px; background: none; border: 0; color: var(--color-text-main); cursor: pointer; }
      .sh-mobile { display: grid; padding: 8px 24px 20px; border-top: 1px solid var(--color-border); }
      .sh-mobile > a { color: var(--color-text-main); text-decoration: none; font-size: 15px; padding: 12px 0; }
      .sh-mobile-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 8px; }
      .sh-mobile-actions .btn { flex: 1 1 auto; }
      a:focus-visible, button:focus-visible { outline: 2px solid var(--color-brand); outline-offset: 2px; border-radius: var(--radius-sm); }
      @media (min-width: 961px) { .sh-mobile { display: none; } }
      @media (max-width: 960px) { .sh-nav, .sh-actions { display: none; } .sh-burger { display: inline-flex; } }
      @media (max-width: 640px) { .sh-wrap { height: 64px; padding: 0 16px; } .sh-brand img { height: 34px; } .sh-mobile { padding: 8px 16px 20px; } }
      @media print { :host { display: none; } }
    `,
  ],
})
export class SiteHeaderComponent {
  readonly Menu = Menu;
  readonly X = X;
  readonly open = signal(false);
  readonly wa = waDemoUrl(environment.whatsappNumber);
  /** Las secciones de la portada van con `href`: el router no hace scroll a las anclas. */
  readonly links: { label: string; route?: string; href?: string }[] = [
    { label: 'Plataforma', href: '/#plataforma' },
    { label: 'Cómo funciona', href: '/#como-funciona' },
    { label: 'Precios', route: '/precios' },
    { label: 'Recursos', route: '/recursos' },
  ];

  constructor() {
    const router = inject(Router);
    const nav = router.currentNavigation() ?? router.lastSuccessfulNavigation();
    afterNextRender(() => {
      // Al pasar de una página pública a otra se empieza arriba. Ni en la primera
      // carga ni con «atrás»: ahí manda la posición que recuerda el navegador.
      if (!nav || nav.id === 1 || nav.trigger === 'popstate' || location.hash) return;
      window.scrollTo(0, 0);
    });
  }
}
