import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { getModelToken } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { InstagramAccount } from '../src/instagram-accounts/instagram-account.schema';
import { MessengerAccount } from '../src/messenger-accounts/messenger-account.schema';
import { Message } from '../src/conversations/message.schema';
import { Conversation } from '../src/conversations/conversation.schema';
import { Customer } from '../src/customers/customer.schema';
import { MetaGraphClient } from '../src/shared/meta-graph.client';
import { PushService } from '../src/push/push.service';
import { signMetaBody } from '../src/shared/meta-signature';
import { bearer, createApp, registerTenant, type Session } from './support/app';

const IG_SECRET = 'ig-secret-119';
const FB_SECRET = 'fb-secret-119';
const IG_USER = '17841400000119001';
const PAGE_ID = '55500011999';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('Bandeja completa de Instagram y Messenger (HU119, e2e)', () => {
  let app: NestExpressApplication;
  let owner: Session;
  let messages: Model<Message>;
  let conversations: Model<Conversation>;
  let customers: Model<Customer>;
  let graphPost: jest.SpyInstance;
  const prev = {
    ig: process.env.INSTAGRAM_APP_SECRET,
    fb: process.env.FACEBOOK_APP_SECRET,
  };
  const http = () => request(app.getHttpServer());
  const tid = () => new Types.ObjectId(owner.user.tenantId as string);

  const signed = (path: string, secret: string, payload: object) => {
    const body = JSON.stringify(payload);
    return http()
      .post(path)
      .set('Content-Type', 'application/json')
      .set('X-Hub-Signature-256', signMetaBody(body, secret))
      .send(body)
      .expect(200);
  };
  const ig = (events: object[]) =>
    signed('/ig/webhook', IG_SECRET, {
      object: 'instagram',
      entry: [{ id: IG_USER, messaging: events }],
    });
  const ms = (events: object[]) =>
    signed('/messenger/webhook', FB_SECRET, {
      object: 'page',
      entry: [{ id: PAGE_ID, messaging: events }],
    });
  const igIn = (from: string, message: object, ts = Date.now()) => ({
    sender: { id: from },
    recipient: { id: IG_USER },
    timestamp: ts,
    message,
  });

  const convOf = (contact: string) =>
    conversations.findOne({ tenantId: tid(), contact }).exec();
  const until = async <T>(fn: () => Promise<T>, ok: (v: T) => boolean) => {
    let v = await fn();
    for (let i = 0; i < 80 && !ok(v); i++) {
      await wait(30);
      v = await fn();
    }
    return v;
  };
  const msgsOf = async (contact: string): Promise<Message[]> => {
    const conv = await convOf(contact);
    return conv
      ? messages.find({ conversationId: conv._id }).sort({ at: 1 }).exec()
      : [];
  };

  beforeAll(async () => {
    process.env.INSTAGRAM_APP_SECRET = IG_SECRET;
    process.env.FACEBOOK_APP_SECRET = FB_SECRET;
    app = await createApp();
    owner = await registerTenant(app, 'Tienda HU119');
    messages = app.get(getModelToken(Message.name));
    conversations = app.get(getModelToken(Conversation.name));
    customers = app.get(getModelToken(Customer.name));
    const igAccounts: Model<InstagramAccount> = app.get(
      getModelToken(InstagramAccount.name),
    );
    await igAccounts.create({
      tenantId: tid(),
      label: 'IG',
      igBusinessAccountId: IG_USER,
      pageAccessToken: 'IG-TOKEN',
      active: true,
    });
    const pages: Model<MessengerAccount> = app.get(
      getModelToken(MessengerAccount.name),
    );
    await pages.create({
      tenantId: tid(),
      label: 'Página',
      pageId: PAGE_ID,
      pageAccessToken: 'PAGE-TOKEN',
      active: true,
    });
    jest
      .spyOn(app.get(PushService), 'sendToTenant')
      .mockResolvedValue(undefined as never);
    jest
      .spyOn(app.get(MetaGraphClient), 'get')
      .mockResolvedValue({ name: 'Ana IG' });
    let n = 0;
    graphPost = jest
      .spyOn(app.get(MetaGraphClient), 'post')
      .mockImplementation(() =>
        Promise.resolve({ message_id: `m_out_${++n}` }),
      );
  });

  afterAll(async () => {
    process.env.INSTAGRAM_APP_SECRET = prev.ig;
    process.env.FACEBOOK_APP_SECRET = prev.fb;
    await app.close();
  });

  it('C5/C4/C6: primer mensaje crea el contacto, se responde, el eco no se duplica y llegan leído y reacción', async () => {
    await ig([
      igIn('igsid-1', {
        mid: 'in1',
        text: 'me encantó',
        reply_to: { story: { url: 'https://cdn.ig/story1.jpg', id: 's1' } },
      }),
    ]);
    const conv = await until(
      () => convOf('igsid-1'),
      (c) => !!c?.customerId,
    );
    expect(conv?.customerId).toBeDefined();
    const first = (await msgsOf('igsid-1'))[0];
    expect(first.context).toEqual({
      kind: 'story_reply',
      url: 'https://cdn.ig/story1.jpg',
    });

    // Segundo mensaje: el contacto no se duplica.
    await ig([igIn('igsid-1', { mid: 'in2', text: 'precio?' })]);
    await until(
      () => msgsOf('igsid-1'),
      (m) => m.length >= 2,
    );
    expect(
      await customers.countDocuments({
        tenantId: tid(),
        'customFields.instagramId': 'igsid-1',
      }),
    ).toBe(1);

    // Respuesta desde la Bandeja: se guarda el message_id de Instagram.
    const sent = await http()
      .post(`/conversations/${String(conv!._id)}/messages`)
      .set(bearer(owner))
      .send({ text: 'Cuesta 50' })
      .expect(201);
    const sentId = String((sent.body as { _id: string })._id);
    const out = await until(
      () => messages.findById(sentId).exec(),
      (m) => !!m?.externalId,
    );
    expect(out?.externalId).toMatch(/^m_out_/);
    expect(graphPost).toHaveBeenCalled();

    // El eco de ese mismo mensaje no se archiva otra vez.
    await ig([
      {
        sender: { id: IG_USER },
        recipient: { id: 'igsid-1' },
        timestamp: Date.now(),
        message: { mid: out!.externalId, text: 'Cuesta 50', is_echo: true },
      },
    ]);
    await wait(150);
    // Sin contar el aviso de sistema "tomó la conversación".
    const chat = (await msgsOf('igsid-1')).filter((m) => m.author !== 'system');
    expect(chat.map((m) => m.externalId)).toEqual([
      'in1',
      'in2',
      out!.externalId,
    ]);

    // Leído y reacción.
    await ig([
      {
        sender: { id: 'igsid-1' },
        recipient: { id: IG_USER },
        timestamp: Date.now(),
        read: { mid: out!.externalId },
      },
      {
        sender: { id: 'igsid-1' },
        recipient: { id: IG_USER },
        timestamp: Date.now(),
        reaction: { mid: out!.externalId, action: 'react', emoji: '😍' },
      },
    ]);
    const read = await until(
      () => messages.findById(sentId).exec(),
      (m) => m?.status === 'read' && m?.reaction === '😍',
    );
    expect(read?.status).toBe('read');
    expect(read?.reaction).toBe('😍');

    await ig([
      {
        sender: { id: 'igsid-1' },
        recipient: { id: IG_USER },
        timestamp: Date.now(),
        reaction: { mid: out!.externalId, action: 'unreact' },
      },
    ]);
    const unreacted = await until(
      () => messages.findById(sentId).exec(),
      (m) => !m?.reaction,
    );
    expect(unreacted?.reaction).toBeUndefined();
  });

  it('C2: el eco de un mensaje enviado desde la app de Instagram se archiva como humano y aparta al agente', async () => {
    await ig([igIn('igsid-2', { mid: 'in20', text: 'hola' })]);
    const conv = await until(
      () => convOf('igsid-2'),
      (c) => !!c,
    );
    await conversations.updateOne({ _id: conv!._id }, { autoReply: true });
    await ig([
      {
        sender: { id: IG_USER },
        recipient: { id: 'igsid-2' },
        timestamp: Date.now(),
        message: {
          mid: 'native-1',
          text: 'te escribo desde el celular',
          is_echo: true,
        },
      },
    ]);
    const msgs = await until(
      () => msgsOf('igsid-2'),
      (m) => m.length >= 2,
    );
    const echo = msgs.find((m) => m.externalId === 'native-1');
    expect(echo?.direction).toBe('out');
    expect(echo?.author).toBe('human');
    expect((await convOf('igsid-2'))?.autoReply).toBe(false);
  });

  it('C1: fuera de la ventana de 24 h el envío a Instagram se bloquea con 409', async () => {
    const old = Date.now() - 25 * 3600_000;
    await ig([igIn('igsid-3', { mid: 'in30', text: 'hola' }, old)]);
    const conv = await until(
      () => convOf('igsid-3'),
      (c) => !!c,
    );
    const win = await http()
      .get(`/conversations/${String(conv!._id)}/window`)
      .set(bearer(owner))
      .expect(200);
    expect(win.body).toMatchObject({ applies: true, open: false });
    const res = await http()
      .post(`/conversations/${String(conv!._id)}/messages`)
      .set(bearer(owner))
      .send({ text: 'hola de nuevo' })
      .expect(409);
    expect((res.body as { message: string }).message).toContain('Instagram');
  });

  it('C3: Messenger marca entregado y leído', async () => {
    await ms([
      {
        sender: { id: 'psid-9' },
        recipient: { id: PAGE_ID },
        timestamp: Date.now(),
        message: { mid: 'pin1', text: 'hola' },
      },
    ]);
    const conv = await until(
      () => convOf('psid-9'),
      (c) => !!c,
    );
    const sent = await http()
      .post(`/conversations/${String(conv!._id)}/messages`)
      .set(bearer(owner))
      .send({ text: 'buenas' })
      .expect(201);
    const id = String((sent.body as { _id: string })._id);
    const out = await until(
      () => messages.findById(id).exec(),
      (m) => !!m?.externalId,
    );
    await ms([
      {
        sender: { id: 'psid-9' },
        recipient: { id: PAGE_ID },
        timestamp: Date.now(),
        delivery: { mids: [out!.externalId], watermark: Date.now() },
      },
    ]);
    expect(
      (
        await until(
          () => messages.findById(id).exec(),
          (m) => m?.status === 'delivered',
        )
      )?.status,
    ).toBe('delivered');
    await ms([
      {
        sender: { id: 'psid-9' },
        recipient: { id: PAGE_ID },
        timestamp: Date.now(),
        read: { watermark: Date.now() + 1000 },
      },
    ]);
    expect(
      (
        await until(
          () => messages.findById(id).exec(),
          (m) => m?.status === 'read',
        )
      )?.status,
    ).toBe('read');
    expect(
      await customers.countDocuments({
        tenantId: tid(),
        'customFields.messengerId': 'psid-9',
      }),
    ).toBe(1);
  });
});
