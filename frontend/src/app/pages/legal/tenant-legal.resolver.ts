import { HttpBackend, HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import type { ResolveFn } from '@angular/router';
import { catchError, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { PublicLegalProfile } from './tenant-legal.data';

export interface DeletionStatusView {
  code: string;
  status: 'pending' | 'done' | 'rejected';
  createdAt: string;
  resolvedAt?: string;
}

/** Sin interceptores: no hay sesión y corre también en el SSR (como `guideResolver`). */
const publicHttp = () => new HttpClient(inject(HttpBackend));

/** Falla de la API que no es "no existe": no debe verse como página inexistente. */
export const LEGAL_UNAVAILABLE = 'unavailable' as const;

/**
 * Ficha pública de la empresa (HU105): `null` si no existe o no está
 * publicada (404), `LEGAL_UNAVAILABLE` ante cualquier otro error.
 */
export const tenantLegalResolver: ResolveFn<PublicLegalProfile | null | typeof LEGAL_UNAVAILABLE> = (route) => {
  const slug = encodeURIComponent(route.paramMap.get('slug') ?? '');
  return publicHttp()
    .get<PublicLegalProfile>(`${environment.apiUrl}/public/legal/${slug}`)
    .pipe(
      catchError((err: unknown) =>
        of(err instanceof HttpErrorResponse && err.status === 404 ? null : LEGAL_UNAVAILABLE),
      ),
    );
};

/** Estado de una solicitud de borrado; `null` si el código no existe. */
export const deletionStatusResolver: ResolveFn<DeletionStatusView | null> = (route) => {
  const slug = encodeURIComponent(route.paramMap.get('slug') ?? '');
  const code = encodeURIComponent(route.paramMap.get('code') ?? '');
  return publicHttp()
    .get<DeletionStatusView>(`${environment.apiUrl}/public/legal/${slug}/data-deletion/${code}`)
    .pipe(catchError(() => of(null)));
};
