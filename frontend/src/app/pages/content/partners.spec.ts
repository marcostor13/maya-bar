import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RenderMode } from '@angular/ssr';
import { routes } from '../../app.routes';
import { serverRoutes } from '../../app.routes.server';
import { CONTENT_PAGES } from './content.data';
import { PARTNERS_WA_TEXT, PartnersComponent } from './partners';
import { buildLlms, buildSitemap } from './seo-files';

const SITE = 'https://mayacrm.site';

describe('Página de partners (HU132 C9)', () => {
  it('está en las rutas, en el prerender, en el sitemap y en llms.txt', () => {
    expect(routes.some((r) => r.path === 'partners')).toBe(true);
    expect(serverRoutes.find((r) => r.path === 'partners')?.renderMode).toBe(RenderMode.Prerender);
    expect(buildSitemap(SITE, CONTENT_PAGES)).toContain(`<loc>${SITE}/partners</loc>`);
    expect(buildLlms('# Maya CRM', SITE, CONTENT_PAGES)).toContain(`${SITE}/partners`);
  });

  it('dice la comisión y los pasos, y su botón lleva un mensaje propio', async () => {
    await TestBed.configureTestingModule({ imports: [PartnersComponent], providers: [provideRouter([])] }).compileComponents();
    const f = TestBed.createComponent(PartnersComponent);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    const answer = el.querySelector('.answer')!.textContent!;
    expect(answer).toContain('20 % de la implementación');
    expect(answer).toContain('20 % de las mensualidades durante 12 meses');
    expect(el.querySelectorAll('.step').length).toBe(3);
    const cta = el.querySelector<HTMLAnchorElement>('article a[href^="https://wa.me/"]')!;
    expect(new URL(cta.href).searchParams.get('text')).toBe(PARTNERS_WA_TEXT);
    expect(document.title).toContain('partners');
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute('content')).toContain('20 %');
    expect(el.querySelector('footer a[href="/partners"]')).toBeTruthy();
  });
});
