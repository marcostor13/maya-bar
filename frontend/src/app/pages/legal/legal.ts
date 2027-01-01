import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink, RouterLinkActive } from '@angular/router';
import { LEGAL_CONTACT, LEGAL_DOCS, PlatformDocKey } from './legal.data';
import { SeoService } from '../../shared/seo';
import { environment } from '../../../environments/environment';
import { SiteHeaderComponent } from '../../shared/site-header';
import { LEGAL_LINKS, SiteFooterComponent } from '../../shared/site-footer';

/**
 * Páginas legales públicas (privacidad, términos, devoluciones y eliminación de datos).
 * Meta las exige en la configuración de la app y en la revisión: deben ser
 * URLs públicas del dominio del producto, por eso se prerenderizan.
 */
const LEGAL_PATHS: Record<PlatformDocKey, string> = {
  privacy: '/privacidad',
  terms: '/terminos',
  returns: '/cambios-y-devoluciones',
  deletion: '/eliminacion-datos',
};

@Component({
  selector: 'app-legal',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, SiteHeaderComponent, SiteFooterComponent],
  template: `
    <app-site-header />

    <nav class="lg-wrap lg-nav" aria-label="Documentos legales">
      @for (l of links; track l.path) {
        <a [routerLink]="l.path" routerLinkActive="on" ariaCurrentWhenActive="page">{{ l.label }}</a>
      }
    </nav>

    <main class="lg-wrap lg-main">
      <h1>{{ doc().title }}</h1>
      <p class="lg-updated">Última actualización: {{ doc().updated }}</p>
      <p class="lg-intro">{{ doc().intro }}</p>

      @for (s of doc().sections; track s.title) {
        <section class="card lg-section">
          <h2>{{ s.title }}</h2>
          @for (p of s.paragraphs ?? []; track $index) {
            <p>{{ p }}</p>
          }
          @if (s.items?.length) {
            <ul>
              @for (i of s.items; track $index) {
                <li>{{ i }}</li>
              }
            </ul>
          }
        </section>
      }

      <section class="card lg-section">
        <h2>Contacto</h2>
        <p>
          {{ contact.company }}@if (contact.ruc) { · RUC {{ contact.ruc }} } · {{ contact.address }}<br />
          Correo: <a [href]="'mailto:' + contact.email">{{ contact.email }}</a>
        </p>
      </section>
    </main>

    <app-site-footer />
  `,
  styles: [
    `
      :host { display: block; min-height: 100vh; min-height: 100dvh; background: linear-gradient(var(--color-maya) 260px, var(--color-white) 260px); }
      .lg-wrap { width: 100%; max-width: 820px; margin: 0 auto; padding: 0 24px; box-sizing: border-box; }
      .lg-main { padding-top: 28px; padding-bottom: 64px; }
      h1 { font-family: var(--font-heading); font-size: clamp(34px, 5.4vw, 60px); font-weight: 800; letter-spacing: -0.03em; line-height: 1; color: var(--color-ink); margin: 0 0 16px; text-wrap: balance; }
      .lg-updated { color: var(--color-ink); font-size: 13px; margin: 0 0 24px; }
      .lg-intro { color: var(--color-text-main); line-height: 1.7; margin: 0 0 24px; }
      .lg-section { padding: 24px; margin-bottom: 16px; }
      .lg-section:hover { transform: none; box-shadow: var(--shadow-sm); }
      h2 { font-family: var(--font-heading); font-size: 18px; color: var(--color-text-main); margin: 0 0 12px; }
      p, li { color: var(--color-text-main); line-height: 1.7; font-size: 15px; }
      p { margin: 0 0 10px; }
      ul { margin: 0; padding-left: 20px; }
      li { margin-bottom: 6px; }
      a { color: var(--color-brand); }
      .lg-nav { display: flex; flex-wrap: wrap; gap: 8px; padding-top: 24px; font-size: 14px; }
      .lg-nav a { padding: 8px 16px; border: 1px solid var(--color-border); border-radius: var(--radius-pill); background: var(--color-white); color: var(--color-text-main); text-decoration: none; }
      .lg-nav a:hover { border-color: var(--color-brand); }
      .lg-nav a.on { background: var(--color-brand-light); border-color: transparent; color: var(--color-brand); font-weight: 600; }
    `,
  ],
})
export class LegalComponent {
  private route = inject(ActivatedRoute);
  private seo = inject(SeoService);

  readonly links = LEGAL_LINKS;
  readonly contact = LEGAL_CONTACT;
  readonly doc = computed(() => LEGAL_DOCS[this.route.snapshot.data['doc'] as PlatformDocKey]);

  constructor() {
    const d = this.doc();
    const path = LEGAL_PATHS[this.route.snapshot.data['doc'] as PlatformDocKey];
    const site = environment.siteUrl.replace(/\/$/, '');
    const title = `${d.title} — Maya CRM`;
    const description = d.intro.slice(0, 155);
    // Canónica y Open Graph propias (antes heredaban las de la landing).
    this.seo.apply({ title, description, path, siteUrl: environment.siteUrl });
    // Datos estructurados: el monitor SEO marcaba estas páginas "Sin JSON-LD".
    this.seo.setJsonLd('webpage', {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: title,
      description,
      url: `${site}${path}`,
      inLanguage: 'es',
      publisher: { '@type': 'Organization', name: 'Maya CRM', url: site },
    });
    this.seo.setJsonLd('breadcrumb', {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${site}/` },
        { '@type': 'ListItem', position: 2, name: d.title, item: `${site}${path}` },
      ],
    });
  }
}
