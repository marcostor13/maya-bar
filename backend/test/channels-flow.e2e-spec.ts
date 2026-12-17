import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { getModelToken } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { InstagramAccount } from '../src/instagram-accounts/instagram-account.schema';
import { MessengerAccount } from '../src/messenger-accounts/messenger-account.schema';
import { Conversation } from '../src/conversations/conversation.schema';
import { Message } from '../src/conversations/message.schema';
import { AiAgentsService } from '../src/ai-agents/ai-agents.service';
import { MetaGraphClient } from '../src/shared/meta-graph.client';
import { PushService } from '../src/push/push.service';
import { signMetaBody } from '../src/shared/meta-signature';
import {
  ADMIN,
  bearer,
  createApp,
  login,
  registerTenant,
  type Session,
} from './support/app';

const IG_SECRET = 'ig-secret-123';
const FB_SECRET = 'fb-secret-123';
const IG_APP_ID = '900000000123';
const FB_APP_ID = '800000000123';
const IG_USER = '17841400000123001';
const PAGE_ID = '55500012300';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Payload real de Meta, anonimizado, con los ids de esta prueba. */
const fixture = (name: string, vars: Record<string, string>) => {
  let raw = readFileSync(join(__dirname, 'fixtures', 'meta', name), 'utf8');
  for (const [k, v] of Object.entries(vars)) raw = raw.split(k).join(v);
  return raw;
};

