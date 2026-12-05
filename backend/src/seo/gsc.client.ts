import { Injectable } from '@nestjs/common';
import { createSign } from 'node:crypto';
import type { GscRow, GscSummary } from './seo.schemas';

export interface ServiceAccount {
  client_email: string;
  private_key: string;
}

/** Valida el JSON pegado en el panel sin devolver nada de él. */
export function parseServiceAccount(raw: string): ServiceAccount {
  let sa: Partial<ServiceAccount>;
  try {
    sa = JSON.parse(raw) as Partial<ServiceAccount>;
  } catch {
    throw new Error('El JSON de la cuenta de servicio no es válido');
  }
  if (!sa.client_email || !sa.private_key?.includes('PRIVATE KEY'))
    throw new Error(
      'Faltan client_email o private_key en la cuenta de servicio',
    );
  return { client_email: sa.client_email, private_key: sa.private_key };
}

const b64url = (s: string | Buffer) => Buffer.from(s).toString('base64url');

const day = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Search Console por API con una cuenta de servicio (HU103 R5): token OAuth
 * firmado con RS256 y `searchAnalytics.query`. Sin dependencias externas.
 */
@Injectable()
export class GscClient {
  async token(sa: ServiceAccount): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claims = b64url(
      JSON.stringify({
        iss: sa.client_email,
        scope: 'https://www.googleapis.com/auth/webmasters.readonly',
        aud: 'https://oauth2.googleapis.com/token',
        iat: now,
        exp: now + 3600,
      }),
    );
    const signer = createSign('RSA-SHA256');
    signer.update(`${head}.${claims}`);
    const jwt = `${head}.${claims}.${b64url(signer.sign(sa.private_key))}`;
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: jwt,
      }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok)
      throw new Error(`Google rechazó el token (HTTP ${res.status})`);
    return ((await res.json()) as { access_token: string }).access_token;
  }

  /** Últimos 28 días con datos (Search Console va ~2 días atrasado). */
  async summary(sa: ServiceAccount, property: string): Promise<GscSummary> {
    const token = await this.token(sa);
    const end = new Date(Date.now() - 2 * 86_400_000);
    const start = new Date(end.getTime() - 27 * 86_400_000);
    const query = async (dimensions: string[], rowLimit: number) => {
      const res = await fetch(
        `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(property)}/searchAnalytics/query`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            startDate: day(start),
            endDate: day(end),
            dimensions,
            rowLimit,
          }),
          signal: AbortSignal.timeout(30_000),
        },
      );
      if (!res.ok)
        throw new Error(
          res.status === 403
            ? 'La cuenta de servicio no tiene acceso a la propiedad en Search Console'
            : `Search Console respondió HTTP ${res.status}`,
        );
      const body = (await res.json()) as {
        rows?: {
          keys?: string[];
          clicks: number;
          impressions: number;
          ctr: number;
          position: number;
        }[];
      };
      return (body.rows ?? []).map(
        (r): GscRow => ({
          key: r.keys?.[0] ?? '',
          clicks: r.clicks,
          impressions: r.impressions,
          ctr: Math.round(r.ctr * 10000) / 10000,
          position: Math.round(r.position * 10) / 10,
        }),
      );
    };
    const [[total], queries, pages] = await Promise.all([
      query([], 1),
      query(['query'], 10),
      query(['page'], 10),
    ]);
    return {
      startDate: day(start),
      endDate: day(end),
      clicks: total?.clicks ?? 0,
      impressions: total?.impressions ?? 0,
      ctr: total?.ctr ?? 0,
      position: total?.position ?? 0,
      queries,
      pages,
    };
  }
}
