import { HttpBackend, HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import type { ResolveFn } from '@angular/router';
import { catchError, of } from 'rxjs';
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
