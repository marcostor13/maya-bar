import { CampaignAttributionService } from '../campaign-attribution/campaign-attribution.service';
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { ConversationsService } from './conversations.service';
import { MediaUnderstandingService } from '../ai/media-understanding.service';
import { PushService } from '../push/push.service';
import { NativePushService } from '../notifications/push.service';
import { SuppressionService } from '../suppression/suppression.service';
import { BlockedContactsService } from './blocked-contacts.service';
import { EmailAccountsService } from '../email-accounts/email-accounts.service';
import { EmailTransportService } from '../email-accounts/email-transport.service';
import { Conversation } from './conversation.schema';
import { Message } from './message.schema';
import { WhatsAppService } from '../whatsapp/whatsapp.service';
import { InstagramService } from '../instagram/instagram.service';
import { MessengerService } from '../messenger/messenger.service';
import { WhatsAppAccountsService } from '../whatsapp-accounts/whatsapp-accounts.service';
import { InstagramAccountsService } from '../instagram-accounts/instagram-accounts.service';
import { MessengerAccountsService } from '../messenger-accounts/messenger-accounts.service';
import { AiAgentsService } from '../ai-agents/ai-agents.service';
import { UploadService } from '../upload/upload.service';
import { ConversationsGateway } from './conversations.gateway';
import { HandoffService } from './handoff.service';
import { LeadsService } from '../leads/leads.service';
import { ConversationAssignmentService } from './conversation-assignment.service';
import { ConversionsService } from '../conversions/conversions.service';

/** Asignación simulada: escribir le da el chat a quien escribe. */
const fakeAssignment = {
  ensureWriter: jest.fn(
    (
      conv: { autoReply: boolean; takenOverBy?: unknown },
      actor: { userId: string },
    ) => {
      conv.autoReply = false;
      conv.takenOverBy = new Types.ObjectId(actor.userId);
      return Promise.resolve(conv);
    },
  ),
  assertCanControl: jest.fn(),
  take: jest.fn(),
  note: jest.fn().mockResolvedValue(undefined),
  nameOf: jest.fn().mockResolvedValue('Ana'),
};

const tenantId = new Types.ObjectId().toString();
const userId = new Types.ObjectId().toString();
const convOid = new Types.ObjectId();
const customerOid = new Types.ObjectId();

function buildQuery(result: unknown) {
  const q: any = { exec: jest.fn().mockResolvedValue(result) };
  for (const m of ['populate', 'sort', 'limit', 'select'])
    q[m] = jest.fn().mockReturnValue(q);
  return q;
}

function makeConv(overrides: Record<string, unknown> = {}) {
  return {
    _id: convOid,
    tenantId: new Types.ObjectId(tenantId),
    channel: 'whatsapp',
    contact: '51999888777',
    contactName: 'Ana',
    accountId: new Types.ObjectId(),
    save: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  } as any;
}

function makeCustomer(overrides: Record<string, unknown> = {}) {
  return {
    _id: customerOid,
    name: 'Ana',
    tags: [],
    save: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  } as any;
}

