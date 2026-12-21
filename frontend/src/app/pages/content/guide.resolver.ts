import { HttpBackend, HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import type { ResolveFn } from '@angular/router';
import { catchError, map, of, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { ContentPage } from './content.model';

/**
 * Guía publicada desde el panel SEO (HU104): no vive en `content.data.ts` sino
 * en la API. Sin interceptores (no hay sesión y corre también en el SSR).
 */
export const guideResolver: ResolveFn<ContentPage | null> = (route) => {
  const http = new HttpClient(inject(HttpBackend));
  const slug = encodeURIComponent(route.paramMap.get('slug') ?? '');
  return http
    .get<ContentPage>(`${environment.apiUrl}/public/seo/guides/${slug}`)
    .pipe(catchError(() => of(null)));
};

/**
 * Todas las guías publicadas desde el panel, para enlazarlas desde `/recursos`
 * y `/blog` (si no, solo las encuentra quien lee el sitemap). Si la API falla
 * o tarda, la página sale con las guías del código.
 */
export const publishedGuidesResolver: ResolveFn<ContentPage[]> = () => {
  const http = new HttpClient(inject(HttpBackend));
  return http.get<ContentPage[]>(`${environment.apiUrl}/public/seo/guides`).pipe(
    timeout(3000),
    map((pages) => (Array.isArray(pages) ? pages.filter((p) => p?.slug?.startsWith('guias/')) : [])),
    catchError(() => of([])),
  );
};

/** Une las páginas del código con las del panel, sin repetir slug. */
export function withPublished(base: readonly ContentPage[], extra: readonly ContentPage[] | undefined): ContentPage[] {
  const known = new Set(base.map((p) => p.slug));
  return [...base, ...(extra ?? []).filter((p) => !known.has(p.slug))];
}
