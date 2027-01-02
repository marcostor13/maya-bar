import { TestBed } from '@angular/core/testing';
import { provideRouter, ActivatedRoute } from '@angular/router';
import { CONTENT_PAGES, pageBySlug } from './content.data';
import { CONTENT_SLUGS } from './content.slugs';
import { FUNCTION_LINKS, SOLUTION_LINKS } from './content.links';
import { buildLlms, buildLlmsFull, buildRss, buildSitemap } from './seo-files';
import { blogPosts, publishedOf } from './content.model';
import { BlogComponent } from './blog';
import { ResourcesComponent } from './resources';
import { COMPETITORS, COMPETITORS_REVIEWED } from './facts';
import { LATEST_GUIDES } from './content.latest';
import { PLAN_FACTS, fmtUsd } from './facts';
import { ContentPageComponent, longDate } from './content-page';
import CATALOG from '../../shared/catalog.generated.json';

const SITE = 'https://mayacrm.site';

describe('Páginas de contenido (HU79–HU83)', () => {
  it('las rutas coinciden con los datos y no hay slugs repetidos', () => {
    expect(CONTENT_PAGES.map((p) => p.slug).sort()).toEqual([...CONTENT_SLUGS].sort());
    expect(new Set(CONTENT_SLUGS).size).toBe(CONTENT_SLUGS.length);
    for (const l of FUNCTION_LINKS) expect(pageBySlug(l.slug)?.kind).toBe('funcion');
    // Enlaces del pie a industrias, comparativas y guías: todos existen.
    for (const l of SOLUTION_LINKS) expect(pageBySlug(l.slug), l.slug).toBeTruthy();
  });

  it('cada página cumple la estructura SEO/GEO', () => {
    for (const p of CONTENT_PAGES) {
      const where = p.slug;
      expect(p.title.length, where).toBeLessThanOrEqual(70);
      expect(p.description.length, where).toBeGreaterThan(70);
      expect(p.description.length, where).toBeLessThanOrEqual(160);
      expect(p.answer.length, where).toBeGreaterThan(120);
      expect(p.updated, where).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(p.sections.length, where).toBeGreaterThanOrEqual(1);
      expect(p.faqs.length, where).toBeGreaterThanOrEqual(3);
      expect(p.related.length, where).toBeGreaterThanOrEqual(3);
      for (const r of p.related) expect(pageBySlug(r), `${where} → ${r}`).toBeTruthy();
      for (const s of p.sources ?? []) expect(s.url, where).toMatch(/^https:\/\//);
    }
    expect(new Set(CONTENT_PAGES.map((p) => p.title)).size).toBe(CONTENT_PAGES.length);
  });

  describe('HU95: respuestas cortas y largas', () => {
    const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
    const body = (p: (typeof CONTENT_PAGES)[number]) =>
      words(
        p.sections
          .map((s) => [s.h2, ...(s.paragraphs ?? []), ...(s.items ?? []), ...(s.steps ?? []), ...(s.table?.rows.flat() ?? [])].join(' '))
          .join(' '),
      );
    const minBody: Partial<Record<string, number>> = { guia: 1000, comparativa: 1000, industria: 600 };

    it('C1: la respuesta directa tiene 25–60 palabras (cabe en un fragmento destacado)', () => {
      for (const p of CONTENT_PAGES) {
        expect(words(p.answer), p.slug).toBeGreaterThanOrEqual(25);
        expect(words(p.answer), p.slug).toBeLessThanOrEqual(60);
      }
    });

    it('C2/C3: guías, comparativas e industrias tienen cuerpo largo y subtítulos en forma de pregunta', () => {
      for (const p of CONTENT_PAGES) {
        const min = minBody[p.kind];
        if (!min) continue;
        expect(body(p), p.slug).toBeGreaterThanOrEqual(min);
        expect(p.sections.filter((s) => s.h2.trim().endsWith('?')).length, p.slug).toBeGreaterThanOrEqual(2);
      }
    });
  });

  it('los precios salen del catálogo del backend', () => {
    const recepcion = CATALOG.plans.find((p) => p.id === 'recepcion')!;
    expect(PLAN_FACTS.find((p) => p.id === 'recepcion')).toMatchObject({ usd: recepcion.prices?.USD?.monthly, pen: recepcion.prices?.PEN?.monthly });
    expect(PLAN_FACTS.some((p) => p.id === 'empresa')).toBe(false);
  });

  it('límites del catálogo y un solo formato de números (miles con punto, decimales con coma)', () => {
    const clinica = CATALOG.plans.find((p) => p.id === 'clinica')!;
    const f = PLAN_FACTS.find((p) => p.id === 'clinica')!;
    expect(f.contacts).toBe(clinica.limits.contacts!.toLocaleString('en-US').replace(/,/g, '.'));
    expect(f.mailboxes).toBe(String(clinica.limits.mailboxes));
    expect(fmtUsd(0.0703)).toBe('US$ 0,0703');
    expect(fmtUsd(70.3)).toBe('US$ 70,30');
    const text = buildLlmsFull(SITE, CONTENT_PAGES);
    expect(text).not.toMatch(/\d,\d{3}(?!\d)/);
    expect(text).toContain(`${f.name}, ${f.mailboxes}`);
  });

  it('las comparativas dicen la fecha de revisión y sus fuentes', () => {
    for (const p of CONTENT_PAGES.filter((x) => x.kind === 'comparativa')) {
      expect(p.sources?.length, p.slug).toBeGreaterThan(0);
      const longDate = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
        .format(new Date(`${p.updated}T00:00:00Z`));
      expect(p.sections[0].table?.note, p.slug).toContain(longDate);
    }
  });

  it('sitemap con la landing, recursos, legales y cada página', () => {
    const xml = buildSitemap(SITE, CONTENT_PAGES);
    expect(xml).toContain('<loc>https://mayacrm.site/</loc>');
    expect(xml).toContain('<loc>https://mayacrm.site/recursos</loc>');
    expect(xml).toContain('<loc>https://mayacrm.site/privacidad</loc>');
    for (const s of CONTENT_SLUGS) expect(xml).toContain(`<loc>https://mayacrm.site/${s}</loc>`);
    expect(xml).toContain('<loc>https://mayacrm.site/blog</loc>');
    expect(xml.match(/<url>/g)).toHaveLength(11 + CONTENT_SLUGS.length);
  });

  it('llms.txt conserva la base y añade precios y el índice; llms-full trae el texto', () => {
    const txt = buildLlms('# Maya CRM\n\n> Base.', SITE, CONTENT_PAGES);
    expect(txt.startsWith('# Maya CRM')).toBe(true);
    expect(txt).toContain(`US$ ${PLAN_FACTS[0].usd}`);
    expect(txt).toContain('(https://mayacrm.site/comparar/kommo)');
    expect(txt).toContain('https://mayacrm.site/llms-full.txt');
    const full = buildLlmsFull(SITE, CONTENT_PAGES);
    for (const p of CONTENT_PAGES) expect(full).toContain(`# ${p.h1}`);
    expect(full).toContain('| Marketing |');
  });

  it('fecha larga en español', () => {
    expect(longDate('2026-11-25')).toBe('25 de noviembre de 2026');
  });

  it('la página muestra h1, respuesta, tabla y FAQ, y deja JSON-LD Article, FAQ y migas', async () => {
    await TestBed.configureTestingModule({
      imports: [ContentPageComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { data: { slug: 'comparar/kommo' } } } },
      ],
    }).compileComponents();
    const f = TestBed.createComponent(ContentPageComponent);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    const p = pageBySlug('comparar/kommo')!;
    expect(el.querySelector('h1')?.textContent).toContain(p.h1);
    expect(el.querySelector('.answer')?.textContent).toContain('Kommo');
    expect(el.querySelectorAll('table').length).toBeGreaterThan(0);
    expect(el.querySelectorAll('.faq').length).toBe(p.faqs.length);
    expect(el.querySelectorAll('.rel').length).toBe(p.related.length);
    const ld = [...document.head.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent!)['@type']);
    expect(ld).toEqual(expect.arrayContaining(['Article', 'BreadcrumbList', 'FAQPage']));
    expect(document.head.querySelector("link[rel='canonical']")?.getAttribute('href')).toContain('/comparar/kommo');
    expect(document.title).toBe(p.title);
    // HU131 C4: el botón de demo de la página dice qué se estaba leyendo.
    const wa = el.querySelector<HTMLAnchorElement>('.cta-actions a[href^="https://wa.me/"]')!;
    expect(new URL(wa.href).searchParams.get('text')).toContain(p.h1);
  });

  it('/recursos deja JSON-LD CollectionPage con la lista de páginas y migas', async () => {
    await TestBed.configureTestingModule({ imports: [ResourcesComponent], providers: [provideRouter([])] }).compileComponents();
    TestBed.createComponent(ResourcesComponent).detectChanges();
    const ld = [...document.head.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent!));
    const col = ld.find((x) => x['@type'] === 'CollectionPage');
    expect(col.url).toMatch(/\/recursos$/);
    expect(col.mainEntity.numberOfItems).toBe(CONTENT_PAGES.length + 2);
    const urls: string[] = col.mainEntity.itemListElement.map((i: { url: string }) => i.url);
    for (const p of CONTENT_PAGES) expect(urls.some((u) => u.endsWith(`/${p.slug}`))).toBe(true);
    expect(ld.some((x) => x['@type'] === 'BreadcrumbList')).toBe(true);
  });

  describe('HU91: blog', () => {
    const NEW = [
      'guias/mejores-crm-whatsapp-peru',
      'guias/plantillas-whatsapp-aprobadas',
      'guias/ventana-24-horas-whatsapp',
      'guias/limites-envio-whatsapp-api',
      'guias/responder-leads-rapido',
      'guias/agente-ia-whatsapp-ventas',
    ];

    it('C2: las 6 guías nuevas existen, con ≥ 4 preguntas y fuentes https para los datos de terceros', () => {
      for (const s of NEW) {
        const p = pageBySlug(s);
        expect(p?.kind, s).toBe('guia');
        expect(p!.faqs.length, s).toBeGreaterThanOrEqual(4);
        expect(p!.published, s).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
      for (const s of NEW.filter((x) => x !== 'guias/agente-ia-whatsapp-ventas')) expect(pageBySlug(s)!.sources?.length, s).toBeGreaterThan(0);
    });

    it('C3: el listado de CRM usa el catálogo y la revisión fechada de la competencia', () => {
      const p = pageBySlug('guias/mejores-crm-whatsapp-peru')!;
      const t = p.sections[0].table!;
      expect(t.rows.map((r) => r[0])).toEqual(['Maya CRM', 'Kommo', 'HubSpot', 'Leadsales', 'Wati']);
      expect(t.rows[0][1]).toContain(`US$ ${PLAN_FACTS[0].usd}`);
      expect(t.rows[1][1]).toBe(COMPETITORS.kommo.price);
      expect(COMPETITORS_REVIEWED).toBe('2026-11-25');
      expect(t.note).toContain('25 de noviembre de 2026');
    });

    it('C3: las comparativas y el listado citan los mismos precios de la competencia', () => {
      const KEY = { hubspot: 'US$ 20', kommo: 'US$ 25', leadsales: 'US$ 97', wati: 'US$ 59' } as const;
      for (const [id, price] of Object.entries(KEY) as [keyof typeof COMPETITORS, string][]) {
        expect(COMPETITORS[id].price, id).toContain(price);
        expect(JSON.stringify(pageBySlug(`comparar/${id}`)), id).toContain(price);
      }
    });

    it('C8: reglas de cobro de Meta vigentes desde el 1-oct-2026 (ventana de anuncios de hasta 7 días, 1.000 de servicio gratis)', () => {
      const full = buildLlmsFull(SITE, CONTENT_PAGES);
      expect(full).not.toMatch(/72 horas|72 hb/);
      expect(pageBySlug('guias/costo-mensajes-whatsapp-peru')!.sections[1].items!.join(' ')).toContain('hasta 7 días');
      expect(pageBySlug('guias/ventana-24-horas-whatsapp')!.answer).toContain('hasta 7 días');
      expect(pageBySlug('guias/ventana-24-horas-whatsapp')!.sections[0].table!.rows[0][2]).toContain('1.000');
    });

    it('R8: no se ofrece la conexión por QR (se quitó en ce12291) en ninguna página', () => {
      const full = buildLlmsFull(SITE, CONTENT_PAGES);
      expect(full).not.toMatch(/n[uú]mero propio|por QRb.*(Maya|conect)|conectarlo por QR/i);
      expect(pageBySlug('guias/responder-leads-rapido')!.faqs.map((f) => f.a).join(' ')).not.toMatch(/Instagram o Messenger: la conversación llega a la bandeja y queda registrada/);
    });

    it('C1: el blog lista solo las guías, de la más nueva a la más antigua', () => {
      const posts = blogPosts(CONTENT_PAGES);
      expect(posts.length).toBe(CONTENT_PAGES.filter((p) => p.kind === 'guia').length);
      for (let i = 1; i < posts.length; i++) expect(publishedOf(posts[i - 1]) >= publishedOf(posts[i])).toBe(true);
    });

    it('C4: RSS 2.0 con un item por guía y fechas RFC 822', () => {
      const rss = buildRss(SITE, CONTENT_PAGES);
      expect(rss.startsWith('<?xml')).toBe(true);
      expect(rss).toContain('<rss version="2.0"');
      expect(rss.match(/<item>/g)).toHaveLength(blogPosts(CONTENT_PAGES).length);
      expect(rss).toContain('<link>https://mayacrm.site/guias/mejores-crm-whatsapp-peru</link>');
      expect(rss).toContain('<pubDate>Sat, 28 Nov 2026 12:00:00 GMT</pubDate>');
      expect(rss).not.toMatch(/&(?!amp;|lt;|gt;|quot;)/);
      expect(buildLlms('# Maya CRM', SITE, CONTENT_PAGES)).toContain('https://mayacrm.site/blog/rss.xml');
    });

    it('C1/C6/C7: /blog pinta cada guía y deja JSON-LD Blog y el enlace RSS', async () => {
      await TestBed.configureTestingModule({ imports: [BlogComponent], providers: [provideRouter([])] }).compileComponents();
      const f = TestBed.createComponent(BlogComponent);
      f.detectChanges();
      const el = f.nativeElement as HTMLElement;
      const posts = blogPosts(CONTENT_PAGES);
      expect(el.querySelectorAll('article.post').length).toBe(posts.length);
      expect(el.querySelector('article.post h2')?.textContent).toContain(posts[0].h1);
      const ld = [...document.head.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent!));
      const blog = ld.find((x) => x['@type'] === 'Blog');
      expect(blog.blogPost).toHaveLength(posts.length);
      expect(document.head.querySelector("link[type='application/rss+xml']")?.getAttribute('href')).toMatch(/\/blog\/rss\.xml$/);
      expect(el.querySelector('a[href="/blog"]')).toBeTruthy();
    });

    it('/blog y /recursos enlazan las guías publicadas desde el panel, sin repetir', async () => {
      const panel = {
        ...CONTENT_PAGES.find((p) => p.kind === 'guia')!,
        slug: 'guias/guia-del-panel',
        h1: 'Guía del panel',
        published: '2999-01-01',
      };
      const dup = CONTENT_PAGES.find((p) => p.kind === 'guia')!;
      const route = { provide: ActivatedRoute, useValue: { snapshot: { data: { guides: [panel, dup] } } } };
      await TestBed.configureTestingModule({ imports: [BlogComponent], providers: [provideRouter([]), route] }).compileComponents();
      const f = TestBed.createComponent(BlogComponent);
      f.detectChanges();
      const el = f.nativeElement as HTMLElement;
      expect(el.querySelectorAll('article.post').length).toBe(blogPosts(CONTENT_PAGES).length + 1);
      expect(el.querySelector('article.post h2')?.textContent).toContain('Guía del panel');
      TestBed.resetTestingModule();
      await TestBed.configureTestingModule({ imports: [ResourcesComponent], providers: [provideRouter([]), route] }).compileComponents();
      const r = TestBed.createComponent(ResourcesComponent);
      r.detectChanges();
      expect((r.nativeElement as HTMLElement).querySelector('a[href="/guias/guia-del-panel"]')).toBeTruthy();
    });

    it('C5/C6: la guía enlaza a la demo y su JSON-LD trae datePublished', async () => {
      await TestBed.configureTestingModule({
        imports: [ContentPageComponent],
        providers: [provideRouter([]), { provide: ActivatedRoute, useValue: { snapshot: { data: { slug: 'guias/ventana-24-horas-whatsapp' } } } }],
      }).compileComponents();
      const f = TestBed.createComponent(ContentPageComponent);
      f.detectChanges();
      const el = f.nativeElement as HTMLElement;
      expect(el.querySelector('a[href="/demo"]')).toBeTruthy();
      const art = [...document.head.querySelectorAll('script[type="application/ld+json"]')]
        .map((s) => JSON.parse(s.textContent!))
        .find((x) => x['@type'] === 'TechArticle');
      expect(art.datePublished).toBe('2026-11-28');
      expect(art.dateModified).toBe('2026-12-03');
    });
  });

  it('HU92 C7: la calculadora está en el sitemap y en llms.txt', () => {
    expect(buildSitemap(SITE, CONTENT_PAGES)).toContain('<loc>https://mayacrm.site/herramientas/calculadora-costo-whatsapp</loc>');
    expect(buildLlms('# Maya CRM', SITE, CONTENT_PAGES)).toContain('https://mayacrm.site/herramientas/calculadora-costo-whatsapp');
  });

  it('HU93 C4: la landing enlaza las 3 guías más recientes del blog', () => {
    const latest = blogPosts(CONTENT_PAGES).slice(0, 3);
    expect(LATEST_GUIDES.map((g) => g.slug)).toEqual(latest.map((p) => p.slug));
    expect(LATEST_GUIDES.map((g) => g.title)).toEqual(latest.map((p) => p.h1));
  });

  it('HU94 C1/C3: tiendas online y agencias, sin prometer lo que no hay', () => {
    const shop = pageBySlug('industrias/tiendas-online')!;
    const agency = pageBySlug('industrias/agencias')!;
    expect(shop.kind).toBe('industria');
    expect(agency.kind).toBe('industria');
    expect(shop.faqs.find((f) => /Shopify/.test(f.q))!.a).toMatch(/WooCommerce/);
    expect(agency.faqs.find((f) => /cuesta/.test(f.q))!.a).toMatch(/a medida/);
    const xml = buildSitemap(SITE, CONTENT_PAGES);
    expect(xml).toContain('<loc>https://mayacrm.site/industrias/tiendas-online</loc>');
    expect(xml).toContain('<loc>https://mayacrm.site/industrias/agencias</loc>');
  });
});
