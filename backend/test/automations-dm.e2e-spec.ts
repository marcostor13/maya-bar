import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { getModelToken } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { InstagramAccount } from '../src/instagram-accounts/instagram-account.schema';
import { MessengerAccount } from '../src/messenger-accounts/messenger-account.schema';
import { Conversation } from '../src/conversations/conversation.schema';
import { Message } from '../src/conversations/message.schema';
import { Customer } from '../src/customers/customer.schema';
import { AutomationRun } from '../src/automations/automation.schema';
import { emitAutomation } from '../src/automations/automation-bus';
import { limaHour } from '../src/automations/automation-steps';
import { MetaGraphClient } from '../src/shared/meta-graph.client';
import { PushService } from '../src/push/push.service';
import { signMetaBody } from '../src/shared/meta-signature';
import {
  bearer,
  createApp,
  createUser,
  registerTenant,
  type Session,
} from './support/app';

const IG_SECRET = 'ig-secret-122';
const FB_SECRET = 'fb-secret-122';
const IG_USER = '17841400000122001';
const PAGE_ID = '55500012200';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('Automatizaciones con Instagram y Messenger (HU122, e2e)', () => {
  let app: NestExpressApplication;
  let owner: Session;
  let conversations: Model<Conversation>;
  let messages: Model<Message>;
  let customers: Model<Customer>;
  let runs: Model<AutomationRun>;
  let igId: string;
  let msId: string;
  let graphPost: jest.SpyInstance;
  let seq = 0;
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
  const igText = (from: string, text: string) =>
    signed('/ig/webhook', IG_SECRET, {
      object: 'instagram',
      entry: [
        {
          id: IG_USER,
          messaging: [
            {
              sender: { id: from },
              recipient: { id: IG_USER },
              timestamp: Date.now(),
              message: { mid: `ig-${++seq}`, text },
            },
          ],
        },
      ],
    });
  const msText = (from: string, text: string) =>
    signed('/messenger/webhook', FB_SECRET, {
      object: 'page',
      entry: [
        {
          id: PAGE_ID,
          messaging: [
            {
              sender: { id: from },
              recipient: { id: PAGE_ID },
              timestamp: Date.now(),
              message: { mid: `ms-${++seq}`, text },
            },
          ],
        },
      ],
    });
  const until = async <T>(fn: () => Promise<T | null | undefined | false>) => {
    for (let i = 0; i < 100; i++) {
      const v = await fn();
      if (v) return v;
      await wait(30);
    }
    return null;
  };
  const systemMsgs = async (contact: string) => {
    const conv = await conversations.findOne({ tenantId: tid(), contact });
    if (!conv) return [];
    return messages
      .find({ conversationId: conv._id, author: 'system', direction: 'out' })
      .exec();
  };
  const automation = async (body: Record<string, unknown>) => {
    const res = await http()
      .post('/automations')
      .set(bearer(owner))
      .send(body)
      .expect(201);
    const id = (res.body as { _id: string })._id;
    await http()
      .patch(`/automations/${id}/active`)
      .set(bearer(owner))
      .send({ active: true })
      .expect(200);
    return id;
  };

  beforeAll(async () => {
    process.env.INSTAGRAM_APP_SECRET = IG_SECRET;
    process.env.FACEBOOK_APP_SECRET = FB_SECRET;
    app = await createApp();
    owner = await registerTenant(app, 'Tienda HU122');
    conversations = app.get(getModelToken(Conversation.name));
    messages = app.get(getModelToken(Message.name));
    customers = app.get(getModelToken(Customer.name));
    runs = app.get(getModelToken(AutomationRun.name));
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
    jest
      .spyOn(app.get(PushService), 'sendToUser')
      .mockResolvedValue(undefined as never);
    const graph = app.get(MetaGraphClient);
    jest.spyOn(graph, 'get').mockResolvedValue({ name: 'Cliente' });
    graphPost = jest
      .spyOn(graph, 'post')
      .mockResolvedValue({ message_id: 'mx' });
  });

  afterAll(async () => {
    process.env.INSTAGRAM_APP_SECRET = prev.ig;
    process.env.FACEBOOK_APP_SECRET = prev.fb;
    await app.close();
  });

  it('C1: «precio» por Instagram responde por el mismo chat y etiqueta', async () => {
    await automation({
      name: 'Precio por Instagram',
      trigger: {
        type: 'dm_received',
        channel: 'instagram',
        keywords: 'precio, costo',
      },
      steps: [
        {
          type: 'reply_dm',
          text: 'Hola {nombre}, te paso la lista de precios.',
        },
        { type: 'tag', tag: 'pidio-precio' },
      ],
    });
    graphPost.mockClear();
    await igText('igsid-precio', '¿Cuál es el PRÉCIO del curso?');
    const sent = await until(async () => {
      const m = await systemMsgs('igsid-precio');
      return m.length && m[0].status !== 'pending' ? m : null;
    });
    expect(sent?.[0].text).toContain('te paso la lista de precios');
    expect(sent?.[0].status).toBe('sent');
    const conv = await conversations.findOne({ contact: 'igsid-precio' });
    const tagged = await until(async () => {
      const c = await customers.findById(conv!.customerId).lean();
      return c?.tags?.includes('pidio-precio') ? c : null;
    });
    expect(tagged).toBeTruthy();

    // Otro texto sin la palabra clave no dispara nada.
    await igText('igsid-otro', 'Hola, ¿tienen local?');
    await wait(400);
    expect(await systemMsgs('igsid-otro')).toHaveLength(0);
  });

  it('C2: con la ventana de 24 h cerrada el envío se salta y queda el motivo', async () => {
    await msText('psid-viejo', 'Hola');
    const conv = (await until(() =>
      conversations
        .findOne({ contact: 'psid-viejo', customerId: { $exists: true } })
        .exec(),
    ))!;
    const old = new Date(Date.now() - 30 * 3600_000);
    await messages.updateMany(
      { conversationId: conv._id },
      { $set: { at: old } },
    );
    const autoId = await automation({
      name: 'Seguimiento por etiqueta',
      trigger: { type: 'tag_added', tag: 'seguimiento' },
      steps: [{ type: 'reply_dm', text: '¿Pudiste ver la propuesta?' }],
    });
    await customers.updateOne(
      { _id: conv.customerId },
      { $addToSet: { tags: 'seguimiento' } },
    );
    emitAutomation({
      type: 'tag_added',
      tenantId: String(tid()),
      customerIds: [String(conv.customerId)],
      tags: ['seguimiento'],
    });
    const run = await until(() =>
      runs
        .findOne({
          automationId: new Types.ObjectId(autoId),
          status: { $ne: 'active' },
        })
        .exec(),
    );
    const entry = run?.log.find((l) => l.type === 'reply_dm');
    expect(entry).toMatchObject({ result: 'skipped' });
    expect(entry?.detail).toContain('Ventana de 24 h cerrada');
    expect(await systemMsgs('psid-viejo')).toHaveLength(0);
  });

  it('C3: una regla de reparto por canal asigna los chats de Messenger', async () => {
    const seller = await createUser(app, owner, 'MANAGER');
    await http()
      .post('/routing/rules')
      .set(bearer(owner))
      .send({
        name: 'Messenger al equipo',
        appliesTo: 'contacts',
        match: { kind: 'contact_source', value: 'messenger' },
        members: [{ userId: seller.user.id }],
      })
      .expect(201);
    await msText('psid-reparto', 'Quiero información');
    const conv = (await until(() =>
      conversations
        .findOne({ contact: 'psid-reparto', customerId: { $exists: true } })
        .exec(),
    ))!;
    const assigned = await until(async () => {
      const c = await customers.findById(conv.customerId).lean();
      return c?.ownerId ? c : null;
    });
    expect(String(assigned?.ownerId)).toBe(seller.user.id);
  });

  it('C4: fuera de horario responde una sola vez por periodo', async () => {
    const h = limaHour(new Date());
    // Abierto solo de h+1 a h+2: ahora está cerrado.
    const from = (h + 1) % 24;
    const to = (h + 2) % 24 || 24;
    await http()
      .put(`/messenger-accounts/${msId}/away`)
      .set(bearer(owner))
      .send({ enabled: true, text: 'Ahora estamos cerrados', from, to })
      .expect(200);
    const got = await http()
      .get(`/messenger-accounts/${msId}/away`)
      .set(bearer(owner))
      .expect(200);
    expect(got.body).toMatchObject({ enabled: true, from, to });

    await msText('psid-noche', 'Hola, ¿están?');
    await msText('psid-noche', '¿Hola?');
    await until(async () => (await systemMsgs('psid-noche')).length > 0);
    await wait(300);
    const away = await systemMsgs('psid-noche');
    expect(away.map((m) => m.text)).toEqual(['Ahora estamos cerrados']);

    // Sin texto no se puede activar; Instagram tiene su propia configuración.
    await http()
      .put(`/instagram-accounts/${igId}/away`)
      .set(bearer(owner))
      .send({ enabled: true, text: ' ', from: 9, to: 18 })
      .expect(400);
  });
});
