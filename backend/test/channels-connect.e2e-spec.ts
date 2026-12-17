import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { getModelToken } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { MessengerAccount } from '../src/messenger-accounts/messenger-account.schema';
import { InstagramAccount } from '../src/instagram-accounts/instagram-account.schema';
import { MessengerService } from '../src/messenger/messenger.service';
import { InstagramService } from '../src/instagram/instagram.service';
import { MetaGraphClient } from '../src/shared/meta-graph.client';
import { PushService } from '../src/push/push.service';
import { ChannelOAuthPendingService } from '../src/channel-health/channel-oauth-pending';
import { signMetaBody } from '../src/shared/meta-signature';
import { createApp, registerTenant, type Session } from './support/app';

const IG_SECRET = 'ig-secret-hu118';

describe('Conectar canales fácil (HU118, e2e)', () => {
  let app: NestExpressApplication;
  let a: Session;
  let b: Session;
  let ms: Model<MessengerAccount>;
  let ig: Model<InstagramAccount>;
  let pending: ChannelOAuthPendingService;
  const prev = process.env.INSTAGRAM_APP_SECRET;
  const http = () => request(app.getHttpServer());
  const auth = (s: Session) => ({ Authorization: `Bearer ${s.token}` });
  const page = (id: string, name: string) => ({
    id,
    name,
    accessToken: `TOKEN-${id}`,
  });

  beforeAll(async () => {
    process.env.INSTAGRAM_APP_SECRET = IG_SECRET;
    app = await createApp();
    a = await registerTenant(app, 'Empresa A');
    b = await registerTenant(app, 'Empresa B');
    ms = app.get(getModelToken(MessengerAccount.name));
    ig = app.get(getModelToken(InstagramAccount.name));
    pending = app.get(ChannelOAuthPendingService);
    jest
      .spyOn(app.get(MessengerService), 'subscribeWebhook')
      .mockResolvedValue({ success: true, message: 'ok' });
    jest
      .spyOn(app.get(InstagramService), 'subscribeWebhook')
      .mockResolvedValue({ success: true, message: 'ok' });
    jest.spyOn(app.get(PushService), 'sendToTenant').mockResolvedValue(0);
    jest
      .spyOn(app.get(MetaGraphClient), 'get')
      .mockResolvedValue({ name: 'Cliente' });
  });

  afterAll(async () => {
    process.env.INSTAGRAM_APP_SECRET = prev;
    await app.close();
  });

  it('C1: una empresa no puede dar de alta a mano ni ver el webhook de la app', async () => {
    await http()
      .post('/instagram-accounts')
      .set(auth(a))
      .send({ label: 'x', pageAccessToken: 'IGAA' })
      .expect(403);
    await http()
      .post('/messenger-accounts')
      .set(auth(a))
      .send({ label: 'x', pageAccessToken: 'EAAG' })
      .expect(403);
    await http()
      .get('/instagram-accounts/webhook-url')
      .set(auth(a))
      .expect(403);
    await http()
      .get('/messenger-accounts/webhook-url')
      .set(auth(a))
      .expect(403);
  });

  it('C2: tras Facebook Login se listan las Páginas y solo se conectan las marcadas', async () => {
    const id = await pending.create(a.user.tenantId as string, 'messenger', {
      pages: [page('p1', 'Tienda'), page('p2', 'Cheleros')],
      oauthUserId: 'fb-1',
    });
    const list = await http()
      .get(`/messenger-accounts/oauth/pending/${id}`)
      .set(auth(a))
      .expect(200);
    expect(JSON.stringify(list.body)).not.toContain('TOKEN-');
    expect(
      (list.body as { pages: { id: string }[] }).pages.map((p) => p.id),
    ).toEqual(['p1', 'p2']);

    // Otra empresa no puede usar el paso pendiente de A.
    await http()
      .get(`/messenger-accounts/oauth/pending/${id}`)
      .set(auth(b))
      .expect(404);

    await http()
      .post(`/messenger-accounts/oauth/pending/${id}/connect`)
      .set(auth(a))
      .send({ pageIds: ['p1'] })
      .expect(201);
    const rows = await ms
      .find({ tenantId: new Types.ObjectId(a.user.tenantId as string) })
      .exec();
    expect(rows.map((r) => r.pageId)).toEqual(['p1']);
    expect(rows[0].oauthUserId).toBe('fb-1');
    // El paso se consume.
    await http()
      .get(`/messenger-accounts/oauth/pending/${id}`)
      .set(auth(a))
      .expect(404);
  });

  it('C4: una Página activa en otra empresa pide confirmar y luego se mueve', async () => {
    const id = await pending.create(b.user.tenantId as string, 'messenger', {
      pages: [page('p1', 'Tienda')],
    });
    const list = await http()
      .get(`/messenger-accounts/oauth/pending/${id}`)
      .set(auth(b))
      .expect(200);
    expect(
      (list.body as { pages: { inOtherCompany: boolean }[] }).pages[0]
        .inOtherCompany,
    ).toBe(true);
    const conflict = await http()
      .post(`/messenger-accounts/oauth/pending/${id}/connect`)
      .set(auth(b))
      .send({ pageIds: ['p1'] })
      .expect(409);
    expect((conflict.body as { conflicts: unknown[] }).conflicts).toEqual([
      { id: 'p1', name: 'Tienda' },
    ]);

    await http()
      .post(`/messenger-accounts/oauth/pending/${id}/connect`)
      .set(auth(b))
      .send({ pageIds: ['p1'], move: true })
      .expect(201);
    const old = await ms
      .findOne({
        tenantId: new Types.ObjectId(a.user.tenantId as string),
        pageId: 'p1',
      })
      .exec();
    expect(old?.active).toBe(false);
    expect(old?.health).toBe('needs_reconnect');
    expect(old?.pageAccessToken).toBeUndefined();
    const moved = await ms
      .findOne({
        tenantId: new Types.ObjectId(b.user.tenantId as string),
        pageId: 'p1',
      })
      .exec();
    expect(moved?.active).toBe(true);
  });

  it('C4: Instagram en otra empresa se confirma con "Mover a esta empresa"', async () => {
    await ig.create({
      tenantId: new Types.ObjectId(a.user.tenantId as string),
      label: '@tienda',
      igBusinessAccountId: '1784100',
      pageAccessToken: 'IG-A',
      active: true,
    });
    const id = await pending.create(b.user.tenantId as string, 'instagram', {
      userId: '1784100',
      username: 'tienda',
      accessToken: 'IG-B',
      expiresIn: 5_184_000,
    });
    await http()
      .post(`/instagram-accounts/oauth/pending/${id}/confirm`)
      .set(auth(b))
      .expect(201);
    const all = await ig.find({ igBusinessAccountId: '1784100' }).exec();
    const byTenant = new Map(all.map((x) => [String(x.tenantId), x]));
    expect(byTenant.get(a.user.tenantId as string)?.active).toBe(false);
    expect(byTenant.get(b.user.tenantId as string)?.active).toBe(true);
    expect(byTenant.get(b.user.tenantId as string)?.pageAccessToken).toBe(
      'IG-B',
    );
  });

  it('C3/C5: el resumen muestra los canales y el asistente detecta el primer mensaje', async () => {
    const acc = await ig.findOne({
      tenantId: new Types.ObjectId(b.user.tenantId as string),
    });
    const since = new Date(Date.now() - 1000).toISOString();
    const q = `/channels/first-message?channel=instagram&accountId=${String(acc?._id)}&since=${since}`;
    expect((await http().get(q).set(auth(b)).expect(200)).body).toEqual({
      received: false,
    });

    const body = JSON.stringify({
      object: 'instagram',
      entry: [
        {
          id: '1784100',
          messaging: [
            {
              sender: { id: 'cliente-1' },
              recipient: { id: '1784100' },
              timestamp: Date.now(),
              message: { mid: 'm-hu118', text: 'hola' },
            },
          ],
        },
      ],
    });
    await http()
      .post('/ig/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Hub-Signature-256', signMetaBody(body, IG_SECRET))
      .send(body)
      .expect(200);

    let res: { received: boolean; conversationId?: string } = {
      received: false,
    };
    for (let i = 0; i < 40 && !res.received; i++) {
      await new Promise((r) => setTimeout(r, 50));
      res = (await http().get(q).set(auth(b)).expect(200)).body as typeof res;
    }
    expect(res.received).toBe(true);
    expect(res.conversationId).toBeTruthy();

    const overview = await http()
      .get('/channels/overview')
      .set(auth(b))
      .expect(200);
    const igRow = (
      overview.body as {
        channel: string;
        lastActivityAt: string | null;
        accounts: unknown[];
      }[]
    ).find((c) => c.channel === 'instagram');
    expect(igRow?.accounts).toHaveLength(1);
    expect(igRow?.lastActivityAt).toBeTruthy();
    expect(JSON.stringify(overview.body)).not.toMatch(/IG-B|pageAccessToken/);
  });
});
