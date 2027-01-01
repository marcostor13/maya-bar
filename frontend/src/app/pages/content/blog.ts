import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LucideAngularModule, ArrowRight, Rss } from 'lucide-angular';
import { SeoService } from '../../shared/seo';
import { environment } from '../../../environments/environment';
import { CONTENT_PAGES } from './content.data';
import { blogPosts, publishedOf, type ContentPage } from './content.model';
import { withPublished } from './guide.resolver';
import { ContentShellComponent } from './content-shell';
import { longDate } from './content-page';

/** Blog de Maya CRM (`/blog`, HU91): las guías, de la más nueva a la más antigua. */
@Component({
  selector: 'app-blog',
  standalone: true,
  imports: [RouterLink, LucideAngularModule, ContentShellComponent],
  template: `
    <app-content-shell>
      <header class="head">
        <h1>Blog de Maya CRM</h1>
        <p class="lead">Guías prácticas para vender por WhatsApp: costos, plantillas, campañas, IA y cómo elegir un CRM. Con datos y fuentes.</p>
        <a class="rss" href="/blog/rss.xml"><lucide-icon [img]="Rss" [size]="16" aria-hidden="true" /> Suscríbete por RSS</a>
      </header>

      <div class="posts">
        @for (p of posts; track p.slug) {
          <article class="card post">
            <p class="date"><time [attr.datetime]="published(p)">{{ date(published(p)) }}</time></p>
            <h2><a [routerLink]="'/' + p.slug">{{ p.h1 }}</a></h2>
            <p class="desc">{{ p.description }}</p>
            <a class="more" [routerLink]="'/' + p.slug" [attr.aria-label]="'Leer: ' + p.h1">Leer la guía <lucide-icon [img]="ArrowRight" [size]="16" aria-hidden="true" /></a>
          </article>
        }
      </div>

      <p class="also">¿Buscas funciones, industrias o comparativas? Están en <a routerLink="/recursos">Recursos</a>. ¿Quieres calcular cuánto te costarán los mensajes? Usa la <a routerLink="/herramientas/calculadora-costo-whatsapp">calculadora del costo de WhatsApp</a>.</p>
    </app-content-shell>
  `,
  styles: [
    `
      h1 { font-family: var(--font-heading); font-size: clamp(34px, 5.4vw, 60px); font-weight: 800; letter-spacing: -0.03em; line-height: 1; color: var(--color-ink); margin: 0 0 16px; text-wrap: balance; }
      .lead { color: var(--color-ink); font-size: 17px; margin: 0 0 12px; line-height: 1.6; }
      .rss { display: inline-flex; align-items: center; gap: 6px; font-size: 14px; color: var(--color-ink); text-decoration: underline; }
      .head { margin-bottom: 28px; }
      .posts { display: grid; gap: 16px; }
      .post { padding: 24px; display: grid; gap: 8px; }
      .date { margin: 0; font-size: 13px; color: var(--color-text-muted); }
      h2 { font-family: var(--font-heading); font-size: 21px; line-height: 1.3; margin: 0; }
      h2 a { color: var(--color-text-main); text-decoration: none; }
      h2 a:hover { color: var(--color-brand); }
      .desc { margin: 0; color: var(--color-text-muted); font-size: 15px; line-height: 1.6; }
      .more { display: inline-flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 600; color: var(--color-brand); text-decoration: none; }
      .more:focus-visible, h2 a:focus-visible { outline: 2px solid var(--color-brand); outline-offset: 2px; }
      .also { margin-top: 32px; color: var(--color-text-muted); font-size: 15px; }
      .also a { color: var(--color-brand); }
      @media (max-width: 640px) { .post { padding: 20px; } h2 { font-size: 19px; } }
    `,
  ],
})
export class BlogComponent {
  readonly posts = blogPosts(
    withPublished(CONTENT_PAGES, inject(ActivatedRoute).snapshot.data['guides'] as ContentPage[] | undefined),
  );
  readonly published = publishedOf;
  readonly date = longDate;
  readonly ArrowRight = ArrowRight;
  readonly Rss = Rss;

  constructor() {
    const seo = inject(SeoService);
    const site = environment.siteUrl.replace(/\/$/, '');
    seo.apply({
      title: 'Blog de Maya CRM: guías para vender por WhatsApp',
      description:
        'Guías con datos y fuentes para vender por WhatsApp: costos de mensajes en Perú, plantillas, límites de envío, IA y cómo elegir un CRM.',
      path: '/blog',
      image: '/og-image.png',
      siteUrl: environment.siteUrl,
    });
    seo.setRssFeed(`${site}/blog/rss.xml`, 'Blog de Maya CRM');
    seo.setJsonLd('blog', {
      '@context': 'https://schema.org',
      '@type': 'Blog',
      name: 'Blog de Maya CRM',
      url: `${site}/blog`,
      inLanguage: 'es',
      publisher: { '@type': 'Organization', name: 'Maya CRM', url: site },
      blogPost: this.posts.map((p) => ({
        '@type': 'BlogPosting',
        headline: p.h1,
        url: `${site}/${p.slug}`,
        datePublished: publishedOf(p),
        dateModified: p.updated,
      })),
    });
  }
}