describe('Canales de punta a punta y salud (HU123, e2e)', () => {
  let app: NestExpressApplication;
  let owner: Session;
  let conversations: Model<Conversation>;
  let messages: Model<Message>;
  let graphPost: jest.SpyInstance;
  const prev = {
    ig: process.env.INSTAGRAM_APP_SECRET,
    fb: process.env.FACEBOOK_APP_SECRET,
    igId: process.env.INSTAGRAM_APP_ID,
    fbId: process.env.FACEBOOK_APP_ID,
  };
  const http = () => request(app.getHttpServer());
  const tid = () => new Types.ObjectId(owner.user.tenantId as string);
  const post = (path: string, secret: string, body: string) =>
    http()
      .post(path)
      .set('Content-Type', 'application/json')
      .set('X-Hub-Signature-256', signMetaBody(body, secret))
      .send(body);
  const until = async <T>(fn: () => Promise<T | null | false>) => {
    for (let i = 0; i < 120; i++) {
      const v = await fn();
      if (v) return v;
      await wait(30);
    }
    return null;
  };
  const thread = async (contact: string): Promise<Message[]> => {
    const conv = await conversations.findOne({ tenantId: tid(), contact });
    return conv
      ? messages.find({ conversationId: conv._id }).sort({ at: 1 }).exec()
      : [];
  };

  beforeAll(async () => {
    process.env.INSTAGRAM_APP_SECRET = IG_SECRET;
    process.env.FACEBOOK_APP_SECRET = FB_SECRET;
    process.env.INSTAGRAM_APP_ID = IG_APP_ID;
    process.env.FACEBOOK_APP_ID = FB_APP_ID;
    app = await createApp();
    owner = await registerTenant(app, 'Flujo HU123');
    conversations = app.get(getModelToken(Conversation.name));
    messages = app.get(getModelToken(Message.name));
    const ig: Model<InstagramAccount> = app.get(
      getModelToken(InstagramAccount.name),
    );
    await ig.create({
      tenantId: tid(),
      label: 'IG',
      igBusinessAccountId: IG_USER,
      pageAccessToken: 'IG-TOKEN',
      active: true,
    });
    const ms: Model<MessengerAccount> = app.get(
      getModelToken(MessengerAccount.name),
    );
    await ms.create({
      tenantId: tid(),
      label: 'Página',
      pageId: PAGE_ID,
      pageAccessToken: 'PAGE-TOKEN',
      active: true,
    });
    jest
      .spyOn(app.get(PushService), 'sendToTenant')
      .mockResolvedValue(undefined as never);
    // Agente publicado simulado: responde sin esperar y sin llamar a la IA.
    const agents = app.get(AiAgentsService);
    const agent = {
      _id: new Types.ObjectId(),
      name: 'Agente',
      replyDelaySeconds: 0,
      handoffMessage: '',
    };
    jest
      .spyOn(agents, 'findPublishedByInstagramAccount')
      .mockResolvedValue(agent as never);
    jest
      .spyOn(agents, 'findPublishedByMessengerAccount')
      .mockResolvedValue(agent as never);
    jest.spyOn(agents, 'generateAnswer').mockResolvedValue({
      reply: '¡Hola! Sí, enviamos a todo el Perú.',
      filesToSend: [],
    } as never);
    const graph = app.get(MetaGraphClient);
    jest.spyOn(graph, 'get').mockResolvedValue({ name: 'Cliente' });
    let n = 0;
    graphPost = jest
      .spyOn(graph, 'post')
      .mockImplementation(() => Promise.resolve({ message_id: `out-${++n}` }));
  });

  afterAll(async () => {
    process.env.INSTAGRAM_APP_SECRET = prev.ig;
    process.env.FACEBOOK_APP_SECRET = prev.fb;
    process.env.INSTAGRAM_APP_ID = prev.igId;
    process.env.FACEBOOK_APP_ID = prev.fbId;
    await app.close();
  });

  const flows: {
    channel: string;
    path: string;
    secret: string;
    file: string;
    vars: Record<string, string>;
    contact: string;
    own: { sender: string; appId: string; object: string };
  }[] = [
    {
      channel: 'Instagram',
      path: '/ig/webhook',
      secret: IG_SECRET,
      file: 'ig-message.json',
      vars: {
        __IG_USER__: IG_USER,
        __CONTACT__: 'igsid-flow',
        __TS__: String(Date.now()),
      },
      contact: 'igsid-flow',
      own: { sender: IG_USER, appId: IG_APP_ID, object: 'instagram' },
    },
    {
      channel: 'Messenger',
      path: '/messenger/webhook',
      secret: FB_SECRET,
      file: 'ms-message.json',
      vars: {
        __PAGE_ID__: PAGE_ID,
        __CONTACT__: 'psid-flow',
        __TS__: String(Date.now()),
      },
      contact: 'psid-flow',
      own: { sender: PAGE_ID, appId: FB_APP_ID, object: 'page' },
    },
  ];

  for (const f of flows)
    it(`C3 ${f.channel}: webhook firmado → Bandeja → agente → eco y reintento sin duplicar`, async () => {
      const body = fixture(f.file, f.vars);
      // Sin firma válida no entra nada.
      await http()
        .post(f.path)
        .set('Content-Type', 'application/json')
        .set('X-Hub-Signature-256', signMetaBody(body, 'otro-secreto'))
        .send(body)
        .expect(401);
      await post(f.path, f.secret, body).expect(200);
      const replied = await until(async () => {
        const t = await thread(f.contact);
        return t.some((m) => m.author === 'agent' && m.status === 'sent')
          ? t
          : null;
      });
      expect(replied?.filter((m) => m.direction === 'in')).toHaveLength(1);
      const reply = replied!.find((m) => m.author === 'agent')!;
      expect(reply.text).toContain('enviamos a todo el Perú');
      expect(reply.externalId).toMatch(/^out-/);
      // La respuesta salió por la Graph API (simulada), no por un mock interno.
      expect(graphPost).toHaveBeenCalled();

      // Meta reintenta el mismo webhook: no se guarda dos veces.
      await post(f.path, f.secret, body).expect(200);
      // Eco del mensaje que envió Maya: se descarta.
      const echo = JSON.stringify({
        object: f.own.object,
        entry: [
          {
            id: f.own.sender,
            messaging: [
              {
                sender: { id: f.own.sender },
                recipient: { id: f.contact },
                timestamp: Date.now(),
                message: {
                  mid: reply.externalId,
                  text: reply.text,
                  is_echo: true,
                  app_id: Number(f.own.appId),
                },
              },
            ],
          },
        ],
      });
      await post(f.path, f.secret, echo).expect(200);
      await wait(300);
      const final = await thread(f.contact);
      expect(final.filter((m) => m.direction === 'in')).toHaveLength(1);
      expect(final.filter((m) => m.direction === 'out')).toHaveLength(1);
    });

  it('C1: el panel de salud marca la cuenta activa sin recibir hace más de 48 h', async () => {
    const ig = await conversations.findOne({ contact: 'igsid-flow' });
    // Instagram: su último mensaje recibido fue hace 3 días.
    await messages.updateMany(
      { conversationId: ig!._id },
      { $set: { at: new Date(Date.now() - 72 * 3600_000) } },
    );
    await http().get('/admin/channels/health').set(bearer(owner)).expect(403);
    const superadmin = await login(app, ADMIN.email, ADMIN.password);
    const res = await http()
      .get('/admin/channels/health')
      .set(bearer(superadmin))
      .expect(200);
    const body = res.body as {
      server: Record<string, boolean>;
      rows: {
        channel: string;
        tenantId: string;
        tenantName: string;
        stale: boolean;
        lastInboundAt: string | null;
        lastSentAt: string | null;
        conversations: number;
      }[];
    };
    expect(body.server).toEqual({
      instagramAppSecret: true,
      facebookAppSecret: true,
      instagramAppId: true,
      facebookAppId: true,
    });
    const mine = body.rows.filter((r) => r.tenantId === String(tid()));
    const igRow = mine.find((r) => r.channel === 'instagram')!;
    const msRow = mine.find((r) => r.channel === 'messenger')!;
    expect(igRow).toMatchObject({ stale: true, conversations: 1 });
    expect(msRow).toMatchObject({ stale: false, conversations: 1 });
    expect(msRow.lastInboundAt).toBeTruthy();
    expect(msRow.lastSentAt).toBeTruthy();
    // Lo que hay que mirar sale primero.
    expect(body.rows.findIndex((r) => r === igRow || r.stale)).toBe(0);
  });
});
