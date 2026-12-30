import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { getModelToken } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { AiAgentsService } from '../src/ai-agents/ai-agents.service';
import { Conversation } from '../src/conversations/conversation.schema';
import { ConversationsService } from '../src/conversations/conversations.service';
import { Message } from '../src/conversations/message.schema';
import {
  bearer,
  createApp,
  createUser,
  registerTenant,
  type Session,
} from './support/app';

type Turn = { role: string; content: string };

describe('Bandeja: reiniciar el contexto del agente (HU147, e2e)', () => {
  let app: NestExpressApplication;
  let owner: Session;
  let other: Session;
  let seller: Session;
  let convs: Model<Conversation>;
  let msgs: Model<Message>;
  let generate: jest.SpyInstance;
  const http = () => request(app.getHttpServer());
  const tenantOf = (s: Session) =>
    new Types.ObjectId(s.user.tenantId as string);

  const makeConv = (s: Session, contact: string, data = {}) =>
    convs.create({
      tenantId: tenantOf(s),
      channel: 'instagram',
      accountId: new Types.ObjectId(),
      contactName: 'Cliente',
      contact,
      lastMessageAt: new Date(),
      ...data,
    });

  const say = (c: Conversation, direction: 'in' | 'out', text: string) =>
    msgs.create({
      tenantId: c.tenantId,
      conversationId: c._id,
      direction,
      author: direction === 'in' ? 'customer' : 'agent',
      type: 'text',
      text,
      status: 'read',
      // La hora del proveedor puede ir adelantada: no decide qué se olvida.
      at: new Date(Date.now() + (direction === 'out' ? 60_000 : 0)),
    });

  const fresh = async (c: Conversation) =>
    (await convs.findById(c._id).exec()) as Conversation;

  /** Lo que el agente recibe al responder el último mensaje de ese chat. */
  const answer = async (contact: string) => {
    generate.mockClear();
    await app.get(ConversationsService).agentCatchUp(String(tenantOf(owner)));
    for (let i = 0; i < 100; i++) {
      const call = (
        generate.mock.calls as [
          unknown,
          string,
          Turn[],
          { conversationId: string },
        ][]
      ).find((c) => c[3].conversationId === contact);
      if (call) return { message: call[1], history: call[2] };
      await new Promise((r) => setTimeout(r, 50));
    }
    throw new Error('El agente no respondió');
  };

  beforeAll(async () => {
    app = await createApp();
    owner = await registerTenant(app, 'Reinicio');
    other = await registerTenant(app, 'Ajena');
    seller = await createUser(app, owner, 'MARKETING');
    convs = app.get<Model<Conversation>>(getModelToken(Conversation.name));
    msgs = app.get<Model<Message>>(getModelToken(Message.name));
    const agents = app.get(AiAgentsService);
    jest
      .spyOn(agents, 'findPublishedByInstagramAccount')
      .mockResolvedValue({ _id: new Types.ObjectId(), name: 'Bot' } as never);
    generate = jest.spyOn(agents, 'generateAnswer').mockResolvedValue({
      reply: '',
      sources: 0,
      filesToSend: [],
      handoff: null,
      bookings: [],
      silent: { reason: 'prueba' },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('C1, C2: el agente solo lee lo posterior y los mensajes siguen en la bandeja', async () => {
    const conv = await makeConv(owner, 'ig-uno', { agentSilent: true });
    await say(conv, 'in', 'quiero la preventa');
    await say(conv, 'out', 'La preventa cuesta 250');
    const res = await http()
      .patch(`/conversations/${String(conv._id)}/reset-context`)
      .set(bearer(owner))
      .expect(200);
    expect(
      (res.body as { agentContextFrom?: string }).agentContextFrom,
    ).toBeTruthy();
    const saved = await fresh(conv);
    expect(saved.agentSilent).toBe(false);
    expect(saved.autoReply).toBe(true);

    await say(conv, 'in', 'hola de nuevo');
    const first = await answer(String(conv._id));
    expect(first.message).toContain('hola de nuevo');
    expect(JSON.stringify(first.history)).not.toContain('preventa');

    // Lo que se habla después del reinicio sí se recuerda.
    await say(conv, 'out', 'Hola, soy Katherin');
    await say(conv, 'in', 'primaria');
    const { history } = await answer(String(conv._id));
    expect(JSON.stringify(history)).toContain('soy Katherin');
    expect(JSON.stringify(history)).not.toContain('250');

    const list = await http()
      .get(`/conversations/${String(conv._id)}/messages?limit=50`)
      .set(bearer(owner))
      .expect(200);
    const texts = (list.body as { text: string }[]).map((m) => m.text);
    expect(texts).toContain('La preventa cuesta 250');
    expect(texts.some((t) => t.includes('reinició el contexto'))).toBe(true);
  });

  it('C3: nadie reinicia chats de otra empresa ni el que atiende otra persona', async () => {
    const conv = await makeConv(owner, 'ig-permisos', {
      autoReply: false,
      takenOverBy: new Types.ObjectId(),
      takenOverByName: 'Ana',
    });
    const url = `/conversations/${String(conv._id)}/reset-context`;
    await http().patch(url).expect(401);
    await http().patch(url).set(bearer(other)).expect(404);
    await http().patch(url).set(bearer(seller)).expect(409);
    expect((await fresh(conv)).agentContextFrom).toBeUndefined();
  });

  it('C4: reiniciar todos es de supervisores y solo toca su empresa', async () => {
    const mine = await makeConv(owner, 'ig-todos');
    const foreign = await makeConv(other, 'ig-ajeno');
    const url = '/conversations/agent/reset-context';
    await http().post(url).set(bearer(seller)).expect(403);
    // Un rol propio con toda la bandeja tampoco: no es supervisor.
    const role = await http()
      .post('/roles')
      .set(bearer(owner))
      .send({ label: 'Asesor' })
      .expect(201);
    const key = (role.body as { key: string }).key;
    await http()
      .patch(`/roles/${key}`)
      .set(bearer(owner))
      .send({
        modules: ['inbox'],
        actions: { inbox: ['create', 'edit', 'delete'] },
      })
      .expect(200);
    const advisor = await createUser(app, owner, key);
    await http().get('/conversations').set(bearer(advisor)).expect(200);
    await http().post(url).set(bearer(advisor)).expect(403);
    expect((await fresh(mine)).agentContextFrom).toBeUndefined();
    const total = await convs.countDocuments({ tenantId: tenantOf(owner) });
    const res = await http().post(url).set(bearer(owner)).expect(200);
    expect((res.body as { reset: number }).reset).toBe(total);
    expect((await fresh(mine)).agentContextFrom).toBeInstanceOf(Date);
    expect((await fresh(foreign)).agentContextFrom).toBeUndefined();
  });
});
