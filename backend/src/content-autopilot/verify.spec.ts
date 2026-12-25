import type { ChannelSettings, SocialChannel } from './autopilot.schemas';
import { AuthError } from './publishers';
import { checkConnection, verifyBlog, verifyPost } from './verify';

const acc = (x: Partial<ChannelSettings> = {}): ChannelSettings => ({
  enabled: true,
  time: '12:00',
  ...x,
});
const apps = {
  meta: { id: 'app', secret: 'app-secreto' },
  linkedin: { id: 'li', secret: 'li-secreto' },
};
const TT = { clientKey: 'k', clientSecret: 's', refreshToken: 'R1' };
const YT = { clientId: 'c', clientSecret: 's', refreshToken: 'r' };
const ORG = 'urn:li:organization:5';

/** Respuestas por fragmento de URL; lo no previsto falla la prueba. */
let routes: Record<string, [unknown, number?]>;
let calls: { url: string; method: string }[];
const save = jest.fn(() => Promise.resolve());

beforeEach(() => {
  routes = {};
  calls = [];
  save.mockClear();
  global.fetch = jest.fn((u: string | URL, init?: RequestInit) => {
    const url = String(u);
    calls.push({ url, method: init?.method ?? 'GET' });
    const k = Object.keys(routes).find((x) => url.includes(x));
    if (!k) return Promise.reject(new Error(`sin respuesta para ${url}`));
    const [b, status = 200] = routes[k];
    return Promise.resolve(
      new Response(typeof b === 'string' ? b : JSON.stringify(b), { status }),
    );
  });
});

/** Endpoints que crean contenido: comprobar nunca debe tocarlos. */
const PUBLISHES =
  /\/(photos|feed|media|media_publish)(\?|$)|rest\/posts$|video\/init|\/upload\//;
afterEach(() => {
  expect(calls.filter((c) => PUBLISHES.test(c.url))).toEqual([]);
});

const check = (ch: SocialChannel, a: ChannelSettings, s: object) =>
  checkConnection(ch, a, s as Record<string, string>, apps, save);
const verify = (ch: SocialChannel, a: ChannelSettings, s: object, id = 'X1') =>
  verifyPost(ch, id, a, s as Record<string, string>, save);

