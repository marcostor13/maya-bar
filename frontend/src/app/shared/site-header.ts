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
          <img src="/logo-light.svg?v=3" alt="Maya CRM" width="126" height="42" />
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
          <a class="sh-login" routerLink="/login">Ingresar</a>
          <a class="btn sh-demo" routerLink="/demo">Ver demo</a>
          <a class="btn btn-accent" [href]="wa" target="_blank" rel="noopener">Pide tu demo</a>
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
            <a class="btn sh-demo" routerLink="/login">Ingresar</a>
            <a class="btn sh-demo" routerLink="/demo">Ver demo</a>
            <a class="btn btn-accent" [href]="wa" target="_blank" rel="noopener">Pide tu demo</a>
          </div>
        </div>
      }
    </header>
  `,
  styles: [
    `
      :host { display: block; position: sticky; top: 0; z-index: 50; }
      .sh { background: var(--color-ink); color: var(--color-white); }
      .sh-wrap { width: 100%; max-width: 1320px; margin: 0 auto; padding: 0 clamp(16px, 4vw, 56px); box-sizing: border-box; height: 72px; display: flex; align-items: center; justify-content: space-between; gap: 20px; }
      .sh-brand { display: inline-flex; }
      .sh-brand img { height: 42px; width: auto; }
      .sh-nav { display: flex; gap: 4px; }
      .sh-nav a, .sh-login { display: inline-flex; align-items: center; min-height: 44px; padding: 0 16px; border-radius: var(--radius-pill); color: var(--color-white); text-decoration: none; font: 600 15.5px var(--font-heading); transition: background-color var(--transition-fast), color var(--transition-fast); }
      .sh-nav a:hover, .sh-login:hover { background: var(--color-maya); color: var(--color-ink); }
      .sh-nav a.on { background: var(--color-white); color: var(--color-ink); }
      .sh-actions { display: flex; align-items: center; gap: 8px; }
      .btn { min-height: 44px; font-size: 15.5px; }
      .sh-demo { background: transparent; color: var(--color-white); box-shadow: inset 0 0 0 2px var(--color-white); }
      .sh-demo:hover { background: var(--color-white); color: var(--color-ink); }
      /* El toque debe caer en el botón: el ícono se vuelve a dibujar al arrancar Angular y el toque se perdería. */
      .sh-burger lucide-icon { pointer-events: none; }
      .sh-burger { display: none; padding: 11px; background: none; border: 0; color: var(--color-white); cursor: pointer; }
      .sh-mobile { display: grid; max-height: calc(100dvh - 64px); overflow-y: auto; padding: 8px 24px 24px; }
      .sh-mobile > a { color: var(--color-white); text-decoration: none; font: 700 26px var(--font-heading); padding: 12px 0; }
      .sh-mobile-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; }
      .sh-mobile-actions .btn { flex: 1 1 auto; }
      a:focus-visible, button:focus-visible { outline-color: var(--color-maiz) !important; }
      @media (min-width: 1081px) { .sh-mobile { display: none; } }
      @media (max-width: 1080px) { .sh-nav, .sh-actions { display: none; } .sh-burger { display: inline-flex; } }
      @media (max-width: 640px) { .sh-wrap { height: 64px; } .sh-brand img { height: 38px; } .sh-mobile { padding: 8px 16px 24px; } }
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
    { label: 'Clínicas', route: '/industrias/clinicas' },
    { label: 'Funciones', href: '/#plataforma' },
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
