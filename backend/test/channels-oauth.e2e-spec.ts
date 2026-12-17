import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { MessengerAccount } from '../src/messenger-accounts/messenger-account.schema';
import { MetaGraphClient } from '../src/shared/meta-graph.client';
import { bearer, createApp, registerTenant, type Session } from './support/app';

/**
 * Alta de Páginas por Facebook Login (HU118/HU123), con Graph simulado:
 * callback → selector → solo se guardan las elegidas → suscripción al webhook →
 * la misma Página en otra empresa pide «Mover a esta empresa».
 */
describe('OAuth de Messenger de punta a punta (HU123, e2e)', () => {
  let app: NestExpressApplication;
  let a: Session;
  let b: Session;
  let accounts: Model<MessengerAccount>;
  let graphPost: jest.SpyInstance;
  const prev = {
    id: process.env.FACEBOOK_APP_ID,
    secret: process.env.FACEBOOK_APP_SECRET,
    front: process.env.FRONTEND_URL,
    api: process.env.PUBLIC_API_URL,
  };
  const http = () => request(app.getHttpServer());

  const PAGES = [
    {
      id: '61000000000001',
      name: 'Tienda Centro',
      access_token: 'PT-1',
      picture: { data: { url: 'https://x/1.png' } },
    },
    { id: '61000000000002', name: 'Tienda Norte', access_token: 'PT-2' },
  ];

  beforeAll(async () => {
    process.env.FACEBOOK_APP_ID = '800000000999';
    process.env.FACEBOOK_APP_SECRET = 'fb-secret-oauth';
    process.env.FRONTEND_URL = 'http://front.test';
    process.env.PUBLIC_API_URL = 'http://api.test';
    app = await createApp();
    a = await registerTenant(app, 'OAuth A');
    b = await registerTenant(app, 'OAuth B');
    accounts = app.get(getModelToken(MessengerAccount.name));
    const graph = app.get(MetaGraphClient);
    jest.spyOn(graph, 'get').mockImplementation((path: string) => {
      if (path === '/oauth/access_token')
        return Promise.resolve({
          access_token: 'USER-TOKEN',
          expires_in: 5_184_000,
        });
      if (path === '/me') return Promise.resolve({ id: 'fb-user-1' });
      if (path === '/me/accounts') return Promise.resolve({ data: PAGES });
      return Promise.resolve({ data: [] });
    });
    graphPost = jest.spyOn(graph, 'post').mockResolvedValue({ success: true });
  });

  afterAll(async () => {
    process.env.FACEBOOK_APP_ID = prev.id;
    process.env.FACEBOOK_APP_SECRET = prev.secret;
    process.env.FRONTEND_URL = prev.front;
    process.env.PUBLIC_API_URL = prev.api;
    await app.close();
  });

  /** Recorre start → callback y devuelve el id del paso pendiente. */
  const authorize = async (s: Session) => {
    const start = await http()
      .get('/messenger-accounts/oauth/start')
      .set(bearer(s))
      .expect(200);
    const state = new URL((start.body as { url: string }).url).searchParams.get(
      'state',
    )!;
    const cb = await http()
      .get('/messenger-accounts/oauth/callback')
      .query({ code: 'CODE', state })
      .expect(302);
    const to = new URL(cb.headers.location);
    expect(to.origin + to.pathname).toBe('http://front.test/settings');
    expect(to.searchParams.get('ms_oauth')).toBe('select');
    return to.searchParams.get('pending')!;
  };

  it('el callback con estado falso no conecta nada', async () => {
    const cb = await http()
      .get('/messenger-accounts/oauth/callback')
      .query({ code: 'CODE', state: 'falso.firma' })
      .expect(302);
    expect(new URL(cb.headers.location).searchParams.get('ms_oauth')).toBe(
      'error',
    );
  });

  it('solo se guarda y suscribe la Página elegida; otra empresa debe confirmar el traslado', async () => {
    const pending = await authorize(a);
    const list = await http()
      .get(`/messenger-accounts/oauth/pending/${pending}`)
      .set(bearer(a))
      .expect(200);
    const listed = JSON.stringify(list.body);
    expect(listed).toContain('Tienda Centro');
    expect(listed).toContain('Tienda Norte');
    expect(listed).not.toContain('PT-1'); // el token nunca sale al navegador

    // Otra empresa no puede usar el paso pendiente de A.
    await http()
      .post(`/messenger-accounts/oauth/pending/${pending}/connect`)
      .set(bearer(b))
      .send({ pageIds: [PAGES[0].id] })
      .expect((r) => expect(r.status).toBeGreaterThanOrEqual(400));

    await http()
      .post(`/messenger-accounts/oauth/pending/${pending}/connect`)
      .set(bearer(a))
      .send({ pageIds: [PAGES[0].id] })
      .expect(201);
    const saved = await accounts
      .find({ pageId: { $in: PAGES.map((p) => p.id) } })
      .exec();
    expect(saved.map((x) => x.pageId)).toEqual([PAGES[0].id]);
    expect(saved[0].pageAccessToken).toBe('PT-1');
    expect(graphPost).toHaveBeenCalledWith(
      `/${PAGES[0].id}/subscribed_apps`,
      expect.anything(),
    );

    // B autoriza la misma Página: sin confirmar → 409; con «Mover» pasa a B.
    const pendingB = await authorize(b);
    await http()
      .post(`/messenger-accounts/oauth/pending/${pendingB}/connect`)
      .set(bearer(b))
      .send({ pageIds: [PAGES[0].id] })
      .expect(409);
    await http()
      .post(`/messenger-accounts/oauth/pending/${pendingB}/connect`)
      .set(bearer(b))
      .send({ pageIds: [PAGES[0].id], move: true })
      .expect(201);
    const active = await accounts
      .find({ pageId: PAGES[0].id, active: { $ne: false } })
      .exec();
    expect(active).toHaveLength(1);
    expect(String(active[0].tenantId)).toBe(b.user.tenantId);
  });
});
