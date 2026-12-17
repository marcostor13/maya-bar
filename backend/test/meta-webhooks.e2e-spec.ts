import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { getModelToken } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { InstagramAccount } from '../src/instagram-accounts/instagram-account.schema';
import { MessengerAccount } from '../src/messenger-accounts/messenger-account.schema';
import { Message } from '../src/conversations/message.schema';
import { Conversation } from '../src/conversations/conversation.schema';
import { MetaGraphClient } from '../src/shared/meta-graph.client';
import { PushService } from '../src/push/push.service';
import { signMetaBody } from '../src/shared/meta-signature';
import { createApp, registerTenant, type Session } from './support/app';

const IG_SECRET = 'ig-secret-e2e';
const IG_USER = '17841400000000001';
const FB_SECRET = 'fb-secret-e2e';
const FB_APP_ID = '999000111';
const PAGE_ID = '55500011122';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('Webhooks firmados de Instagram (HU115, e2e)', () => {
  let app: NestExpressApplication;
  let owner: Session;
  let messages: Model<Message>;
  let conversations: Model<Conversation>;
  const prev = process.env.INSTAGRAM_APP_SECRET;
  const http = () => request(app.getHttpServer());

  const post = (payload: object, secret: string | null = IG_SECRET) => {
    const body = JSON.stringify(payload);
    const r = http()
      .post('/ig/webhook')
      .set('Content-Type', 'application/json');
    if (secret) r.set('X-Hub-Signature-256', signMetaBody(body, secret));
    return r.send(body);
  };
  const dm = (sender: string, mid: string, text: string) => ({
    sender: { id: sender },
    recipient: { id: IG_USER },
    timestamp: Date.now(),
    message: { mid, text },
  });

  const countFor = async (contact: string) => {
    const conv = await conversations
      .findOne({
        tenantId: new Types.ObjectId(owner.user.tenantId as string),
        contact,
      })
      .lean()
      .exec();
    return conv ? messages.countDocuments({ conversationId: conv._id }) : 0;
  };
  const settle = async (contact: string, n: number) => {
    for (let i = 0; i < 60; i++) {
      if ((await countFor(contact)) >= n) return;
      await wait(30);
    }
  };

  const prevFb = process.env.FACEBOOK_APP_SECRET;
  const prevFbId = process.env.FACEBOOK_APP_ID;
  const postMs = (payload: object) => {
    const body = JSON.stringify(payload);
    return http()
      .post('/messenger/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Hub-Signature-256', signMetaBody(body, FB_SECRET))
      .send(body);
  };

  beforeAll(async () => {
    process.env.INSTAGRAM_APP_SECRET = IG_SECRET;
    process.env.FACEBOOK_APP_SECRET = FB_SECRET;
    process.env.FACEBOOK_APP_ID = FB_APP_ID;
    app = await createApp();
    owner = await registerTenant(app, 'Tienda IG');
    messages = app.get(getModelToken(Message.name));
    conversations = app.get(getModelToken(Conversation.name));
    const accounts: Model<InstagramAccount> = app.get(
      getModelToken(InstagramAccount.name),
    );
    await accounts.create({
      tenantId: new Types.ObjectId(owner.user.tenantId as string),
      label: 'IG tienda',
      igBusinessAccountId: IG_USER,
      pageAccessToken: 'IG-TOKEN',
      active: true,
    });
    const pages: Model<MessengerAccount> = app.get(
      getModelToken(MessengerAccount.name),
    );
    await pages.create({
      tenantId: new Types.ObjectId(owner.user.tenantId as string),
      label: 'Página tienda',
      pageId: PAGE_ID,
      pageAccessToken: 'PAGE-TOKEN',
      active: true,
    });
    jest
      .spyOn(app.get(PushService), 'sendToTenant')
      .mockResolvedValue(undefined as never);
    jest
      .spyOn(app.get(MetaGraphClient), 'get')
      .mockResolvedValue({ name: 'Cliente IG' });
  });

  afterAll(async () => {
    process.env.INSTAGRAM_APP_SECRET = prev;
    process.env.FACEBOOK_APP_SECRET = prevFb;
    process.env.FACEBOOK_APP_ID = prevFbId;
    await app.close();
  });

  it('Messenger: lote firmado, eco propio ignorado y eco ajeno archivado como humano', async () => {
    const ms = (sender: string, mid: string, text: string) => ({
      sender: { id: sender },
      recipient: { id: PAGE_ID },
      timestamp: Date.now(),
      message: { mid, text },
    });
    await postMs({
      object: 'page',
      entry: [
        {
          id: PAGE_ID,
          messaging: [ms('psid-1', 'pm1', 'hola'), ms('psid-2', 'pm2', 'hola')],
        },
      ],
    }).expect(200);
    await settle('psid-2', 1);
    expect(await countFor('psid-1')).toBe(1);

    const echo = (mid: string, appId: string) => ({
      sender: { id: PAGE_ID },
      recipient: { id: 'psid-1' },
      timestamp: Date.now(),
      message: { mid, text: `eco ${mid}`, is_echo: true, app_id: appId },
    });
    await postMs({
      object: 'page',
      entry: [{ id: PAGE_ID, messaging: [echo('pe1', FB_APP_ID)] }],
    }).expect(200);
    await postMs({
      object: 'page',
      entry: [{ id: PAGE_ID, messaging: [echo('pe2', '263902037430900')] }],
    }).expect(200);
    await settle('psid-1', 2);
    await wait(150);
    const conv = await conversations
      .findOne({ channel: 'messenger', contact: 'psid-1' })
      .lean()
      .exec();
    const rows = await messages
      .find({ conversationId: conv?._id })
      .sort({ at: 1 })
      .lean()
      .exec();
    expect(rows.map((m) => m.externalId)).toEqual(['pm1', 'pe2']);
    expect(rows[1]).toMatchObject({ direction: 'out', author: 'human' });
    expect(conv?.autoReply).toBe(false);
  });

  it('Messenger: sin firma responde 401', async () => {
    await http()
      .post('/messenger/webhook')
      .send({ object: 'page', entry: [] })
      .expect(401);
  });

  it('C1: sin firma o con otra firma responde 401 y no guarda nada', async () => {
    const payload = {
      object: 'instagram',
      entry: [{ id: IG_USER, messaging: [dm('u-falso', 'mf1', 'hola')] }],
    };
    await post(payload, null).expect(401);
    await post(payload, 'otro-secreto').expect(401);
    await wait(150);
    expect(await countFor('u-falso')).toBe(0);
  });

  it('C2/C4: un lote firmado con 2 entradas y 3 mensajes guarda los 3', async () => {
    await post({
      object: 'instagram',
      entry: [
        {
          id: IG_USER,
          messaging: [dm('u1', 'm1', 'hola'), dm('u2', 'm2', 'precio')],
        },
        { id: IG_USER, messaging: [dm('u3', 'm3', 'info')] },
      ],
    }).expect(200);
    await settle('u3', 1);
    expect(await countFor('u1')).toBe(1);
    expect(await countFor('u2')).toBe(1);
    expect(await countFor('u3')).toBe(1);
  });

  it('C5: el mismo mid dos veces queda una sola vez', async () => {
    const payload = {
      object: 'instagram',
      entry: [{ id: IG_USER, messaging: [dm('u4', 'm-rep', 'repetido')] }],
    };
    await post(payload).expect(200);
    await settle('u4', 1);
    await post(payload).expect(200);
    await wait(300);
    expect(await countFor('u4')).toBe(1);
  });
});