describe('comprobar la conexión', () => {
  it('Facebook: lista con sus permisos; si falta uno lo nombra', async () => {
    routes['debug_token'] = [
      {
        data: {
          is_valid: true,
          scopes: ['pages_manage_posts', 'pages_read_engagement'],
          expires_at: 0,
        },
      },
    ];
    routes['/9?fields=name'] = [{ name: 'Maya' }];
    const a = acc({ accountId: '9' });
    expect(await check('facebook', a, { token: 'EAA' })).toEqual({
      missing: [],
      notes: [],
    });
    routes['debug_token'] = [
      { data: { is_valid: true, scopes: ['pages_read_engagement'] } },
    ];
    expect((await check('facebook', a, { token: 'EAA' })).missing).toEqual([
      'Permiso de Meta pages_manage_posts',
    ]);
    routes['debug_token'] = [{ data: { is_valid: false } }];
    await expect(check('facebook', a, { token: 'EAA' })).rejects.toBeInstanceOf(
      AuthError,
    );
  });

  it('Instagram: lee el límite de publicación, que exige el permiso', async () => {
    routes['debug_token'] = [
      {
        data: {
          is_valid: true,
          scopes: ['instagram_basic', 'instagram_content_publish'],
          expires_at: 1798761600,
        },
      },
    ];
    routes['content_publishing_limit'] = [{ data: [{ quota_usage: 0 }] }];
    const r = await check('instagram', acc({ accountId: '17' }), {
      token: 'EAA',
    });
    expect(r.missing).toEqual([]);
    expect(r.notes[0]).toContain('vence el 2027-01-01');
    routes['content_publishing_limit'] = [
      { error: { code: 10, message: 'sin permiso' } },
      400,
    ];
    await expect(
      check('instagram', acc({ accountId: '17' }), { token: 'EAA' }),
    ).rejects.toBeInstanceOf(AuthError);
  });

  it('LinkedIn: sin Community Management API lo dice; token vencido pide reconectar', async () => {
    routes['introspectToken'] = [{ active: true, scope: 'openid,profile' }];
    const r = await check('linkedin', acc({ accountId: ORG }), { token: 't' });
    expect(r.missing[0]).toContain('Community Management API');
    routes['introspectToken'] = [{ active: false }];
    await expect(
      check('linkedin', acc({ accountId: ORG }), { token: 't' }),
    ).rejects.toThrow('venció');
    routes['introspectToken'] = [{}, 503];
    const e: unknown = await check('linkedin', acc({ accountId: ORG }), {
      token: 't',
    }).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(Error);
    expect(e).not.toBeInstanceOf(AuthError);
  });

  it('TikTok: avisa del borrador, del permiso directo y de la auditoría', async () => {
    routes['/oauth/token/'] = [
      {
        access_token: 'A',
        refresh_token: 'R2',
        scope: 'user.info.basic,video.upload',
      },
    ];
    const inbox = await check('tiktok', acc({ tiktokMode: 'inbox' }), TT);
    expect(inbox.missing).toEqual([]);
    expect(inbox.notes[0]).toContain('borrador');
    expect(save).toHaveBeenCalledWith({ ...TT, refreshToken: 'R2' });
    const direct = acc({ tiktokMode: 'direct' });
    expect((await check('tiktok', direct, TT)).missing[0]).toContain(
      'video.publish',
    );
    routes['/oauth/token/'] = [{ access_token: 'A', scope: 'video.publish' }];
    routes['creator_info'] = [
      { data: { privacy_level_options: ['SELF_ONLY'] }, error: { code: 'ok' } },
    ];
    const r = await check('tiktok', direct, TT);
    expect(r.missing).toEqual([]);
    expect(r.notes[0]).toContain('auditoría');
    expect(
      (
        await check(
          'tiktok',
          acc({ tiktokMode: 'direct', privacy: 'PUBLIC_TO_EVERYONE' }),
          TT,
        )
      ).missing[0],
    ).toContain('PUBLIC_TO_EVERYONE');
  });

  it('YouTube: exige el permiso de subir y el canal configurado', async () => {
    routes['oauth2.googleapis'] = [
      {
        access_token: 'A',
        scope: 'https://www.googleapis.com/auth/youtube.readonly',
      },
    ];
    routes['/channels'] = [{ items: [{ id: 'UC-personal' }] }];
    const r = await check('youtube', acc({ accountId: 'UC1' }), YT);
    expect(r.missing).toHaveLength(2);
    routes['oauth2.googleapis'] = [
      {
        access_token: 'A',
        scope: 'https://www.googleapis.com/auth/youtube.upload',
      },
    ];
    routes['/channels'] = [{ items: [{ id: 'UC1' }] }];
    expect(
      (await check('youtube', acc({ accountId: 'UC1' }), YT)).missing,
    ).toEqual([]);
  });
});

describe('caídas pasajeras y datos sensibles', () => {
  it('si cae el servidor de tokens no es un problema de la conexión', async () => {
    routes['/oauth/token/'] = [{}, 503];
    routes['oauth2.googleapis'] = [{}, 429];
    for (const run of [
      () => check('tiktok', acc(), TT),
      () => check('youtube', acc({ accountId: 'UC1' }), YT),
      () => verify('tiktok', acc(), TT),
      () => verify('youtube', acc(), YT),
    ]) {
      const e: unknown = await run().catch((x: unknown) => x);
      expect(e).toBeInstanceOf(Error);
      expect(e).not.toBeInstanceOf(AuthError);
    }
  });

  it('un id equivocado es algo que falta; el token no aparece en el error', async () => {
    const token = 'EAA' + 'x'.repeat(60);
    routes['debug_token'] = [{ data: { is_valid: true, scopes: [] } }];
    routes['/9?fields=name'] = [
      { error: { code: 100, message: 'no existe' } },
      400,
    ];
    const a = acc({ accountId: '9' });
    await expect(check('facebook', a, { token })).rejects.toBeInstanceOf(
      AuthError,
    );
    routes['/9?fields=name'] = [
      { error: { code: 190, message: `Malformed access token ${token}` } },
      400,
    ];
    const e = (await check('facebook', a, { token }).catch(
      (x: unknown) => x,
    )) as Error;
    expect(e.message).toContain('[oculto]');
    expect(e.message).not.toContain('xxxx');
  });

  it('LinkedIn sin app guardada: no se pudo comprobar, no «falta»', async () => {
    const e: unknown = await checkConnection(
      'linkedin',
      acc({ accountId: ORG }),
      { token: 't' },
      {},
      save,
    ).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(Error);
    expect(e).not.toBeInstanceOf(AuthError);
  });
});

