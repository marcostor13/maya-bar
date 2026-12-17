import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { getModelToken } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { InstagramAccount } from '../src/instagram-accounts/instagram-account.schema';
import { MessengerAccount } from '../src/messenger-accounts/messenger-account.schema';
import { Message } from '../src/conversations/message.schema';
import { Conversation } from '../src/conversations/conversation.schema';
import { MetaApiError, MetaGraphClient } from '../src/shared/meta-graph.client';
import { PushService } from '../src/push/push.service';
import { signMetaBody } from '../src/shared/meta-signature';
import { bearer, createApp, registerTenant, type Session } from './support/app';

const IG_SECRET = 'ig-secret-120';
const FB_SECRET = 'fb-secret-120';
const IG_USER = '17841400000120001';
const PAGE_ID = '55500012000';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('Botones, preguntas frecuentes y menú (HU120, e2e)', () => {
  let app: NestExpressApplication;
  let owner: Session;
  let messages: Model<Message>;
  let conversations: Model<Conversation>;
  let igId: string;
  let msId: string;
  let graphPost: jest.SpyInstance;
  let graphDelete: jest.SpyInstance;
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
  const lastText = async (contact: string) => {
    for (let i = 0; i < 80; i++) {
      const conv = await conversations
        .findOne({ tenantId: tid(), contact })
        .exec();
      if (conv) {
        const m = await messages
          .findOne({ conversationId: conv._id, direction: 'in' })
          .sort({ at: -1 })
          .exec();
        if (m) return m.text;
      }
      await wait(30);
    }
    return undefined;
  };

  beforeAll(async () => {
    process.env.INSTAGRAM_APP_SECRET = IG_SECRET;
    process.env.FACEBOOK_APP_SECRET = FB_SECRET;
    app = await createApp();
    owner = await registerTenant(app, 'Tienda HU120');
    messages = app.get(getModelToken(Message.name));
    conversations = app.get(getModelToken(Conversation.name));
    const ig: Model<InstagramAccount> = app.get(
      getModelToken(InstagramAccount.name),
    );
    igId = String(
      (
        await ig.create({
          tenantId: tid(),
          label: 'IG',
          igBusinessAccountId: IG_USER,
          pageAccessToken: 'IG-TOKEN',
          active: true,
        })
      )._id,
    );
    const ms: Model<MessengerAccount> = app.get(
      getModelToken(MessengerAccount.name),
    );
    msId = String(
      (
        await ms.create({
          tenantId: tid(),
          label: 'Página',
          pageId: PAGE_ID,
          pageAccessToken: 'PAGE-TOKEN',
          active: true,
        })
      )._id,
    );
    jest
      .spyOn(app.get(PushService), 'sendToTenant')
      .mockResolvedValue(undefined as never);
    const graph = app.get(MetaGraphClient);
    jest.spyOn(graph, 'get').mockResolvedValue({ name: 'Cliente' });
    graphPost = jest
      .spyOn(graph, 'post')
      .mockResolvedValue({ message_id: 'mx' });
    graphDelete = jest
      .spyOn(graph, 'delete')
      .mockResolvedValue({ success: true });
  });

  afterAll(async () => {
    process.env.INSTAGRAM_APP_SECRET = prev.ig;
    process.env.FACEBOOK_APP_SECRET = prev.fb;
    await app.close();
  });

  it('C1: el toque de una respuesta rápida llega con la opción completa', async () => {
    await signed('/ig/webhook', IG_SECRET, {
      object: 'instagram',
      entry: [
        {
          id: IG_USER,
          messaging: [
            {
              sender: { id: 'igsid-qr' },
              recipient: { id: IG_USER },
              timestamp: Date.now(),
              message: {
                mid: 'qr1',
                text: 'Comunicación y…',
                quick_reply: { payload: 'Comunicación y Lenguaje' },
              },
            },
          ],
        },
      ],
    });
    expect(await lastText('igsid-qr')).toBe('Comunicación y Lenguaje');
  });

  it('C2: los postbacks de Messenger e Instagram entran como mensaje del cliente', async () => {
    await signed('/messenger/webhook', FB_SECRET, {
      object: 'page',
      entry: [
        {
          id: PAGE_ID,
          messaging: [
            {
              sender: { id: 'psid-pb' },
              recipient: { id: PAGE_ID },
              timestamp: Date.now(),
              postback: {
                mid: 'pb1',
                title: 'Ver precios',
                payload: 'Ver precios',
              },
            },
          ],
        },
      ],
    });
    expect(await lastText('psid-pb')).toBe('Ver precios');

    await signed('/ig/webhook', IG_SECRET, {
      object: 'instagram',
      entry: [
        {
          id: IG_USER,
          messaging: [
            {
              sender: { id: 'igsid-pb' },
              recipient: { id: IG_USER },
              timestamp: Date.now(),
              postback: {
                mid: 'pb2',
                title: '¿Hacen envíos?',
                payload: '¿Hacen envíos?',
              },
            },
          ],
        },
      ],
    });
    expect(await lastText('igsid-pb')).toBe('¿Hacen envíos?');
  });

  it('C3: preguntas frecuentes de Instagram: publicar, leer, error de Meta y quitar', async () => {
    graphPost.mockClear();
    const saved = await http()
      .put(`/instagram-accounts/${igId}/ice-breakers`)
      .set(bearer(owner))
      .send({ questions: [' ¿Horario? ', '¿Horario?', '¿Envíos?'] })
      .expect(200);
    expect(saved.body).toEqual({ questions: ['¿Horario?', '¿Envíos?'] });
    const [path, opts] = graphPost.mock.calls[0] as [
      string,
      { json: { platform: string } },
    ];
    expect(path).toBe('/me/messenger_profile');
    expect(opts.json.platform).toBe('instagram');
    const got = await http()
      .get(`/instagram-accounts/${igId}/ice-breakers`)
      .set(bearer(owner))
      .expect(200);
    expect(got.body).toEqual({ questions: ['¿Horario?', '¿Envíos?'] });

    await http()
      .put(`/instagram-accounts/${igId}/ice-breakers`)
      .set(bearer(owner))
      .send({ questions: ['a', 'b', 'c', 'd', 'e'] })
      .expect(400);

    graphPost.mockRejectedValueOnce(
      new MetaApiError(
        '(#10) Application does not have permission for this action',
        400,
      ),
    );
    const err = await http()
      .put(`/instagram-accounts/${igId}/ice-breakers`)
      .set(bearer(owner))
      .send({ questions: ['¿Precio?'] })
      .expect(400);
    expect((err.body as { message: string }).message).not.toContain('(#10)');

    await http()
      .put(`/instagram-accounts/${igId}/ice-breakers`)
      .set(bearer(owner))
      .send({ questions: [] })
      .expect(200);
    expect(graphDelete).toHaveBeenCalledWith(
      '/me/messenger_profile',
      expect.objectContaining({
        json: { fields: ['ice_breakers'], platform: 'instagram' },
      }),
    );
  });

  it('C4: saludo, Empezar y menú de Messenger: publicar y quitar', async () => {
    graphPost.mockClear();
    graphDelete.mockClear();
    const body = {
      greeting: 'Hola, ¿en qué te ayudamos?',
      menu: [
        { title: 'Web', type: 'url', value: 'https://tienda.pe' },
        { title: 'Precios', type: 'message', value: 'Precios' },
      ],
    };
    const saved = await http()
      .put(`/messenger-accounts/${msId}/profile`)
      .set(bearer(owner))
      .send(body)
      .expect(200);
    expect((saved.body as { getStarted: boolean }).getStarted).toBe(true);
    const calls = graphPost.mock.calls as [
      string,
      { json: Record<string, unknown> },
    ][];
    const sent = calls.find((c) => c[0] === '/me/messenger_profile')!;
    expect(Object.keys(sent[1].json).sort()).toEqual([
      'get_started',
      'greeting',
      'persistent_menu',
    ]);

    await http()
      .put(`/messenger-accounts/${msId}/profile`)
      .set(bearer(owner))
      .send({
        menu: [{ title: 'Web', type: 'url', value: 'http://inseguro.pe' }],
      })
      .expect(400);

    await http()
      .put(`/messenger-accounts/${msId}/profile`)
      .set(bearer(owner))
      .send({ greeting: '', getStarted: false, menu: [] })
      .expect(200);
    expect(graphDelete).toHaveBeenCalledWith(
      '/me/messenger_profile',
      expect.objectContaining({
        json: { fields: ['greeting', 'persistent_menu', 'get_started'] },
      }),
    );
    const got = await http()
      .get(`/messenger-accounts/${msId}/profile`)
      .set(bearer(owner))
      .expect(200);
    expect(got.body).toEqual({ greeting: '', getStarted: false, menu: [] });
  });
});
