import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomBytes, timingSafeEqual } from 'crypto';
import { graphVersion } from '../shared/meta-graph.client';
import { AutopilotService } from './autopilot.service';

/**
 * «Conectar» del piloto automático: OAuth oficial de cada red, sin que nadie
 * copie tokens. El callback canjea el código y guarda los secretos cifrados.
 */
export const PROVIDERS = ['meta', 'linkedin', 'tiktok', 'youtube'] as const;
export type Provider = (typeof PROVIDERS)[number];
/** Redes cuyas credenciales de app se guardan en el panel (Meta usa las del servidor). */
export const APP_PROVIDERS = ['linkedin', 'tiktok', 'youtube'] as const;
export type AppProvider = (typeof APP_PROVIDERS)[number];

export interface OAuthState {
  provider: Provider;
  mode?: string;
}

type Json = Record<string, unknown>;
const STATE_TTL_MS = 15 * 60 * 1000;

/** Permisos de Meta para publicar en la Página propia y su Instagram (acceso estándar). */
export const META_SCOPES = [
  'pages_show_list',
  'pages_manage_posts',
  'pages_read_engagement',
  'instagram_basic',
  'instagram_content_publish',
];
export const LINKEDIN_SCOPES: Record<string, string[]> = {
  organization: [
    'w_organization_social',
    'r_organization_social',
    'rw_organization_admin',
  ],
  member: ['openid', 'profile', 'w_member_social'],
};
export const YOUTUBE_SCOPES = [
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.readonly',
];
const LINKEDIN_VERSION = () => process.env.LINKEDIN_API_VERSION || '202511';

const str = (v: unknown): string =>
  typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '';

async function post(url: string, form: Record<string, string>): Promise<Json> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(form).toString(),
    signal: AbortSignal.timeout(30_000),
  });
  const body = (await res.json().catch(() => ({}))) as Json;
  if (!res.ok || body.error)
    throw new BadRequestException(
      str(body.error_description) ||
        str(body.message) ||
        str(body.error) ||
        `HTTP ${res.status}`,
    );
  return body;
}

async function get(
  url: string,
  token: string,
  headers: Record<string, string> = {},
): Promise<Json> {
  const res = await fetch(url, {
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    signal: AbortSignal.timeout(30_000),
  });
  const body = (await res.json().catch(() => ({}))) as Json;
  if (!res.ok) {
    const e = (body.error ?? {}) as Json;
    throw new BadRequestException(
      str(e.message) || str(body.message) || `HTTP ${res.status}`,
    );
  }
  return body;
}

@Injectable()
export class ContentOAuthService {
  private readonly logger = new Logger(ContentOAuthService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly autopilot: AutopilotService,
  ) {}

  redirectUri(p: Provider): string {
    const base = this.config.get<string>('PUBLIC_API_URL');
    if (!base)
      throw new BadRequestException(
        'PUBLIC_API_URL no configurado en el servidor',
      );
    return `${base.replace(/\/$/, '')}/content-oauth/${p}/callback`;
  }

  /** A dónde vuelve el navegador al terminar (el panel, pestaña Redes). */
  panelUrl(q: Record<string, string>): string {
    const base = (
      this.config.get<string>('FRONTEND_URL') || 'http://localhost:4200'
    ).replace(/\/$/, '');
    return `${base}/admin/contenido?${new URLSearchParams({ tab: 'redes', ...q }).toString()}`;
  }

  private secret(): string {
    return this.config.getOrThrow<string>('JWT_SECRET');
  }

  signState(s: OAuthState): string {
    const json = Buffer.from(
      JSON.stringify({
        ...s,
        nonce: randomBytes(8).toString('hex'),
        exp: Date.now() + STATE_TTL_MS,
      }),
    );
    const sig = createHmac('sha256', this.secret()).update(json).digest();
    return `${json.toString('base64url')}.${sig.toString('base64url')}`;
  }

  verifyState(state: string, provider: string): OAuthState | null {
    const [p, s] = (state || '').split('.');
    if (!p || !s) return null;
    try {
      const json = Buffer.from(p, 'base64url');
      const expected = createHmac('sha256', this.secret())
        .update(json)
        .digest();
      const sig = Buffer.from(s, 'base64url');
      if (sig.length !== expected.length || !timingSafeEqual(sig, expected))
        return null;
      const v = JSON.parse(json.toString()) as OAuthState & { exp: number };
      if (v.provider !== provider || !(v.exp > Date.now())) return null;
      return { provider: v.provider, mode: v.mode };
    } catch {
      return null;
    }
  }

