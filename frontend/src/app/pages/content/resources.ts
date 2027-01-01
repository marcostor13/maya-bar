import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { SeoService } from '../../shared/seo';
import { environment } from '../../../environments/environment';
import { CONTENT_PAGES } from './content.data';
import { ContentKind, KIND_LABEL } from './content.model';
import { ContentShellComponent } from './content-shell';
import { withPublished } from './guide.resolver';
import type { ContentPage } from './content.model';

/** Índice de páginas de contenido (`/recursos`, HU79). */
@Component({
  selector: 'app-resources',
  standalone: true,
  imports: [RouterLink, ContentShellComponent],
  template: `
    <app-content-shell>
      <h1>Recursos de Maya CRM</h1>
      <p class="lead">Funciones, casos por industria, comparativas y guías para vender mejor por WhatsApp.</p>
      <section class="group">
        <h2>Herramientas gratis</h2>
        <div class="grid">
          <a class="card item" routerLink="/herramientas/calculadora-costo-whatsapp">
            <strong>Calculadora del costo de WhatsApp Business API</strong>
            <span>Cuánto cuesta enviar mensajes por la API de WhatsApp en tu país, con las tarifas de Meta.</span>
          </a>
          <a class="card item" routerLink="/blog">
            <strong>Blog de Maya CRM</strong>
            <span>Guías con datos y fuentes para vender por WhatsApp.</span>
          </a>
        </div>
      </section>
      @for (g of groups; track g.kind) {
        <section class="group">
          <h2>{{ g.label }}</h2>
          <div class="grid">
            @for (p of g.pages; track p.slug) {
              <a class="card item" [routerLink]="'/' + p.slug">
                <strong>{{ p.h1 }}</strong>
                <span>{{ p.description }}</span>
              </a>
            }
          </div>
        </section>
      }
    </app-content-shell>
  `,
  styles: [
    `
      h1 { font-family: var(--font-heading); font-size: clamp(34px, 5.4vw, 60px); font-weight: 800; letter-spacing: -0.03em; line-height: 1; color: var(--color-ink); margin: 0 0 16px; text-wrap: balance; }
      .lead { color: var(--color-ink); font-size: 17px; margin: 0 0 32px; line-height: 1.6; }
      .group { margin-bottom: 32px; }
      h2 { font-family: var(--font-heading); font-size: 28px; font-weight: 800; margin: 0 0 12px; color: var(--color-text-main); }
      .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; }
      .item { padding: 20px 24px; display: grid; gap: 6px; text-decoration: none; transition: box-shadow 0.2s; }
      .item:hover { box-shadow: var(--shadow-lg); }
      .item:focus-visible { outline: 2px solid var(--color-brand); outline-offset: 2px; }
      .item strong { color: var(--color-text-main); font-size: 16px; line-height: 1.35; }
      .item span { color: var(--color-text-muted); font-size: 14px; line-height: 1.5; }
    `,
  ],
})
export class ResourcesComponent {
  private readonly pages = withPublished(
    CONTENT_PAGES,
    inject(ActivatedRoute).snapshot.data['guides'] as ContentPage[] | undefined,
  );
  readonly groups = (Object.keys(KIND_LABEL) as ContentKind[])
    .map((kind) => ({ kind, label: KIND_LABEL[kind], pages: this.pages.filter((p) => p.kind === kind) }))
    .filter((g) => g.pages.length);

  constructor() {
    const seo = inject(SeoService);
    const site = environment.siteUrl.replace(/\/$/, '');
    const title = 'Recursos: funciones, comparativas y guías — Maya CRM';
    const description =
      'Guías, comparativas y casos por industria para vender por WhatsApp con un CRM: costos de mensajes, IA, campañas y formularios.';
    seo.apply({ title, description, path: '/recursos', image: '/og-image.png', siteUrl: environment.siteUrl });
    const items = [
      { name: 'Calculadora del costo de WhatsApp Business API', url: `${site}/herramientas/calculadora-costo-whatsapp` },
      { name: 'Blog de Maya CRM', url: `${site}/blog` },
      ...this.groups.flatMap((g) => g.pages.map((p) => ({ name: p.h1, url: `${site}/${p.slug}` }))),
    ];
    seo.setJsonLd('collection', {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: title,
      description,
      url: `${site}/recursos`,
      inLanguage: 'es',
      publisher: { '@type': 'Organization', name: 'Maya CRM', url: site },
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: items.length,
        itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, url: it.url })),
      },
    });
    seo.setJsonLd('breadcrumb', {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${site}/` },
        { '@type': 'ListItem', position: 2, name: 'Recursos', item: `${site}/recursos` },
      ],
    });
  }
}
