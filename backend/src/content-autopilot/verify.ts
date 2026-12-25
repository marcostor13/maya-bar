import type {
  ChannelSettings,
  PostVerification,
  SocialChannel,
} from './autopilot.schemas';
import {
  AuthError,
  GRAPH,
  TIKTOK,
  call,
  errText,
  failIfDown,
  googleToken,
  graphGet,
  igBase,
  need,
  tiktokToken,
  txt,
  type Json,
  type SaveSecret,
  type Secret,
} from './publishers';

/**
 * Comprobaciones de HU138. Solo lecturas: ninguna función de este archivo
 * publica, edita ni borra. Un `AuthError` es algo que el superadmin debe
 * arreglar en la red; cualquier otro error, que la red no respondió.
 */

interface AppKeys {
  id: string;
  secret: string;
}
export interface Apps {
  meta?: AppKeys;
  linkedin?: AppKeys;
}
export interface CheckResult {
  missing: string[];
  notes: string[];
}
export interface VerifyResult {
  /** `rejected`: la red la aceptó y luego la descartó; se puede reintentar. */
  state: PostVerification['state'] | 'rejected';
  detail: string;
  url?: string;
}

const day = (unixSeconds: unknown) =>
  new Date(Number(unixSeconds) * 1000).toISOString().slice(0, 10);

const linkedinHeaders = (s: Secret) => ({
  Authorization: `Bearer ${need(s, 'token', 'LinkedIn')}`,
  'LinkedIn-Version': process.env.LINKEDIN_API_VERSION || '202511',
  'X-Restli-Protocol-Version': '2.0.0',
});

// ---------------------------------------------------------------- conexión

async function checkMeta(
  ch: 'facebook' | 'instagram',
  acc: ChannelSettings,
  s: Secret,
  app?: AppKeys,
): Promise<CheckResult> {
  const out: CheckResult = { missing: [], notes: [] };
  const name = ch === 'facebook' ? 'Facebook' : 'Instagram';
  const token = need(s, 'token', name);
  if (!acc.accountId) throw new AuthError(`${name}: falta el id de la cuenta`);
  const base = ch === 'facebook' ? GRAPH : igBase(token);
  if (app && base === GRAPH) {
    const d = (
      await graphGet(
        GRAPH,
        `debug_token?input_token=${encodeURIComponent(token)}`,
        `${app.id}|${app.secret}`,
        `${name} (permisos)`,
      )
    ).data as Json | undefined;
    if (!d?.is_valid)
      throw new AuthError(`${name}: el token venció, vuelve a conectar`);
    const scopes = (d.scopes ?? []) as string[];
    const needed =
      ch === 'facebook'
        ? ['pages_manage_posts', 'pages_read_engagement']
        : ['instagram_basic', 'instagram_content_publish'];
    for (const p of needed)
      if (!scopes.includes(p)) out.missing.push(`Permiso de Meta ${p}`);
    if (Number(d.expires_at) > 0)
      out.notes.push(`El acceso vence el ${day(d.expires_at)}`);
  } else if (ch === 'facebook')
    throw new Error(
      'Facebook: falta FACEBOOK_APP_ID / FACEBOOK_APP_SECRET en el servidor para leer los permisos',
    );
  // El límite de publicación solo se puede leer con el permiso de publicar.
  await graphGet(
    base,
    ch === 'facebook'
      ? `${acc.accountId}?fields=name`
      : `${acc.accountId}/content_publishing_limit?fields=quota_usage`,
    token,
    `${name} (cuenta)`,
  ).catch((e: Error & { code?: number }) => {
    if (e.code === 100)
      throw new AuthError(
        `${name}: el id de la cuenta no existe o la conexión no puede verla`,
      );
    throw e;
  });
  return out;
}

async function checkLinkedin(
  acc: ChannelSettings,
  s: Secret,
  app?: AppKeys,
): Promise<CheckResult> {
  const out: CheckResult = { missing: [], notes: [] };
  const token = need(s, 'token', 'LinkedIn');
  const org = /^urn:li:organization:/.test(acc.accountId ?? '');
  if (!org && !/^urn:li:person:/.test(acc.accountId ?? ''))
    throw new AuthError('LinkedIn: falta la página o el perfil que publica');
  if (!app)
    throw new Error(
      'LinkedIn: guarda el id y el secreto de la app para poder leer los permisos',
    );
  const r = await call('https://www.linkedin.com/oauth/v2/introspectToken', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: app.id,
      client_secret: app.secret,
      token,
    }).toString(),
  });
  failIfDown('LinkedIn', r);
  if (r.status >= 400)
    throw new AuthError(`LinkedIn (app): ${errText(r.body)}`);
  if (r.body.active !== true)
    throw new AuthError('LinkedIn: el token venció, vuelve a conectar');
  const scopes = txt(r.body.scope).split(/[\s,]+/);
  if (org && !scopes.includes('w_organization_social'))
    out.missing.push(
      'Aprobación de Community Management API (permiso w_organization_social)',
    );
  if (!org && !scopes.includes('w_member_social'))
    out.missing.push(
      'Producto «Share on LinkedIn» (permiso w_member_social) en la app',
    );
  if (!org)
    out.notes.push(
      'Publica en el perfil personal; LinkedIn no deja confirmar esas publicaciones',
    );
  if (Number(r.body.expires_at) > 0)
    out.notes.push(`El acceso vence el ${day(r.body.expires_at)}`);
  return out;
}