describe('ConversationsService — contacto del CRM', () => {
  let service: ConversationsService;
  let convModel: any;
  let leads: any;
  let gateway: any;

  beforeEach(async () => {
    jest.clearAllMocks();
    convModel = { findOne: jest.fn().mockReturnValue(buildQuery(makeConv())) };
    leads = {
      upsertCustomer: jest.fn().mockResolvedValue(makeCustomer()),
      create: jest.fn().mockResolvedValue({ _id: new Types.ObjectId() }),
      findCustomer: jest.fn().mockResolvedValue(makeCustomer()),
      findByCustomer: jest.fn().mockResolvedValue([]),
      contactInfoByCustomer: jest.fn().mockResolvedValue(new Map()),
    };
    gateway = { emitConversation: jest.fn(), emitMessage: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConversationsService,
        { provide: getModelToken(Conversation.name), useValue: convModel },
        { provide: getModelToken(Message.name), useValue: {} },
        { provide: WhatsAppService, useValue: {} },
        { provide: InstagramService, useValue: {} },
        { provide: MessengerService, useValue: {} },
        { provide: WhatsAppAccountsService, useValue: {} },
        { provide: InstagramAccountsService, useValue: {} },
        { provide: MessengerAccountsService, useValue: {} },
        { provide: AiAgentsService, useValue: {} },
        { provide: MediaUnderstandingService, useValue: {} },
        { provide: UploadService, useValue: {} },
        { provide: ConversationsGateway, useValue: gateway },
        { provide: HandoffService, useValue: {} },
        { provide: LeadsService, useValue: leads },
        { provide: PushService, useValue: { sendToTenant: jest.fn() } },
        {
          provide: NativePushService,
          useValue: { sendToTenantModule: jest.fn() },
        },
        { provide: EmailAccountsService, useValue: {} },
        { provide: EmailTransportService, useValue: {} },
        { provide: ConversationAssignmentService, useValue: fakeAssignment },
        {
          provide: BlockedContactsService,
          useValue: { isBlocked: jest.fn().mockResolvedValue(false) },
        },
        {
          provide: CampaignAttributionService,
          useValue: { lookup: jest.fn().mockResolvedValue(null) },
        },
        {
          provide: SuppressionService,
          useValue: {
            isSuppressed: jest.fn().mockResolvedValue(false),
            setFor: jest.fn().mockResolvedValue({
              phones: new Set(),
              emails: new Set(),
              empty: true,
            }),
            matches: jest.fn().mockReturnValue(false),
            add: jest.fn(),
            removeByContact: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<ConversationsService>(ConversationsService);
  });

  it('saves the chat contact using the WhatsApp number and links it to the conversation', async () => {
    const conv = makeConv();
    convModel.findOne.mockReturnValue(buildQuery(conv));

    const res = await service.saveContact(
      String(convOid),
      tenantId,
      userId,
      'MANAGER',
      {},
    );

    expect(leads.upsertCustomer).toHaveBeenCalledWith(
      tenantId,
      userId,
      'MANAGER',
      {
        name: 'Ana',
        email: undefined,
        phone: '51999888777',
        source: 'whatsapp',
      },
    );
    expect(conv.customerId).toBe(customerOid);
    expect(conv.save).toHaveBeenCalled();
    expect(gateway.emitConversation).toHaveBeenCalled();
    expect(res.lead).toBeUndefined();
  });

  it('lets the operator override the name, tags and notes', async () => {
    const customer = makeCustomer({ tags: ['VIP'] });
    leads.upsertCustomer.mockResolvedValue(customer);

    await service.saveContact(String(convOid), tenantId, userId, 'MANAGER', {
      name: 'Ana Torres',
      tags: ['corporativo', 'VIP'],
      notes: 'Pide factura',
    });

    expect(customer.name).toBe('Ana Torres');
    // Las etiquetas se acumulan sin duplicar las que ya tenía.
    expect(customer.tags).toEqual(['VIP', 'corporativo']);
    expect(customer.notes).toBe('Pide factura');
    expect(customer.save).toHaveBeenCalled();
  });

  it('keeps the Instagram id in custom fields and sends no phone', async () => {
    const conv = makeConv({
      channel: 'instagram',
      contact: 'IGSID123',
      contactName: 'ana.ig',
    });
    convModel.findOne.mockReturnValue(buildQuery(conv));
    const customer = makeCustomer();
    leads.upsertCustomer.mockResolvedValue(customer);

    await service.saveContact(String(convOid), tenantId, userId, 'MANAGER', {});

    expect(leads.upsertCustomer.mock.calls[0][3].phone).toBeUndefined();
    expect(customer.customFields).toEqual({ instagramId: 'IGSID123' });
  });

  it('creates the follow-up opportunity when asked to', async () => {
    await service.saveContact(String(convOid), tenantId, userId, 'MANAGER', {
      createLead: true,
      leadValue: 1500,
    });

    expect(leads.create).toHaveBeenCalledWith(tenantId, userId, 'MANAGER', {
      customerId: String(customerOid),
      title: 'Seguimiento de Ana',
      value: 1500,
      source: 'whatsapp',
      conversationId: String(convOid),
    });
  });

  it('returns an empty card while the conversation has no contact saved', async () => {
    convModel.findOne.mockReturnValue(
      buildQuery(makeConv({ customerId: undefined })),
    );
    const card = await service.crmCard(String(convOid), tenantId);
    expect(card).toEqual({ customer: null, leads: [] });
    expect(leads.findCustomer).not.toHaveBeenCalled();
  });

  it('returns the linked contact with its opportunities', async () => {
    convModel.findOne.mockReturnValue(
      buildQuery(makeConv({ customerId: customerOid })),
    );
    leads.findByCustomer.mockResolvedValue([{ title: 'Evento' }]);
    // La ficha trae al responsable con su nombre, no solo su id.
    const populate = jest.fn().mockResolvedValue(undefined);
    leads.findCustomer.mockResolvedValue({ _id: customerOid, populate });

    const card = await service.crmCard(String(convOid), tenantId);

    expect(populate).toHaveBeenCalledWith('ownerId', 'name email');

    expect(leads.findCustomer).toHaveBeenCalledWith(
      String(customerOid),
      tenantId,
    );
    expect(card.leads).toHaveLength(1);
  });
});

describe('ConversationsService — clasificación y seguimiento', () => {
  let service: ConversationsService;
  let convModel: any;
  let leads: any;
  let gateway: any;

  let conversions: { metaEnabled: jest.Mock };

  const build = async (conv: any, customer: any, openLeads: any[] = []) => {
    jest.clearAllMocks();
    convModel = { findOne: jest.fn().mockReturnValue(buildQuery(conv)) };
    leads = {
      upsertCustomer: jest.fn().mockResolvedValue(customer),
      create: jest
        .fn()
        .mockResolvedValue({ _id: new Types.ObjectId(), stage: 'new' }),
      findCustomer: jest.fn().mockResolvedValue(customer),
      findByCustomer: jest.fn().mockResolvedValue(openLeads),
      contactInfoByCustomer: jest.fn().mockResolvedValue(new Map()),
      wonStageKey: jest.fn().mockResolvedValue('won'),
      markWon: jest
        .fn()
        .mockImplementation((id: string, _t, _u, _r, value: number) =>
          Promise.resolve({ _id: id, status: 'won', stage: 'won', value }),
        ),
    };
    conversions = { metaEnabled: jest.fn().mockResolvedValue(true) };
    gateway = { emitConversation: jest.fn(), emitMessage: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConversationsService,
        { provide: getModelToken(Conversation.name), useValue: convModel },
        { provide: getModelToken(Message.name), useValue: {} },
        { provide: WhatsAppService, useValue: {} },
        { provide: InstagramService, useValue: {} },
        { provide: MessengerService, useValue: {} },
        { provide: WhatsAppAccountsService, useValue: {} },
        { provide: InstagramAccountsService, useValue: {} },
        { provide: MessengerAccountsService, useValue: {} },
        { provide: AiAgentsService, useValue: {} },
        { provide: MediaUnderstandingService, useValue: {} },
        { provide: UploadService, useValue: {} },
        { provide: ConversationsGateway, useValue: gateway },
        { provide: HandoffService, useValue: {} },
        { provide: LeadsService, useValue: leads },
        { provide: PushService, useValue: { sendToTenant: jest.fn() } },
        {
          provide: NativePushService,
          useValue: { sendToTenantModule: jest.fn() },
        },
        { provide: EmailAccountsService, useValue: {} },
        { provide: EmailTransportService, useValue: {} },
        { provide: ConversationAssignmentService, useValue: fakeAssignment },
        {
          provide: BlockedContactsService,
          useValue: { isBlocked: jest.fn().mockResolvedValue(false) },
        },
        {
          provide: CampaignAttributionService,
          useValue: { lookup: jest.fn().mockResolvedValue(null) },
        },
        { provide: ConversionsService, useValue: conversions },
        {
          provide: SuppressionService,
          useValue: {
            isSuppressed: jest.fn().mockResolvedValue(false),
            setFor: jest.fn().mockResolvedValue({
              phones: new Set(),
              emails: new Set(),
              empty: true,
            }),
            matches: jest.fn().mockReturnValue(false),
            add: jest.fn(),
            removeByContact: jest.fn(),
          },
        },
      ],
    }).compile();
    service = module.get<ConversationsService>(ConversationsService);
  };

  // ─── venta desde el chat (HU110) ─────────────────────────────────────────

  it('HU110 C1: crea la oportunidad enlazada al chat y la gana con el monto', async () => {
    const conv = makeConv({ customerId: undefined });
    await build(conv, makeCustomer());

    const res = await service.markSale(
      String(convOid),
      tenantId,
      userId,
      'MANAGER',
      { value: 490, currency: 'PEN' },
    );

    expect(res.created).toBe(true);
    expect(leads.create.mock.calls[0][3]).toMatchObject({
      conversationId: String(convOid),
    });
    expect(leads.markWon).toHaveBeenCalledWith(
      expect.any(String),
      tenantId,
      userId,
      'MANAGER',
      490,
      'PEN',
    );
    expect(res.lead).toMatchObject({ status: 'won', value: 490 });
  });

  it('HU110 C2: gana la oportunidad abierta en vez de crear otra', async () => {
    const abierta = { _id: new Types.ObjectId(), status: 'open', stage: 'new' };
    await build(makeConv({ customerId: customerOid }), makeCustomer(), [
      abierta,
    ]);

    const res = await service.markSale(
      String(convOid),
      tenantId,
      userId,
      'MANAGER',
      { value: 99 },
    );

    expect(leads.create).not.toHaveBeenCalled();
    expect(leads.markWon.mock.calls[0][0]).toBe(String(abierta._id));
    expect(res.created).toBe(false);
  });

  it('HU110: sin etapa de ganado no crea la oportunidad', async () => {
    await build(makeConv({ customerId: customerOid }), makeCustomer());
    leads.wonStageKey.mockRejectedValue(new Error('sin etapa de ganado'));
    await expect(
      service.markSale(String(convOid), tenantId, userId, 'MANAGER', {
        value: 490,
      }),
    ).rejects.toThrow('sin etapa de ganado');
    expect(leads.create).not.toHaveBeenCalled();
    expect(leads.markWon).not.toHaveBeenCalled();
  });

  it('HU110 C4: dice si la venta irá a Meta Ads (chat de anuncio + envío activado)', async () => {
    await build(
      makeConv({
        customerId: customerOid,
        adReferral: { ctwaClid: 'ARclick', adId: '1' },
      }),
      makeCustomer(),
    );
    const res = await service.markSale(
      String(convOid),
      tenantId,
      userId,
      'MANAGER',
      { value: 490 },
    );
    expect(res.attribution).toEqual({ fromAd: true, metaEnabled: true });

    await build(makeConv({ customerId: customerOid }), makeCustomer());
    conversions.metaEnabled.mockResolvedValue(false);
    const sinAnuncio = await service.markSale(
      String(convOid),
      tenantId,
      userId,
      'MANAGER',
      { value: 490 },
    );
    expect(sinAnuncio.attribution).toEqual({
      fromAd: false,
      metaEnabled: false,
    });
  });

  it('crea el contacto al clasificar un chat que aún no lo tenía', async () => {
    const conv = makeConv({ customerId: undefined });
    const customer = makeCustomer({ tags: [] });
    await build(conv, customer);

    const res = await service.setTags(
      String(convOid),
      tenantId,
      userId,
      'TENANT_ADMIN',
      ['VIP'],
    );

    expect(leads.upsertCustomer).toHaveBeenCalled();
    expect(res.customer.tags).toEqual(['VIP']);
    // El chat queda enlazado al contacto recién creado.
    expect(conv.customerId).toBe(customerOid);
    expect(gateway.emitConversation).toHaveBeenCalled();
  });

  it('reemplaza las etiquetas en vez de acumularlas, y quita duplicados y vacíos', async () => {
    const customer = makeCustomer({ tags: ['Antigua'] });
    await build(makeConv({ customerId: customerOid }), customer);

    const res = await service.setTags(
      String(convOid),
      tenantId,
      userId,
      'TENANT_ADMIN',
      ['VIP', ' VIP ', '  ', 'Mayorista'],
    );

    expect(res.customer.tags).toEqual(['VIP', 'Mayorista']);
  });

  it('no deja pasar más etiquetas de las que caben en la ficha', async () => {
    const customer = makeCustomer();
    await build(makeConv({ customerId: customerOid }), customer);

    const muchas = Array.from({ length: 20 }, (_, i) => `t${i}`);
    const res = await service.setTags(
      String(convOid),
      tenantId,
      userId,
      'TENANT_ADMIN',
      muchas,
    );

    expect(res.customer.tags).toHaveLength(12);
  });

  it('manda el chat a seguimiento creando la oportunidad enlazada', async () => {
    const conv = makeConv({ customerId: undefined });
    await build(conv, makeCustomer());

    const res = await service.sendToPipeline(
      String(convOid),
      tenantId,
      userId,
      'TENANT_ADMIN',
      { stage: 'qualified' },
    );

    expect(res.created).toBe(true);
    expect(leads.create).toHaveBeenCalledWith(
      tenantId,
      userId,
      'TENANT_ADMIN',
      expect.objectContaining({
        customerId: String(customerOid),
        stage: 'qualified',
        conversationId: String(convOid),
        source: 'whatsapp',
      }),
    );
  });

  it('no duplica la oportunidad si el contacto ya tiene una abierta', async () => {
    const abierta = {
      _id: new Types.ObjectId(),
      status: 'open',
      stage: 'contacted',
    };
    await build(makeConv({ customerId: customerOid }), makeCustomer(), [
      abierta,
    ]);

    const res = await service.sendToPipeline(
      String(convOid),
      tenantId,
      userId,
      'TENANT_ADMIN',
      {},
    );

    expect(res.created).toBe(false);
    expect(res.lead).toBe(abierta);
    expect(leads.create).not.toHaveBeenCalled();
  });

  it('vuelve a crear si las anteriores están cerradas (ganada o perdida)', async () => {
    const cerrada = { _id: new Types.ObjectId(), status: 'won', stage: 'won' };
    await build(makeConv({ customerId: customerOid }), makeCustomer(), [
      cerrada,
    ]);

    const res = await service.sendToPipeline(
      String(convOid),
      tenantId,
      userId,
      'TENANT_ADMIN',
      {},
    );

    expect(res.created).toBe(true);
    expect(leads.create).toHaveBeenCalled();
  });
});