describe('confirmar la publicación', () => {
  it('blog: exige el título en la página, no solo que responda', async () => {
    routes['/guias/x'] = [
      '<h1>Ventas &amp; m&#225;s</h1><title>Cobrar &quot;ya&quot;</title>',
    ];
    const u = 'https://mayacrm.site/guias/x';
    expect((await verifyBlog(u, 'Cobrar "ya"')).state).toBe('verified');
    expect((await verifyBlog(u, 'Otra guía')).state).toBe('processing');
    routes['/guias/x'] = ['', 404];
    expect((await verifyBlog(u, 'Cobrar "ya"')).detail).toContain('404');
  });

  it('Facebook e Instagram: confirmada con el enlace que da la red', async () => {
    routes['is_published'] = [
      { is_published: true, permalink_url: 'https://fb/1' },
    ];
    routes['fields=permalink'] = [{ permalink: 'https://ig/1' }];
    expect(await verify('facebook', acc(), { token: 't' })).toMatchObject({
      state: 'verified',
      url: 'https://fb/1',
    });
    expect(await verify('instagram', acc(), { token: 't' })).toMatchObject({
      state: 'verified',
      url: 'https://ig/1',
    });
    routes['is_published'] = [{ is_published: false }];
    expect((await verify('facebook', acc(), { token: 't' })).state).toBe(
      'limited',
    );
  });

  it('LinkedIn: sin permiso de lectura no se puede confirmar; 404 se reintenta', async () => {
    const s = { token: 't' };
    routes['/rest/posts/'] = [{ lifecycleState: 'PUBLISHED' }];
    expect((await verify('linkedin', acc(), s)).state).toBe('verified');
    routes['/rest/posts/'] = [{ message: 'no' }, 403];
    expect((await verify('linkedin', acc(), s)).state).toBe('unverifiable');
    routes['/rest/posts/'] = [{}, 404];
    expect((await verify('linkedin', acc(), s)).state).toBe('processing');
  });

  it('TikTok: procesando, bandeja, rechazado, moderación y publicado', async () => {
    routes['/oauth/token/'] = [{ access_token: 'A' }];
    routes['creator_info'] = [{ data: { creator_username: 'mayacrmperu' } }];
    const pub = acc({ tiktokMode: 'direct', privacy: 'PUBLIC_TO_EVERYONE' });
    const st = async (data: unknown, a = pub) => {
      routes['status/fetch'] = [
        typeof data === 'string' ? data : { data, error: { code: 'ok' } },
      ];
      return verify('tiktok', a, TT);
    };
    expect((await st({ status: 'PROCESSING_UPLOAD' })).state).toBe(
      'processing',
    );
    expect((await st({ status: 'SEND_TO_USER_INBOX' })).detail).toContain(
      'bandeja',
    );
    expect(
      await st({ status: 'FAILED', fail_reason: 'duration_check' }),
    ).toMatchObject({
      state: 'rejected',
      detail: expect.stringContaining('duration_check'),
    });
    expect((await st({ status: 'PUBLISH_COMPLETE' })).state).toBe('processing');
    expect(
      (await st({ status: 'PUBLISH_COMPLETE' }, acc({ tiktokMode: 'direct' })))
        .state,
    ).toBe('limited');
    // El id de 19 dígitos llega entero al enlace.
    expect(
      await st(
        '{"data":{"status":"PUBLISH_COMPLETE","publicaly_available_post_id":[7722156779266590729]},"error":{"code":"ok"}}',
      ),
    ).toMatchObject({
      state: 'verified',
      url: 'https://www.tiktok.com/@mayacrmperu/video/7722156779266590729',
    });
  });

  it('YouTube: procesando, descartado, privado y público', async () => {
    routes['oauth2.googleapis'] = [{ access_token: 'A' }];
    const st = async (status?: object) => {
      routes['/videos?part=status'] = [{ items: status ? [{ status }] : [] }];
      return verify('youtube', acc(), YT);
    };
    expect((await st()).state).toBe('processing');
    expect((await st({ uploadStatus: 'uploaded' })).state).toBe('processing');
    expect(
      await st({ uploadStatus: 'rejected', rejectionReason: 'duplicate' }),
    ).toMatchObject({
      state: 'rejected',
      detail: expect.stringContaining('duplicate'),
    });
    expect(
      (await st({ uploadStatus: 'processed', privacyStatus: 'private' }))
        .detail,
    ).toContain('privado');
    expect(
      (await st({ uploadStatus: 'processed', privacyStatus: 'public' })).state,
    ).toBe('verified');
  });
});
