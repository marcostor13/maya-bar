import type {
  ChannelSettings,
  Derivatives,
  PostMetrics,
  SocialChannel,
} from './autopilot.schemas';

/**
 * Publicadores de cada red (HU132–HU134). Funciones sin estado que reciben la
 * pieza ya generada, la cuenta y sus secretos descifrados. Usan `fetch` global
 * (las pruebas lo simulan). Un `AuthError` significa token vencido o permiso
 * faltante: no se reintenta y se avisa al superadmin.
 */

export class AuthError extends Error {}

export interface PublishInput {
  title: string;
  derivatives: Derivatives;
  /** URL de la guía con UTM de la red. */
  url: string;
  /** Láminas JPEG 1080×1350. */
  feed: string[];
  /** Video vertical MP4. */
  video?: string;
}

export interface PublishResult {
  externalId: string;
  url?: string;
  /** Falló un extra, pero la publicación salió. */
  warning?: string;
}

export type Secret = Record<string, string>;
/** Guarda los secretos renovados (TikTok rota el refresh token). */
export type SaveSecret = (s: Secret) => Promise<void>;

export const GRAPH = 'https://graph.facebook.com/v23.0';
const IG_GRAPH = 'https://graph.instagram.com/v23.0';
const TIMEOUT = 60_000;

export type Json = Record<string, unknown>;

/** Texto de un valor de la API (nunca `[object Object]`). */
export const txt = (v: unknown): string =>
  typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean'
    ? String(v)
    : '';

export async function call(
  url: string,
  init: RequestInit & { timeout?: number } = {},
): Promise<{ status: number; body: Json; headers: Headers; text: string }> {
  const res = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(init.timeout ?? TIMEOUT),
  });
  const text = await res.text();
  let body: Json = {};
  try {
    body = text ? (JSON.parse(text) as Json) : {};
  } catch {
    body = { raw: text.slice(0, 300) };
  }
  return { status: res.status, body, headers: res.headers, text };
}

export const errText = (b: Json) => {
  const e = (b.error ?? b) as Json;
  const msg =
    (e.message as string) ||
    (e.error_description as string) ||
    (b.message as string) ||
    JSON.stringify(b).slice(0, 300);
  // Meta repite el token en algunos errores: nunca llega al panel ni al correo.
  return String(msg)
    .replace(/[\w.-]{40,}/g, '[oculto]')
    .slice(0, 300);
};

/** Un 5xx o un 429 es una caída pasajera, no un problema de la conexión. */
export function failIfDown(what: string, r: { status: number }) {
  if (r.status >= 500 || r.status === 429)
    throw new Error(`${what}: no respondió (HTTP ${r.status})`);
}

/** Graph API de Meta: 190 = token inválido; 10/200 = falta un permiso. */
function graphFail(what: string, status: number, b: Json): never {
  const e = (b.error ?? {}) as Json;
  const code = Number(e.code);
  const msg = `${what}: ${errText(b)}`;
  if (
    status === 401 ||
    code === 190 ||
    code === 102 ||
    code === 10 ||
    code === 200
  )
    throw new AuthError(msg);
  throw Object.assign(new Error(`${msg} (HTTP ${status})`), { code });
}

