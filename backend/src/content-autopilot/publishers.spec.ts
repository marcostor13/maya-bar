import type { ChannelSettings, Derivatives } from './autopilot.schemas';
import {
  AuthError,
  escapeLinkedin,
  fetchMetrics,
  publishFacebook,
  publishInstagram,
  publishLinkedin,
  publishTiktok,
  publishYoutube,
  timing,
  type PublishInput,
} from './publishers';

const d: Derivatives = {
  linkedin: 'Post (con paréntesis) para LinkedIn',
  facebook: 'Post de Facebook',
  instagram: 'Texto del carrusel',
  hashtags: ['ventas', 'whatsapp'],
  slides: [],
  videoTitle: 'Video',
  videoDescription: 'Descripción',
};
const input: PublishInput = {
  title: 'Guía',
  derivatives: d,
  url: 'https://mayacrm.site/guias/x?utm_source=red',
  feed: ['https://s3/a.jpg', 'https://s3/b.jpg'],
  video: 'https://s3/v.mp4',
};
const acc = (x: Partial<ChannelSettings> = {}): ChannelSettings => ({
  enabled: true,
  time: '12:00',
  ...x,
});

type Call = { url: string; init?: RequestInit };
let calls: Call[];
let replies: ((c: Call) => Response | undefined)[];

const json = (
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });

beforeEach(() => {
  calls = [];
  replies = [];
  timing.pollMs = 0;
  global.fetch = jest.fn((url: string | URL, init?: RequestInit) => {
    const c = { url: String(url), init };
    calls.push(c);
    for (const r of replies) {
      const res = r(c);
      if (res) return Promise.resolve(res);
    }
    return Promise.resolve(
      json({ error: { message: `sin respuesta para ${c.url}` } }, 500),
    );
  });
});

const body = (c: Call) =>
  JSON.parse(c.init?.body as string) as Record<string, unknown>;