  private metaApp() {
    const id = this.config.get<string>('FACEBOOK_APP_ID');
    const secret = this.config.get<string>('FACEBOOK_APP_SECRET');
    if (!id || !secret)
      throw new BadRequestException(
        'Falta FACEBOOK_APP_ID / FACEBOOK_APP_SECRET en el servidor',
      );
    return { id, secret };
  }

  /** URL de autorización de la red. */
  async start(p: Provider, mode?: string): Promise<string> {
    if (!PROVIDERS.includes(p))
      throw new BadRequestException('Red desconocida');
    const redirect_uri = this.redirectUri(p);
    if (p === 'meta') {
      const state = this.signState({ provider: p });
      return `https://www.facebook.com/${graphVersion()}/dialog/oauth?${new URLSearchParams(
        {
          client_id: this.metaApp().id,
          redirect_uri,
          response_type: 'code',
          scope: META_SCOPES.join(','),
          state,
        },
      ).toString()}`;
    }
    const app = await this.autopilot.appCredentials(p);
    if (p === 'linkedin') {
      const m = mode === 'member' ? 'member' : 'organization';
      return `https://www.linkedin.com/oauth/v2/authorization?${new URLSearchParams(
        {
          response_type: 'code',
          client_id: app.clientId,
          redirect_uri,
          scope: LINKEDIN_SCOPES[m].join(' '),
          state: this.signState({ provider: p, mode: m }),
        },
      ).toString()}`;
    }
    if (p === 'tiktok') {
      const direct = mode === 'direct';
      return `https://www.tiktok.com/v2/auth/authorize/?${new URLSearchParams({
        client_key: app.clientId,
        response_type: 'code',
        scope: [
          'user.info.basic',
          'video.upload',
          ...(direct ? ['video.publish'] : []),
        ].join(','),
        redirect_uri,
        state: this.signState({
          provider: p,
          mode: direct ? 'direct' : 'inbox',
        }),
      }).toString()}`;
    }
    return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
      client_id: app.clientId,
      redirect_uri,
      response_type: 'code',
      scope: YOUTUBE_SCOPES.join(' '),
      access_type: 'offline',
      prompt: 'consent select_account',
      include_granted_scopes: 'true',
      state: this.signState({ provider: p }),
    }).toString()}`;
  }

  /** Canjea el código y guarda la conexión. Devuelve el nombre de la cuenta conectada. */
  async finish(p: Provider, code: string, st: OAuthState): Promise<string> {
    if (!code)
      throw new BadRequestException(
        'La red no devolvió el código de autorización',
      );
    if (p === 'meta') return this.finishMeta(code);
    if (p === 'linkedin')
      return this.finishLinkedin(
        code,
        st.mode === 'member' ? 'member' : 'organization',
      );
    if (p === 'tiktok')
      return this.finishTiktok(code, st.mode === 'direct' ? 'direct' : 'inbox');
    return this.finishYoutube(code);
  }

  private async finishMeta(code: string): Promise<string> {
    const app = this.metaApp();
    const graph = `https://graph.facebook.com/${graphVersion()}`;
    const short = await get(
      `${graph}/oauth/access_token?${new URLSearchParams({
        client_id: app.id,
        client_secret: app.secret,
        redirect_uri: this.redirectUri('meta'),
        code,
      }).toString()}`,
      '',
    );
    // El token de Página que sale de un token de usuario de larga duración no vence.
    const long = await get(
      `${graph}/oauth/access_token?${new URLSearchParams({
        grant_type: 'fb_exchange_token',
        client_id: app.id,
        client_secret: app.secret,
        fb_exchange_token: str(short.access_token),
      }).toString()}`,
      '',
    );
    const pages = await get(
      `${graph}/me/accounts?fields=id,name,access_token,instagram_business_account{id,username}&limit=100`,
      str(long.access_token),
    );
    const list = ((pages.data as Json[]) ?? []).filter(
      (x) => x.id && x.access_token,
    );
    if (!list.length)
      throw new BadRequestException(
        'No autorizaste ninguna Página de Facebook',
      );
    const current = await this.autopilot.accountOf('facebook');
    const page =
      list.find((x) => str(x.id) === current) ??
      list.find((x) => /maya/i.test(str(x.name))) ??
      list[0];
    const token = str(page.access_token);
    await this.autopilot.connect('facebook', {
      accountId: str(page.id),
      accountName: str(page.name),
      secret: { token },
    });
    const ig = page.instagram_business_account as Json | undefined;
    if (ig?.id)
      await this.autopilot.connect('instagram', {
        accountId: str(ig.id),
        accountName: ig.username ? `@${str(ig.username)}` : str(page.name),
        secret: { token },
      });
    return ig?.id ? `${str(page.name)} + @${str(ig.username)}` : str(page.name);
  }

  private async finishLinkedin(
    code: string,
    mode: 'organization' | 'member',
  ): Promise<string> {
    const app = await this.autopilot.appCredentials('linkedin');
    const t = await post('https://www.linkedin.com/oauth/v2/accessToken', {
      grant_type: 'authorization_code',
      code,
      redirect_uri: this.redirectUri('linkedin'),
      client_id: app.clientId,
      client_secret: app.clientSecret,
    });
    const token = str(t.access_token);
    const expiresAt = new Date(
      Date.now() + Number(t.expires_in ?? 0) * 1000,
    ).toISOString();
    let accountId: string;
    let accountName: string;
    if (mode === 'member') {
      const me = await get('https://api.linkedin.com/v2/userinfo', token);
      accountId = `urn:li:person:${str(me.sub)}`;
      accountName = str(me.name) || 'Perfil personal';
    } else {
      const acl = await get(
        'https://api.linkedin.com/rest/organizationAcls?q=roleAssignee&role=ADMINISTRATOR&state=APPROVED',
        token,
        {
          'LinkedIn-Version': LINKEDIN_VERSION(),
          'X-Restli-Protocol-Version': '2.0.0',
        },
      );
      const orgs = ((acl.elements as Json[]) ?? [])
        .map((e) => str(e.organization))
        .filter(Boolean);
      if (!orgs.length)
        throw new BadRequestException(
          'Tu usuario no administra ninguna página de empresa en LinkedIn',
        );
      const current = await this.autopilot.accountOf('linkedin');
      accountId = orgs.find((o) => o === current) ?? orgs[0];
      accountName = accountId;
      try {
        const org = await get(
          `https://api.linkedin.com/rest/organizations/${accountId.split(':').pop()}`,
          token,
          { 'LinkedIn-Version': LINKEDIN_VERSION() },
        );
        accountName = str(org.localizedName) || accountId;
      } catch (e) {
        this.logger.warn(
          `[contenido] nombre de la página de LinkedIn: ${(e as Error).message}`,
        );
      }
    }
    await this.autopilot.connect('linkedin', {
      accountId,
      accountName,
      secret: {
        token,
        expiresAt,
        ...(t.refresh_token ? { refreshToken: str(t.refresh_token) } : {}),
      },
    });
    return accountName;
  }

  private async finishTiktok(
    code: string,
    mode: 'direct' | 'inbox',
  ): Promise<string> {
    const app = await this.autopilot.appCredentials('tiktok');
    const t = await post('https://open.tiktokapis.com/v2/oauth/token/', {
      client_key: app.clientId,
      client_secret: app.clientSecret,
      code,
      grant_type: 'authorization_code',
      redirect_uri: this.redirectUri('tiktok'),
    });
    let name = 'TikTok';
    try {
      const me = await get(
        'https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name',
        str(t.access_token),
      );
      name = str(((me.data as Json)?.user as Json)?.display_name) || name;
    } catch (e) {
      this.logger.warn(
        `[contenido] usuario de TikTok: ${(e as Error).message}`,
      );
    }
    await this.autopilot.connect('tiktok', {
      accountId: str(t.open_id),
      accountName: name,
      tiktokMode: mode,
      secret: {
        clientKey: app.clientId,
        clientSecret: app.clientSecret,
        refreshToken: str(t.refresh_token),
      },
    });
    return name;
  }

  private async finishYoutube(code: string): Promise<string> {
    const app = await this.autopilot.appCredentials('youtube');
    const t = await post('https://oauth2.googleapis.com/token', {
      code,
      client_id: app.clientId,
      client_secret: app.clientSecret,
      redirect_uri: this.redirectUri('youtube'),
      grant_type: 'authorization_code',
    });
    if (!t.refresh_token)
      throw new BadRequestException(
        'Google no devolvió el refresh token: quita el acceso de la app en tu cuenta de Google y vuelve a conectar',
      );
    const ch = await get(
      'https://www.googleapis.com/youtube/v3/channels?part=id,snippet&mine=true',
      str(t.access_token),
    );
    const item = ((ch.items as Json[]) ?? [])[0];
    if (!item?.id)
      throw new BadRequestException(
        'Esa cuenta de Google no tiene canal de YouTube',
      );
    const name = str((item.snippet as Json)?.title) || str(item.id);
    await this.autopilot.connect('youtube', {
      accountId: str(item.id),
      accountName: name,
      secret: {
        clientId: app.clientId,
        clientSecret: app.clientSecret,
        refreshToken: str(t.refresh_token),
      },
    });
    return name;
  }
}