async function creatorInfo(accessToken: string): Promise<Json> {
  const r = await call(`${TIKTOK}/post/publish/creator_info/query/`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
    },
  });
  failIfDown('TikTok', r);
  const err = (r.body.error ?? {}) as Json;
  if (r.status >= 400 || (err.code && err.code !== 'ok'))
    throw new AuthError(`TikTok (cuenta): ${errText(err)}`);
  return (r.body.data ?? {}) as Json;
}

async function checkTiktok(
  acc: ChannelSettings,
  s: Secret,
  save: SaveSecret,
): Promise<CheckResult> {
  const out: CheckResult = { missing: [], notes: [] };
  const { accessToken, scopes } = await tiktokToken(s, save);
  if (acc.tiktokMode === 'inbox') {
    if (!scopes.includes('video.upload'))
      out.missing.push('Permiso de TikTok video.upload');
    out.notes.push(
      'El video llega como borrador: hay que publicarlo desde la app de TikTok',
    );
    return out;
  }
  if (!scopes.includes('video.publish')) {
    out.missing.push(
      'Permiso de TikTok video.publish: vuelve a conectar en modo directo',
    );
    return out;
  }
  const privacy = acc.privacy || 'SELF_ONLY';
  const options = ((await creatorInfo(accessToken)).privacy_level_options ??
    []) as string[];
  if (!options.includes(privacy))
    out.missing.push(
      `La cuenta no admite la privacidad ${privacy} (admite ${options.join(', ') || 'ninguna'})`,
    );
  if (privacy === 'SELF_ONLY')
    out.notes.push(
      'Solo tú verás los videos: para hacerlos públicos falta la auditoría de TikTok',
    );
  return out;
}

async function checkYoutube(
  acc: ChannelSettings,
  s: Secret,
): Promise<CheckResult> {
  const out: CheckResult = { missing: [], notes: [] };
  const { token, scopes } = await googleToken(s);
  const base = 'https://www.googleapis.com/auth/youtube';
  if (
    ![base, `${base}.upload`, `${base}.force-ssl`].some((x) =>
      scopes.includes(x),
    )
  )
    out.missing.push('Permiso de YouTube para subir videos (youtube.upload)');
  const r = await call(
    'https://www.googleapis.com/youtube/v3/channels?part=id&mine=true',
    { headers: { Authorization: `Bearer ${token}` } },
  );
  failIfDown('YouTube', r);
  if (r.status >= 400) throw new AuthError(`YouTube: ${errText(r.body)}`);
  const ids = ((r.body.items ?? []) as Json[]).map((i) => txt(i.id));
  if (!acc.accountId || !ids.includes(acc.accountId))
    out.missing.push('La conexión no es del canal configurado');
  if (acc.privacy && acc.privacy !== 'public')
    out.notes.push(`Los videos se suben con privacidad «${acc.privacy}»`);
  out.notes.push(
    'Google deja privados los videos de apps sin auditar: se sabrá con el primero',
  );
  return out;
}

export function checkConnection(
  ch: SocialChannel,
  acc: ChannelSettings,
  s: Secret,
  apps: Apps,
  save: SaveSecret,
): Promise<CheckResult> {
  switch (ch) {
    case 'facebook':
    case 'instagram':
      return checkMeta(ch, acc, s, apps.meta);
    case 'linkedin':
      return checkLinkedin(acc, s, apps.linkedin);
    case 'tiktok':
      return checkTiktok(acc, s, save);
    case 'youtube':
      return checkYoutube(acc, s);
  }
}

// ---------------------------------------------------------------- publicación

const plain = (s: string) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&#x27;/gi, "'")
    .replace(/&nbsp;|\u00a0/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .toLowerCase();

/** La guía está en la web si la página responde y trae su título. */
export async function verifyBlog(
  url: string,
  title: string,
): Promise<VerifyResult> {
  if (!url) return { state: 'unverifiable', detail: 'La guía no tiene URL' };
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok)
    return {
      state: 'processing',
      detail: `La guía todavía no responde (HTTP ${res.status})`,
    };
  if (!title || !plain(await res.text()).includes(plain(title)))
    return {
      state: 'processing',
      detail: 'La página abre, pero todavía no muestra la guía',
    };
  return { state: 'verified', detail: 'La guía está en la web' };
}

const visible = (url?: string): VerifyResult => ({
  state: 'verified',
  detail: 'La red confirma que está publicada',
  url: url || undefined,
});