async function graphPost(
  base: string,
  path: string,
  params: Json,
  what: string,
) {
  const r = await call(`${base}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (r.status >= 400 || r.body.error) graphFail(what, r.status, r.body);
  return r.body;
}

export async function graphGet(
  base: string,
  path: string,
  token: string,
  what: string,
) {
  const sep = path.includes('?') ? '&' : '?';
  const r = await call(
    `${base}/${path}${sep}access_token=${encodeURIComponent(token)}`,
  );
  if (r.status >= 400 || r.body.error) graphFail(what, r.status, r.body);
  return r.body;
}

export const need = (s: Secret, k: string, ch: string) => {
  if (!s[k]) throw new AuthError(`${ch}: falta ${k} en la conexión`);
  return s[k];
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Para las pruebas: esperas instantáneas. */
export const timing = { pollMs: 5_000 };

// ---------------------------------------------------------------- Facebook

export async function publishFacebook(
  p: PublishInput,
  acc: ChannelSettings,
  s: Secret,
): Promise<PublishResult> {
  const token = need(s, 'token', 'Facebook');
  const page = acc.accountId;
  if (!page) throw new AuthError('Facebook: falta el id de la Página');
  const media: { media_fbid: string }[] = [];
  for (const url of p.feed) {
    const r = await graphPost(
      GRAPH,
      `${page}/photos`,
      { url, published: false, access_token: token },
      'Facebook (subir imagen)',
    );
    media.push({ media_fbid: txt(r.id) });
  }
  const post = await graphPost(
    GRAPH,
    `${page}/feed`,
    {
      message: p.derivatives.facebook,
      ...(media.length ? { attached_media: media } : { link: p.url }),
      access_token: token,
    },
    'Facebook (publicar)',
  );
  const id = txt(post.id);
  return { externalId: id, url: `https://www.facebook.com/${id}` };
}

// ---------------------------------------------------------------- Instagram

export const igBase = (token: string) =>
  token.startsWith('IG') ? IG_GRAPH : GRAPH;

async function igWaitReady(
  base: string,
  id: string,
  token: string,
  maxMs: number,
) {
  const until = Date.now() + maxMs;
  for (;;) {
    const r = await graphGet(
      base,
      `${id}?fields=status_code,status`,
      token,
      'Instagram (estado)',
    );
    if (r.status_code === 'FINISHED') return;
    if (r.status_code === 'ERROR' || r.status_code === 'EXPIRED')
      throw new Error(
        `Instagram no procesó el archivo: ${txt(r.status ?? r.status_code)}`,
      );
    if (Date.now() > until)
      throw new Error('Instagram tardó demasiado en procesar');
    await sleep(timing.pollMs);
  }
}

async function igPublish(
  base: string,
  ig: string,
  creation: string,
  token: string,
) {
  const r = await graphPost(
    base,
    `${ig}/media_publish`,
    { creation_id: creation, access_token: token },
    'Instagram (publicar)',
  );
  const id = txt(r.id);
  let url: string | undefined;
  try {
    const m = await graphGet(
      base,
      `${id}?fields=permalink`,
      token,
      'Instagram (enlace)',
    );
    url = m.permalink as string | undefined;
  } catch {
    url = undefined;
  }
  return { externalId: id, url };
}

export const igCaption = (d: Derivatives) =>
  `${d.instagram}\n\n${d.hashtags.map((h) => `#${h}`).join(' ')}`.trim();

export async function publishInstagram(
  p: PublishInput,
  acc: ChannelSettings,
  s: Secret,
): Promise<PublishResult> {
  const token = need(s, 'token', 'Instagram');
  const ig = acc.accountId;
  if (!ig) throw new AuthError('Instagram: falta el id de la cuenta');
  const base = igBase(token);
  const caption = igCaption(p.derivatives);
  const children: string[] = [];
  for (const url of p.feed.slice(0, 10)) {
    const r = await graphPost(
      base,
      `${ig}/media`,
      { image_url: url, is_carousel_item: true, access_token: token },
      'Instagram (subir lámina)',
    );
    children.push(txt(r.id));
  }
  const container = await graphPost(
    base,
    `${ig}/media`,
    children.length > 1
      ? {
          media_type: 'CAROUSEL',
          children: children.join(','),
          caption,
          access_token: token,
        }
      : { image_url: p.feed[0], caption, access_token: token },
    'Instagram (carrusel)',
  );
  await igWaitReady(base, txt(container.id), token, 120_000);
  const carousel = await igPublish(base, ig, txt(container.id), token);
  if (!acc.reel || !p.video) return carousel;
  // El reel es un extra: si falla, el carrusel ya quedó publicado.
  try {
    const reel = await graphPost(
      base,
      `${ig}/media`,
      {
        media_type: 'REELS',
        video_url: p.video,
        caption,
        share_to_feed: true,
        access_token: token,
      },
      'Instagram (reel)',
    );
    await igWaitReady(base, txt(reel.id), token, 300_000);
    await igPublish(base, ig, txt(reel.id), token);
  } catch (e) {
    return {
      ...carousel,
      warning: `El carrusel salió, pero el reel no: ${(e as Error).message}`,
    };
  }
  return carousel;
}

// ---------------------------------------------------------------- LinkedIn

/** LinkedIn interpreta estos caracteres en `commentary`: hay que escaparlos. */
export const escapeLinkedin = (s: string) =>
  s.replace(/[\\|{}@[\]()<>#*_~]/g, (c) => `\\${c}`);

export async function publishLinkedin(
  p: PublishInput,
  acc: ChannelSettings,
  s: Secret,
): Promise<PublishResult> {
  const token = need(s, 'token', 'LinkedIn');
  const author = acc.accountId;
  if (!author || !/^urn:li:(organization|person):/.test(author))
    throw new AuthError(
      'LinkedIn: el autor debe ser urn:li:organization:… o urn:li:person:…',
    );
  const r = await call('https://api.linkedin.com/rest/posts', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'LinkedIn-Version': process.env.LINKEDIN_API_VERSION || '202511',
      'X-Restli-Protocol-Version': '2.0.0',
    },
    body: JSON.stringify({
      author,
      commentary: escapeLinkedin(p.derivatives.linkedin),
      visibility: 'PUBLIC',
      distribution: {
        feedDistribution: 'MAIN_FEED',
        targetEntities: [],
        thirdPartyDistributionChannels: [],
      },
      content: { article: { source: p.url, title: p.title.slice(0, 200) } },
      lifecycleState: 'PUBLISHED',
      isReshareDisabledByAuthor: false,
    }),
  });
  if (r.status === 401 || r.status === 403)
    throw new AuthError(`LinkedIn: ${errText(r.body)}`);
  if (r.status >= 400)
    throw new Error(`LinkedIn: ${errText(r.body)} (HTTP ${r.status})`);
  const urn = r.headers.get('x-restli-id') || txt(r.body.id ?? '');
  if (!urn) throw new Error('LinkedIn no devolvió el id de la publicación');
  return {
    externalId: urn,
    url: `https://www.linkedin.com/feed/update/${urn}`,
  };
}

// ---------------------------------------------------------------- archivos

async function download(url: string): Promise<Buffer> {
  const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!res.ok)
    throw new Error(`No se pudo descargar el video (HTTP ${res.status})`);
  return Buffer.from(await res.arrayBuffer());
}