describe('publicadores (HU132–HU134)', () => {
  it('Facebook: sube las láminas sin publicar y las adjunta al post', async () => {
    let n = 0;
    replies.push((c) =>
      c.url.endsWith('/photos')
        ? json({ id: `p${++n}` })
        : c.url.endsWith('/feed')
          ? json({ id: '9_1' })
          : undefined,
    );
    const r = await publishFacebook(input, acc({ accountId: '9' }), {
      token: 't',
    });
    expect(r).toEqual({
      externalId: '9_1',
      url: 'https://www.facebook.com/9_1',
    });
    expect(body(calls[0])).toMatchObject({
      url: 'https://s3/a.jpg',
      published: false,
    });
    expect(body(calls[2])).toMatchObject({
      message: 'Post de Facebook',
      attached_media: [{ media_fbid: 'p1' }, { media_fbid: 'p2' }],
    });
  });

  it('Facebook: token vencido es AuthError (no se reintenta)', async () => {
    replies.push(() =>
      json({ error: { code: 190, message: 'Session expired' } }, 400),
    );
    await expect(
      publishFacebook(input, acc({ accountId: '9' }), { token: 't' }),
    ).rejects.toBeInstanceOf(AuthError);
  });

  it('Instagram: carrusel con hashtags, espera FINISHED y publica', async () => {
    let n = 0;
    replies.push((c) => {
      if (c.url.includes('/media_publish')) return json({ id: 'M1' });
      if (c.url.includes('fields=status_code'))
        return json({ status_code: 'FINISHED' });
      if (c.url.includes('fields=permalink'))
        return json({ permalink: 'https://instagram.com/p/x' });
      if (c.url.endsWith('/media')) return json({ id: `c${++n}` });
      return undefined;
    });
    const r = await publishInstagram(input, acc({ accountId: '17' }), {
      token: 'EAA',
    });
    expect(r).toEqual({ externalId: 'M1', url: 'https://instagram.com/p/x' });
    expect(calls[0].url).toContain('graph.facebook.com');
    const carousel = body(calls[2]);
    expect(carousel).toMatchObject({
      media_type: 'CAROUSEL',
      children: 'c1,c2',
    });
    expect(String(carousel.caption)).toContain('#ventas #whatsapp');
  });

  it('Instagram: con token de Instagram Login usa graph.instagram.com', async () => {
    replies.push(() => json({ error: { code: 190, message: 'x' } }, 400));
    await expect(
      publishInstagram(input, acc({ accountId: '17' }), { token: 'IGQ' }),
    ).rejects.toBeInstanceOf(AuthError);
    expect(calls[0].url).toContain('graph.instagram.com');
  });

  it('LinkedIn: escapa los caracteres reservados y devuelve el URN', async () => {
    replies.push(() => json({}, 201, { 'x-restli-id': 'urn:li:share:1' }));
    const r = await publishLinkedin(
      input,
      acc({ accountId: 'urn:li:organization:5' }),
      { token: 't' },
    );
    expect(r.url).toBe('https://www.linkedin.com/feed/update/urn:li:share:1');
    const b = body(calls[0]);
    expect(b.commentary).toBe('Post \\(con paréntesis\\) para LinkedIn');
    expect(b.author).toBe('urn:li:organization:5');
    expect(escapeLinkedin('#tag')).toBe('\\#tag');
  });

  it('LinkedIn: sin URN válido no llama a la API', async () => {
    await expect(
      publishLinkedin(input, acc({ accountId: '5' }), { token: 't' }),
    ).rejects.toBeInstanceOf(AuthError);
    expect(calls).toHaveLength(0);
  });

  it('TikTok: renueva el token, guarda el refresh token nuevo y sube el video', async () => {
    replies.push((c) => {
      if (c.url.includes('/oauth/token/'))
        return json({ access_token: 'A', refresh_token: 'R2' });
      if (c.url === 'https://s3/v.mp4')
        return new Response(new Uint8Array([1, 2, 3]));
      if (c.url.includes('/inbox/video/init/'))
        return json({
          data: { publish_id: 'pub1', upload_url: 'https://up/1' },
          error: { code: 'ok' },
        });
      if (c.url === 'https://up/1') return new Response(null, { status: 201 });
      return undefined;
    });
    const save = jest.fn(() => Promise.resolve());
    const r = await publishTiktok(
      input,
      acc({ tiktokMode: 'inbox' }),
      { clientKey: 'k', clientSecret: 's', refreshToken: 'R1' },
      save,
    );
    expect(r.externalId).toBe('pub1');
    expect(save).toHaveBeenCalledWith({
      clientKey: 'k',
      clientSecret: 's',
      refreshToken: 'R2',
    });
    const put = calls.find((c) => c.url === 'https://up/1')!;
    expect((put.init?.headers as Record<string, string>)['Content-Range']).toBe(
      'bytes 0-2/3',
    );
  });

  it('TikTok: si la subida falla, el refresh token nuevo ya quedó guardado', async () => {
    replies.push((c) => {
      if (c.url.includes('/oauth/token/'))
        return json({ access_token: 'A', refresh_token: 'R2' });
      if (c.url === 'https://s3/v.mp4')
        return new Response(new Uint8Array([1]));
      return undefined;
    });
    const save = jest.fn(() => Promise.resolve());
    await expect(
      publishTiktok(
        input,
        acc({ tiktokMode: 'inbox' }),
        { clientKey: 'k', clientSecret: 's', refreshToken: 'R1' },
        save,
      ),
    ).rejects.toThrow('TikTok');
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ refreshToken: 'R2' }),
    );
  });

  it('Instagram: si el reel falla, el carrusel sale y se avisa', async () => {
    replies.push((c) => {
      if (c.url.includes('fields=permalink'))
        return json({ permalink: 'https://instagram.com/p/x' });
      if (c.url.includes('status_code'))
        return json({ status_code: 'FINISHED' });
      if (c.init?.method === 'POST' && body(c).media_type === 'REELS')
        return json({ error: { code: 1, message: 'video no admitido' } }, 400);
      return json({ id: 'M1' });
    });
    const r = await publishInstagram(
      input,
      acc({ accountId: '17', reel: true }),
      { token: 'EAA' },
    );
    expect(r.externalId).toBe('M1');
    expect(r.warning).toContain('video no admitido');
  });

  it('YouTube: nunca sube a un canal distinto del configurado', async () => {
    replies.push((c) => {
      if (c.url.includes('oauth2')) return json({ access_token: 'A' });
      if (c.url.includes('/channels'))
        return json({ items: [{ id: 'UC-personal' }] });
      return undefined;
    });
    await expect(
      publishYoutube(input, acc({ accountId: 'UCa9OOjh50eWNtyVSe7F3_8Q' }), {
        clientId: 'c',
        clientSecret: 's',
        refreshToken: 'r',
      }),
    ).rejects.toThrow('no es del canal');
    expect(calls.some((c) => c.url.includes('/upload/'))).toBe(false);
  });

  it('YouTube: subida reanudable con #Shorts', async () => {
    replies.push((c) => {
      if (c.url.includes('oauth2')) return json({ access_token: 'A' });
      if (c.url.includes('/channels')) return json({ items: [{ id: 'UC1' }] });
      if (c.url === 'https://s3/v.mp4')
        return new Response(new Uint8Array([1]));
      if (c.url.includes('uploadType=resumable'))
        return json({}, 200, { location: 'https://up/yt' });
      if (c.url === 'https://up/yt') return json({ id: 'vid1' });
      return undefined;
    });
    const r = await publishYoutube(input, acc({ accountId: 'UC1' }), {
      clientId: 'c',
      clientSecret: 's',
      refreshToken: 'r',
    });
    expect(r).toEqual({
      externalId: 'vid1',
      url: 'https://www.youtube.com/shorts/vid1',
    });
    const meta = body(calls.find((c) => c.url.includes('resumable'))!);
    expect((meta.snippet as Record<string, string>).title).toBe(
      'Video #Shorts',
    );
  });

  it('métricas de Facebook e Instagram', async () => {
    replies.push((c) =>
      c.url.includes('reactions')
        ? json({
            reactions: { summary: { total_count: 4 } },
            comments: { summary: { total_count: 2 } },
            shares: { count: 1 },
          })
        : json({ like_count: 7, comments_count: 3 }),
    );
    expect(
      await fetchMetrics('facebook', '9_1', acc(), { token: 't' }),
    ).toEqual({ likes: 4, comments: 2, shares: 1 });
    expect(
      await fetchMetrics('instagram', 'M1', acc(), { token: 't' }),
    ).toEqual({ likes: 7, comments: 3 });
  });
});
