import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { getModelToken } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { AiAgentsService } from '../src/ai-agents/ai-agents.service';
import { AiCreditsException } from '../src/billing/ai-credits.service';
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

type Call = [
  unknown,
  string,
  { role: string; content: string }[],
  { allowSilence?: boolean; historyLimit?: number },
];

describe('Bandeja: forzar la respuesta del agente (HU148, e2e)', () => {
  let app: NestExpressApplication;
  let owner: Session;
  let other: Session;
  let seller: Session;
  let convs: Model<Conversation>;
  let msgs: Model<Message>;
  let generate: jest.SpyInstance;
  let resolveAgent: jest.SpyInstance;
  const http = () => request(app.getHttpServer());
  let n = 0;

  const makeConv = (data = {}) =>
    convs.create({
      tenantId: new Types.ObjectId(owner.user.tenantId as string),
      channel: 'web',
      accountId: new Types.ObjectId(),
      contactName: 'Cliente',
      contact: `web-${++n}`,
      lastMessageAt: new Date(),
      ...data,
    });

  const say = (
    c: Conversation,
    author: 'customer' | 'agent' | 'system',
    text: string,
    data = {},
  ) =>
    msgs.create({
      tenantId: c.tenantId,
      conversationId: c._id,
      direction: author === 'customer' ? 'in' : 'out',
      author,
      type: 'text',
      text,
      status: author === 'customer' ? 'read' : 'sent',
      at: new Date(),
      ...data,
    });

  const force = (c: Conversation, who = owner) =>
    http()
      .post(`/conversations/${String(c._id)}/agent-reply`)
      .set(bearer(who));
  const messageOf = (res: { body: unknown }) =>
    (res.body as { message: string }).message;
  const agentTexts = async (c: Conversation) =>
    (await msgs.find({ conversationId: c._id, author: 'agent' }).exec()).map(
      (m) => m.text,
    );

  beforeAll(async () => {
    app = await createApp();
    owner = await registerTenant(app, 'Forzar');
    other = await registerTenant(app, 'Ajena');
    seller = await createUser(app, owner, 'MARKETING');
    convs = app.get<Model<Conversation>>(getModelToken(Conversation.name));
    msgs = app.get<Model<Message>>(getModelToken(Message.name));
    const service = app.get<{ resolveAgentFor: () => Promise<unknown> }>(
      ConversationsService,
    );
    resolveAgent = jest.spyOn(service, 'resolveAgentFor');
    generate = jest.spyOn(app.get(AiAgentsService), 'generateAnswer');
  });

  beforeEach(() => {
    resolveAgent.mockResolvedValue({ _id: new Types.ObjectId(), name: 'Bot' });
    generate.mockReset().mockResolvedValue({
      reply: 'Claro, te ayudo',
      sources: 0,
      filesToSend: [],
      handoff: null,
      bookings: [],
      silent: null,
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('C1, C2: contesta lo pendiente leyendo toda la conversación, aunque lo atienda una persona', async () => {
    const conv = await makeConv({ autoReply: false });
    for (let i = 0; i < 15; i++) {
      await say(conv, 'customer', `pregunta ${i}`);
      await say(conv, 'agent', `respuesta ${i}`);
    }
    await say(conv, 'customer', 'quiero matricularme');
    // Un envío fallido y una nota interna no cuentan como respuesta.
    await say(conv, 'agent', 'no salió', { status: 'failed' });
    await say(conv, 'system', 'nota del equipo');
    await say(conv, 'customer', '¿siguen ahí?');

    await force(conv).expect(200);
    const [, message, history, options] = (generate.mock.calls as Call[])[0];
    expect(message).toBe('quiero matricularme\n¿siguen ahí?');
    expect(history).toHaveLength(30);
    expect(history[0].content).toBe('pregunta 0');
    expect(options.historyLimit).toBeGreaterThan(30);
    expect(options.allowSilence).toBe(false);
    expect(await agentTexts(conv)).toContain('Claro, te ayudo');
    const saved = await convs.findById(conv._id).exec();
    expect(saved?.autoReply).toBe(false);
    expect(saved?.agentLockUntil).toBeUndefined();
  });

  it('C2: aunque el agente derive o no haya créditos, sigue atendiéndolo la misma persona', async () => {
    const ana = new Types.ObjectId();
    const conv = await makeConv({
      autoReply: false,
      takenOverBy: ana,
      takenOverByName: 'Ana',
    });
    await say(conv, 'customer', 'quiero pagar en cuotas');
    generate.mockRejectedValueOnce(new AiCreditsException());
    expect(messageOf(await force(conv).expect(400))).toContain('créditos');
    generate.mockResolvedValueOnce({
      reply: 'Te paso con una asesora',
      sources: 0,
      filesToSend: [],
      handoff: { reason: 'Pide cuotas' },
      bookings: [],
      silent: null,
    });
    await force(conv).expect(200);
    const saved = await convs.findById(conv._id).exec();
    expect(String(saved?.takenOverBy)).toBe(String(ana));
    expect(saved?.escalated).toBeFalsy();
    const notes = await msgs
      .find({ conversationId: conv._id, author: 'system' })
      .exec();
    expect(notes.some((m) => m.text?.includes('Pide cuotas'))).toBe(true);
  });

  it('C3: si la IA vuelve a fallar dice por qué y se puede reintentar', async () => {
    const conv = await makeConv();
    await say(conv, 'customer', 'hola');
    generate.mockRejectedValueOnce(
      new Error('Claude API error: authentication_error invalid x-api-key'),
    );
    const res = await force(conv).expect(400);
    expect(messageOf(res)).toContain('clave de IA');
    expect(await agentTexts(conv)).toEqual([]);
    await force(conv).expect(200);
    expect(await agentTexts(conv)).toEqual(['Claro, te ayudo']);

    // Ya contestado: otro clic no le escribe dos veces al cliente.
    await force(conv).expect(409);
    expect(await agentTexts(conv)).toHaveLength(1);
  });

  it('C3: sin agente publicado lo dice', async () => {
    const conv = await makeConv();
    await say(conv, 'customer', 'hola');
    resolveAgent.mockResolvedValueOnce(null);
    expect(messageOf(await force(conv).expect(400))).toContain('publicado');
  });

  it('C4: no responde si está cerrado, bloqueado, fuera de 24 h o ya respondiendo', async () => {
    const cases = [
      { status: 'closed' },
      { blocked: true },
      { channel: 'instagram' },
      { agentLockUntil: new Date(Date.now() + 60_000) },
    ];
    for (const data of cases) {
      const conv = await makeConv(data);
      const old = new Date(Date.now() - 25 * 3600_000);
      await say(conv, 'customer', 'hola', { at: old });
      await force(conv).expect(409);
    }
    expect(generate).not.toHaveBeenCalled();
  });

  it('C5: respeta la empresa y a quien atiende el chat', async () => {
    const conv = await makeConv({
      autoReply: false,
      takenOverBy: new Types.ObjectId(),
      takenOverByName: 'Ana',
    });
    await say(conv, 'customer', 'hola');
    await http()
      .post(`/conversations/${String(conv._id)}/agent-reply`)
      .expect(401);
    await force(conv, other).expect(404);
    await force(conv, seller).expect(409);
    expect(generate).not.toHaveBeenCalled();
  });
});