// ---------------------------------------------------------------- TikTok

export const TIKTOK = 'https://open.tiktokapis.com/v2';

/**
 * Renueva el token y guarda el refresh token nuevo antes de seguir: si lo que
 * viene después falla, la conexión no se pierde.
 */
export async function tiktokToken(
  s: Secret,
  save: SaveSecret,
): Promise<{ accessToken: string; scopes: string[] }> {
  const r = await call(`${TIKTOK}/oauth/token/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_key: need(s, 'clientKey', 'TikTok'),
      client_secret: need(s, 'clientSecret', 'TikTok'),
      grant_type: 'refresh_token',
      refresh_token: need(s, 'refreshToken', 'TikTok'),
    }).toString(),
  });
  failIfDown('TikTok', r);
  if (r.status >= 400 || !r.body.access_token)
    throw new AuthError(`TikTok (token): ${errText(r.body)}`);
  const refreshToken = txt(r.body.refresh_token);
  if (refreshToken && refreshToken !== s.refreshToken)
    await save({ ...s, refreshToken });
  return {
    accessToken: txt(r.body.access_token),
    scopes: txt(r.body.scope)
      .split(/[\s,]+/)
      .filter(Boolean),
  };
}

export async function publishTiktok(
  p: PublishInput,
  acc: ChannelSettings,
  s: Secret,
  save: SaveSecret,
): Promise<PublishResult> {
  if (!p.video) throw new Error('TikTok: la pieza no tiene video');
  const fresh = await tiktokToken(s, save);
  const video = await download(p.video);
  const inbox = acc.tiktokMode === 'inbox';
  const r = await call(
    `${TIKTOK}/post/publish/${inbox ? 'inbox/' : ''}video/init/`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${fresh.accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: JSON.stringify({
        ...(inbox
          ? {}
          : {
              post_info: {
                title: `${p.derivatives.videoTitle}\n\n${p.derivatives.hashtags
                  .slice(0, 5)
                  .map((h) => `#${h}`)
                  .join(' ')}`.slice(0, 2200),
                privacy_level: acc.privacy || 'SELF_ONLY',
                disable_comment: false,
                disable_duet: false,
                disable_stitch: false,
              },
            }),
        source_info: {
          source: 'FILE_UPLOAD',
          video_size: video.length,
          chunk_size: video.length,
          total_chunk_count: 1,
        },
      }),
    },
  );
  const data = (r.body.data ?? {}) as Json;
  const err = (r.body.error ?? {}) as Json;
  if (r.status === 401 || txt(err.code ?? '').includes('token'))
    throw new AuthError(`TikTok: ${errText(err)}`);
  if (r.status >= 400 || (err.code && err.code !== 'ok') || !data.upload_url)
    throw new Error(`TikTok: ${errText(err)} (HTTP ${r.status})`);
  const up = await fetch(txt(data.upload_url), {
    method: 'PUT',
    headers: {
      'Content-Type': 'video/mp4',
      'Content-Range': `bytes 0-${video.length - 1}/${video.length}`,
    },
    body: new Uint8Array(video),
    signal: AbortSignal.timeout(300_000),
  });
  if (!up.ok) throw new Error(`TikTok (subir video): HTTP ${up.status}`);
  return { externalId: txt(data.publish_id) };
}

// ---------------------------------------------------------------- YouTube

export async function googleToken(
  s: Secret,
): Promise<{ token: string; scopes: string[] }> {
  const r = await call('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: need(s, 'clientId', 'YouTube'),
      client_secret: need(s, 'clientSecret', 'YouTube'),
      refresh_token: need(s, 'refreshToken', 'YouTube'),
      grant_type: 'refresh_token',
    }).toString(),
  });
  failIfDown('YouTube', r);
  if (r.status >= 400 || !r.body.access_token)
    throw new AuthError(`YouTube (token): ${errText(r.body)}`);
  return {
    token: txt(r.body.access_token),
    scopes: txt(r.body.scope).split(' ').filter(Boolean),
  };
}

export async function publishYoutube(
  p: PublishInput,
  acc: ChannelSettings,
  s: Secret,
): Promise<PublishResult> {
  if (!p.video) throw new Error('YouTube: la pieza no tiene video');
  if (!acc.accountId) throw new AuthError('YouTube: falta el id del canal');
  const { token } = await googleToken(s);
  const auth = { Authorization: `Bearer ${token}` };
  // Nunca subir a otro canal de la misma cuenta de Google (p. ej. el personal).
  const ch = await call(
    'https://www.googleapis.com/youtube/v3/channels?part=id&mine=true',
    {
      headers: auth,
    },
  );
  if (ch.status === 401 || ch.status === 403)
    throw new AuthError(`YouTube: ${errText(ch.body)}`);
  const ids = ((ch.body.items ?? []) as Json[]).map((i) => txt(i.id));
  if (!ids.includes(acc.accountId))
    throw new AuthError(
      `YouTube: la conexión no es del canal ${acc.accountId}`,
    );
  const video = await download(p.video);
  const init = await call(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
    {
      method: 'POST',
      headers: {
        ...auth,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': 'video/mp4',
        'X-Upload-Content-Length': String(video.length),
      },
      body: JSON.stringify({
        snippet: {
          title: `${p.derivatives.videoTitle.slice(0, 88)} #Shorts`,
          description: p.derivatives.videoDescription,
          tags: p.derivatives.hashtags.slice(0, 10),
          categoryId: '28',
          defaultLanguage: 'es',
        },
        status: {
          privacyStatus: acc.privacy || 'public',
          selfDeclaredMadeForKids: false,
        },
      }),
    },
  );
  const location = init.headers.get('location');
  if (init.status >= 400 || !location)
    throw new Error(`YouTube: ${errText(init.body)} (HTTP ${init.status})`);
  const up = await call(location, {
    method: 'PUT',
    headers: { ...auth, 'Content-Type': 'video/mp4' },
    body: new Uint8Array(video),
    timeout: 600_000,
  });
  if (up.status >= 400 || !up.body.id)
    throw new Error(
      `YouTube (subir video): ${errText(up.body)} (HTTP ${up.status})`,
    );
  const id = txt(up.body.id);
  return { externalId: id, url: `https://www.youtube.com/shorts/${id}` };
}