async function verifyTiktok(
  id: string,
  acc: ChannelSettings,
  s: Secret,
  save: SaveSecret,
): Promise<VerifyResult> {
  const { accessToken } = await tiktokToken(s, save);
  const r = await call(`${TIKTOK}/post/publish/status/fetch/`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
    },
    body: JSON.stringify({ publish_id: id }),
  });
  failIfDown('TikTok', r);
  const err = (r.body.error ?? {}) as Json;
  if (r.status >= 400 || (err.code && err.code !== 'ok'))
    return { state: 'unverifiable', detail: `TikTok: ${errText(err)}` };
  const d = (r.body.data ?? {}) as Json;
  if (d.status === 'FAILED')
    return {
      state: 'rejected',
      detail: `TikTok rechazó el video: ${txt(d.fail_reason) || 'sin motivo'}`,
    };
  if (d.status === 'SEND_TO_USER_INBOX')
    return {
      state: 'limited',
      detail: 'Está en tu bandeja de TikTok: ábrela y publícalo',
    };
  if (d.status !== 'PUBLISH_COMPLETE')
    return { state: 'processing', detail: 'TikTok está procesando el video' };
  // int64: JSON.parse le cambiaría los últimos dígitos.
  const post = /"publicaly_available_post_id"\s*:\s*\[\s*"?(\d+)/.exec(
    r.text,
  )?.[1];
  if (post) {
    if (acc.tiktokMode === 'inbox') return visible();
    // El enlace necesita el usuario; sin él, la publicación sigue confirmada.
    const user = await creatorInfo(accessToken).then(
      (c) => txt(c.creator_username),
      () => '',
    );
    return visible(user && `https://www.tiktok.com/@${user}/video/${post}`);
  }
  if (
    acc.tiktokMode !== 'inbox' &&
    (acc.privacy || 'SELF_ONLY') === 'SELF_ONLY'
  )
    return {
      state: 'limited',
      detail: 'Publicada, pero solo tú la ves (falta la auditoría de TikTok)',
    };
  return { state: 'processing', detail: 'TikTok la está moderando' };
}

async function verifyYoutube(id: string, s: Secret): Promise<VerifyResult> {
  const { token } = await googleToken(s);
  const r = await call(
    `https://www.googleapis.com/youtube/v3/videos?part=status&id=${encodeURIComponent(id)}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  failIfDown('YouTube', r);
  if (r.status >= 400)
    return { state: 'unverifiable', detail: `YouTube: ${errText(r.body)}` };
  const st = ((r.body.items ?? []) as Json[])[0]?.status as Json | undefined;
  if (!st)
    return {
      state: 'processing',
      detail: 'YouTube todavía no muestra el video',
    };
  if (['rejected', 'failed', 'deleted'].includes(txt(st.uploadStatus)))
    return {
      state: 'rejected',
      detail: `YouTube descartó el video: ${txt(st.rejectionReason) || txt(st.failureReason) || txt(st.uploadStatus)}`,
    };
  if (st.uploadStatus !== 'processed')
    return { state: 'processing', detail: 'YouTube está procesando el video' };
  if (st.privacyStatus !== 'public')
    return {
      state: 'limited',
      detail:
        st.privacyStatus === 'unlisted'
          ? 'Publicada como no listada'
          : 'El video quedó privado: revisa la privacidad y la auditoría de la app de Google',
    };
  return visible();
}

/** Pregunta a la red por una publicación que ya aceptó. */
export async function verifyPost(
  ch: SocialChannel,
  id: string,
  acc: ChannelSettings,
  s: Secret,
  save: SaveSecret,
): Promise<VerifyResult> {
  switch (ch) {
    case 'facebook': {
      const b = await graphGet(
        GRAPH,
        `${id}?fields=is_published,permalink_url`,
        need(s, 'token', 'Facebook'),
        'Facebook (confirmar)',
      );
      return b.is_published === false
        ? { state: 'limited', detail: 'Facebook la tiene como no publicada' }
        : visible(txt(b.permalink_url));
    }
    case 'instagram': {
      const token = need(s, 'token', 'Instagram');
      const b = await graphGet(
        igBase(token),
        `${id}?fields=permalink`,
        token,
        'Instagram (confirmar)',
      );
      return b.permalink
        ? visible(txt(b.permalink))
        : { state: 'processing', detail: 'Instagram todavía no da el enlace' };
    }
    case 'linkedin': {
      const r = await call(
        `https://api.linkedin.com/rest/posts/${encodeURIComponent(id)}`,
        { headers: linkedinHeaders(s) },
      );
      failIfDown('LinkedIn', r);
      if (r.status === 404)
        return {
          state: 'processing',
          detail: 'LinkedIn todavía no muestra la publicación',
        };
      if (r.status >= 400)
        return {
          state: 'unverifiable',
          detail:
            'LinkedIn no deja leerla con este permiso: ábrela para comprobarla',
        };
      return r.body.lifecycleState === 'PUBLISHED'
        ? visible()
        : { state: 'processing', detail: 'LinkedIn la está procesando' };
    }
    case 'tiktok':
      return verifyTiktok(id, acc, s, save);
    case 'youtube':
      return verifyYoutube(id, s);
  }
}