// ---------------------------------------------------------------- métricas

const num = (v: unknown) => (typeof v === 'number' ? v : Number(v) || 0);

export async function fetchMetrics(
  ch: SocialChannel,
  externalId: string,
  acc: ChannelSettings,
  s: Secret,
): Promise<PostMetrics | null> {
  switch (ch) {
    case 'facebook': {
      const b = await graphGet(
        GRAPH,
        `${externalId}?fields=reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0),shares`,
        need(s, 'token', 'Facebook'),
        'Facebook (métricas)',
      );
      const sum = (k: string) =>
        num(((b[k] as Json)?.summary as Json)?.total_count);
      return {
        likes: sum('reactions'),
        comments: sum('comments'),
        shares: num((b.shares as Json)?.count),
      };
    }
    case 'instagram': {
      const token = need(s, 'token', 'Instagram');
      const b = await graphGet(
        igBase(token),
        `${externalId}?fields=like_count,comments_count`,
        token,
        'Instagram (métricas)',
      );
      return { likes: num(b.like_count), comments: num(b.comments_count) };
    }
    case 'linkedin': {
      const r = await call(
        `https://api.linkedin.com/rest/socialActions/${encodeURIComponent(externalId)}`,
        {
          headers: {
            Authorization: `Bearer ${need(s, 'token', 'LinkedIn')}`,
            'LinkedIn-Version': process.env.LINKEDIN_API_VERSION || '202511',
            'X-Restli-Protocol-Version': '2.0.0',
          },
        },
      );
      if (r.status >= 400) return null;
      return {
        likes: num((r.body.likesSummary as Json)?.totalLikes),
        comments: num(
          (r.body.commentsSummary as Json)?.aggregatedTotalComments,
        ),
      };
    }
    case 'youtube': {
      const { token } = await googleToken(s);
      const r = await call(
        `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${encodeURIComponent(externalId)}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      const st = (((r.body.items ?? []) as Json[])[0]?.statistics ??
        {}) as Json;
      return {
        views: num(st.viewCount),
        likes: num(st.likeCount),
        comments: num(st.commentCount),
      };
    }
    default:
      // TikTok solo devuelve el id de publicación; sus métricas piden video.list.
      void acc;
      return null;
  }
}

export const PUBLISHERS: Record<
  SocialChannel,
  (
    p: PublishInput,
    acc: ChannelSettings,
    s: Secret,
    save: SaveSecret,
  ) => Promise<PublishResult>
> = {
  facebook: publishFacebook,
  instagram: publishInstagram,
  linkedin: publishLinkedin,
  tiktok: publishTiktok,
  youtube: publishYoutube,
};
