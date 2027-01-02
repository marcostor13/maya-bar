import { ConfigService } from '@nestjs/config';
import { Types } from 'mongoose';
import { ConversionsService } from './conversions.service';
import { MetaApiError } from '../shared/meta-graph.client';

const tenantId = new Types.ObjectId().toString();
const customerId = new Types.ObjectId().toString();
const URL = 'https://ignia.site/api/conversions';

const referral = {
  ctwaClid: 'ARAbc123',
  adId: '120210000000000',
  sourceUrl: 'https://fb.me/anuncio',
};

function buildQuery(result: unknown) {
  return { exec: jest.fn().mockResolvedValue(result) };
}

/** Documento tal como lo devuelve `create`, con su `save()`. */
function makeDoc(overrides: Record<string, unknown> = {}) {
  return {
    _id: new Types.ObjectId(),
    tenantId: new Types.ObjectId(tenantId),
    event: 'lead',
    refType: 'lead',
    refId: 'lead-1',
    ctwaClid: referral.ctwaClid,
    adId: referral.adId,
    value: 0,
    currency: 'PEN',
    occurredAt: new Date('2026-09-22T10:00:00.000Z'),
    status: 'pending',
    attempts: 0,
    nextAttemptAt: new Date(),
    save: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  } as any;
}

function mockResponse(ok: boolean) {
  return {
    ok,
    text: jest.fn().mockResolvedValue(ok ? 'ok' : 'service unavailable'),
  } as unknown as Response;
}

describe('ConversionsService', () => {
  let service: ConversionsService;
  let model: any;
  let convModel: any;
  let customerModel: any;
  let waModel: any;
  let graph: { post: jest.Mock };
  let fetchSpy: jest.SpyInstance;

  function build(url = URL) {
    const config = {
      get: (key: string) =>
        key === 'CONVERSIONS_URL'
          ? url
          : key === 'CONVERSIONS_TOKEN'
            ? 'tok'
            : '',
    } as unknown as ConfigService;
    return new ConversionsService(
      model,
      convModel,
      customerModel,
      waModel,
      config,
      graph as any,
    );
  }

  beforeEach(() => {
    jest.clearAllMocks();
    model = {
      create: jest.fn().mockImplementation((data: any) => makeDoc(data)),
      find: jest.fn().mockReturnValue({
        // Compras de la otra vía (HU154): ninguna.
        exec: () => Promise.resolve([]),
        sort: () => ({ limit: () => buildQuery([]) }),
      }),
      findOneAndUpdate: jest.fn().mockReturnValue(buildQuery(null)),
    };
    convModel = { findOne: jest.fn().mockReturnValue(buildQuery(null)) };
    customerModel = { findOne: jest.fn().mockReturnValue(buildQuery(null)) };
    // Sin cuentas con el envío a Meta activado, salvo que la prueba lo diga.
    waModel = {
      find: jest.fn().mockReturnValue(buildQuery([])),
      findOne: jest.fn().mockReturnValue(buildQuery(null)),
      updateOne: jest.fn().mockReturnValue(buildQuery({})),
    };
    graph = { post: jest.fn().mockResolvedValue({ events_received: 1 }) };
    fetchSpy = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(mockResponse(true));
    service = build();
  });

  afterEach(() => fetchSpy.mockRestore());

  // ─── atribución ───────────────────────────────────────────────────────────

  it('does not report anything when the customer did not come from an ad', async () => {
    customerModel.findOne.mockReturnValue(
      buildQuery({ name: 'Ana', phone: '+51 991 172 822' }),
    );

    const result = await service.report({
      tenantId,
      event: 'purchase',
      refType: 'lead',
      refId: 'lead-1',
      customerId,
      value: 1200,
    });

    expect(result).toBeNull();
    expect(model.create).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('takes the attribution from the customer and posts it with the token', async () => {
    customerModel.findOne.mockReturnValue(
      buildQuery({
        name: 'Ana',
        phone: '+51 991 172 822',
        email: 'ana@t.c',
        adReferral: referral,
      }),
    );

    await service.report({
      tenantId,
      event: 'purchase',
      refType: 'lead',
      refId: 'lead-1',
      customerId,
      value: 1200,
      currency: 'PEN',
    });

    const [url, init] = fetchSpy.mock.calls[0];
    expect(String(url)).toBe(URL);
    expect((init as RequestInit).headers).toMatchObject({
      Authorization: 'Bearer tok',
    });
    const body = JSON.parse((init as RequestInit).body as string);
    expect(body).toMatchObject({
      event: 'purchase',
      ctwa_clid: referral.ctwaClid,
      ad_id: referral.adId,
      value: 1200,
      currency: 'PEN',
      contact: { name: 'Ana', phone: '+51 991 172 822', email: 'ana@t.c' },
      reference: { type: 'lead', id: 'lead-1' },
    });
  });

  it('falls back to the WhatsApp chat of that phone number when the contact has no attribution', async () => {
    convModel.findOne.mockReturnValue(buildQuery({ adReferral: referral }));

    await service.report({
      tenantId,
      event: 'schedule',
      refType: 'reservation',
      refId: 'res-1',
      phone: '991172822',
      name: 'Ana',
    });

    // El chat se busca por el número normalizado, que es como lo guarda WhatsApp.
    expect(convModel.findOne).toHaveBeenCalledWith(
      expect.objectContaining({ channel: 'whatsapp', contact: '51991172822' }),
    );
    expect(model.create).toHaveBeenCalledTimes(1);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  // ─── entrega ──────────────────────────────────────────────────────────────

  it('marks the event as sent once the endpoint accepts it', async () => {
    customerModel.findOne.mockReturnValue(buildQuery({ adReferral: referral }));

    const doc = await service.report({
      tenantId,
      event: 'lead',
      refType: 'lead',
      refId: 'lead-1',
      customerId,
    });

    expect(doc?.status).toBe('sent');
    expect(doc?.sentAt).toBeInstanceOf(Date);
  });

  it('keeps the event pending with a later retry when the endpoint fails', async () => {
    fetchSpy.mockResolvedValue(mockResponse(false));
    customerModel.findOne.mockReturnValue(buildQuery({ adReferral: referral }));

    const doc = await service.report({
      tenantId,
      event: 'lead',
      refType: 'lead',
      refId: 'lead-1',
      customerId,
    });

    expect(doc?.status).toBe('pending');
    expect(doc?.attempts).toBe(1);
    expect(doc?.lastError).toContain('HTTP');
    expect(doc!.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('records the event without calling out when there is no endpoint configured', async () => {
    service = build('');
    customerModel.findOne.mockReturnValue(buildQuery({ adReferral: referral }));

    const doc = await service.report({
      tenantId,
      event: 'lead',
      refType: 'lead',
      refId: 'lead-1',
      customerId,
    });

    expect(doc?.status).toBe('pending');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('does not report the same business fact twice', async () => {
    customerModel.findOne.mockReturnValue(buildQuery({ adReferral: referral }));
    model.create.mockRejectedValue({ code: 11000 });

    const doc = await service.report({
      tenantId,
      event: 'lead',
      refType: 'lead',
      refId: 'lead-1',
      customerId,
    });

    expect(doc).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  // ─── embudo ───────────────────────────────────────────────────────────────

  it('maps the funnel stages that count as a conversion', async () => {
    customerModel.findOne.mockReturnValue(buildQuery({ adReferral: referral }));
    const lead = {
      _id: new Types.ObjectId(),
      tenantId,
      customerId,
      stage: 'qualified',
      value: 800,
      currency: 'PEN',
      title: 'Aula virtual',
    };

    await service.reportLeadStage(lead, 'contacted');
    expect(model.create.mock.calls[0][0]).toMatchObject({ event: 'lead' });

    await service.reportLeadStage({ ...lead, stage: 'won' }, 'negotiation');
    expect(model.create.mock.calls[1][0]).toMatchObject({ event: 'purchase' });
  });

  it('reports a purchase for a won stage with a custom key (HU110)', async () => {
    customerModel.findOne.mockReturnValue(buildQuery({ adReferral: referral }));
    await service.reportLeadStage(
      {
        _id: new Types.ObjectId(),
        tenantId,
        customerId,
        stage: 'cerrado',
        status: 'won',
        value: 490,
      },
      'negotiation',
    );
    expect(model.create.mock.calls[0][0]).toMatchObject({
      event: 'purchase',
      value: 490,
    });
  });

  it('HU112 C1: waits for the amount before reporting a won lead', async () => {
    customerModel.findOne.mockReturnValue(buildQuery({ adReferral: referral }));
    const lead = {
      _id: new Types.ObjectId(),
      tenantId,
      customerId,
      stage: 'won',
      status: 'won',
      value: 0,
    };

    expect(await service.reportLeadStage(lead, 'proposal')).toBeNull();
    expect(model.create).not.toHaveBeenCalled();

    await service.reportWonValue({ ...lead, value: 490 });
    expect(model.create.mock.calls[0][0]).toMatchObject({
      event: 'purchase',
      value: 490,
    });
  });

  it('HU112: reportWonValue ignores leads that are not won', async () => {
    expect(
      await service.reportWonValue({
        _id: new Types.ObjectId(),
        tenantId,
        stage: 'proposal',
        status: 'open',
        value: 490,
      }),
    ).toBeNull();
    expect(model.create).not.toHaveBeenCalled();
  });

  it('says whether the company sends conversions to Meta (HU110)', async () => {
    expect(await service.metaEnabled(tenantId)).toBe(false);
    waModel.find.mockReturnValue(buildQuery([{ _id: new Types.ObjectId() }]));
    expect(await service.metaEnabled(tenantId)).toBe(true);
  });

  it('ignores the stages that are not a conversion', async () => {
    const lead = {
      _id: new Types.ObjectId(),
      tenantId,
      customerId,
      stage: 'proposal',
    };

    expect(await service.reportLeadStage(lead, 'contacted')).toBeNull();
    expect(model.create).not.toHaveBeenCalled();
  });

  // ─── Meta Ads (HU109) ─────────────────────────────────────────────────────

  describe('Meta destination', () => {
    const accountId = new Types.ObjectId();
    const account = {
      _id: accountId,
      waAccessToken: 'wa-token',
      waBusinessAccountId: 'WABA1',
      metaConversions: { enabled: true, datasetId: 'DS1' },
    };

    beforeEach(() => {
      waModel.find.mockReturnValue(buildQuery([{ _id: accountId }]));
      waModel.findOne.mockReturnValue(buildQuery(account));
    });

    const metaCreates = () =>
      model.create.mock.calls
        .map((c: any[]) => c[0])
        .filter((d: any) => d.destination === 'meta');

    it('posts a business messaging Purchase to the dataset without contact data', async () => {
      customerModel.findOne.mockReturnValue(
        buildQuery({
          name: 'Ana',
          phone: '+51 991 172 822',
          email: 'ana@t.c',
          adReferral: referral,
        }),
      );

      await service.report({
        tenantId,
        event: 'purchase',
        refType: 'lead',
        refId: 'lead-1',
        customerId,
        value: 1200,
        currency: 'PEN',
      });

      expect(graph.post).toHaveBeenCalledTimes(1);
      const [path, opts] = graph.post.mock.calls[0];
      expect(path).toBe('/DS1/events');
      expect(opts.accessToken).toBe('wa-token');
      const event = opts.json.data[0];
      expect(event).toMatchObject({
        event_name: 'Purchase',
        action_source: 'business_messaging',
        messaging_channel: 'whatsapp',
        user_data: {
          whatsapp_business_account_id: 'WABA1',
          ctwa_clid: 'ARAbc123',
        },
        custom_data: { currency: 'PEN', value: 1200 },
      });
      expect(typeof event.event_time).toBe('number');
      // Ningún dato de contacto sale hacia Meta.
      const raw = JSON.stringify(opts.json);
      expect(raw).not.toContain('Ana');
      expect(raw).not.toContain('991');
      expect(raw).not.toContain('ana@t.c');
    });

    it('maps each conversion to its Meta event and skips schedule', async () => {
      customerModel.findOne.mockReturnValue(
        buildQuery({ adReferral: referral }),
      );
      for (const event of [
        'conversation',
        'lead',
        'purchase',
        'schedule',
      ] as const)
        await service.report({
          tenantId,
          event,
          refType: 'lead',
          refId: `r-${event}`,
          customerId,
        });

      const names = graph.post.mock.calls.map(
        (c) => c[1].json.data[0].event_name,
      );
      expect(names).toEqual(['LeadSubmitted', 'QualifiedLead', 'Purchase']);
      expect(metaCreates().map((d: any) => d.event)).toEqual([
        'conversation',
        'lead',
        'purchase',
      ]);
    });

    it('creates one event per destination and never sends the chat event to Ignia', async () => {
      customerModel.findOne.mockReturnValue(
        buildQuery({ adReferral: referral }),
      );

      await service.report({
        tenantId,
        event: 'lead',
        refType: 'lead',
        refId: 'lead-1',
        customerId,
      });
      expect(
        model.create.mock.calls.map((c: any[]) => c[0].destination),
      ).toEqual(['ignia', 'meta']);
      expect(fetchSpy).toHaveBeenCalledTimes(1);

      model.create.mockClear();
      fetchSpy.mockClear();
      await service.report({
        tenantId,
        event: 'conversation',
        refType: 'conversation',
        refId: 'conv-1',
        referral,
        waAccountId: accountId,
      });
      expect(
        model.create.mock.calls.map((c: any[]) => c[0].destination),
      ).toEqual(['meta']);
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('prefers the account the chat came through', async () => {
      const other = new Types.ObjectId();
      waModel.find.mockReturnValue(
        buildQuery([{ _id: other }, { _id: accountId }]),
      );

      await service.report({
        tenantId,
        event: 'conversation',
        refType: 'conversation',
        refId: 'conv-1',
        referral,
        waAccountId: accountId,
      });

      expect(String(metaCreates()[0].waAccountId)).toBe(String(accountId));
    });

    it('uses the account of the ad chat when the attribution comes from the contact', async () => {
      const other = new Types.ObjectId();
      waModel.find.mockReturnValue(
        buildQuery([{ _id: other }, { _id: accountId }]),
      );
      customerModel.findOne.mockReturnValue(
        buildQuery({ adReferral: referral }),
      );
      convModel.findOne.mockReturnValue(buildQuery({ accountId }));

      await service.report({
        tenantId,
        event: 'purchase',
        refType: 'lead',
        refId: 'lead-1',
        customerId,
        value: 100,
      });

      expect(convModel.findOne).toHaveBeenCalledWith(
        expect.objectContaining({ 'adReferral.ctwaClid': referral.ctwaClid }),
      );
      expect(String(metaCreates()[0].waAccountId)).toBe(String(accountId));
    });

    it('still queues for Meta when queuing for Ignia fails', async () => {
      customerModel.findOne.mockReturnValue(
        buildQuery({ adReferral: referral }),
      );
      model.create
        .mockRejectedValueOnce(new Error('Mongo caído'))
        .mockImplementation((data: any) => makeDoc(data));

      await service.report({
        tenantId,
        event: 'lead',
        refType: 'lead',
        refId: 'lead-1',
        customerId,
      });

      expect(metaCreates()).toHaveLength(1);
      expect(graph.post).toHaveBeenCalledTimes(1);
    });

    it('keeps the event pending when the network fails', async () => {
      graph.post.mockRejectedValue(new TypeError('fetch failed'));
      const doc = await service.report({
        tenantId,
        event: 'conversation',
        refType: 'conversation',
        refId: 'conv-1',
        referral,
      });
      expect(doc?.status).toBe('pending');
      expect(doc!.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());
    });

    it('does not queue anything for Meta when no account has it enabled', async () => {
      waModel.find.mockReturnValue(buildQuery([]));

      const doc = await service.report({
        tenantId,
        event: 'conversation',
        refType: 'conversation',
        refId: 'conv-1',
        referral,
      });

      expect(doc).toBeNull();
      expect(model.create).not.toHaveBeenCalled();
      expect(graph.post).not.toHaveBeenCalled();
    });

    it('does not queue for Meta when the referral has no ctwa_clid', async () => {
      await service.report({
        tenantId,
        event: 'conversation',
        refType: 'conversation',
        refId: 'conv-1',
        referral: { adId: '120' },
      });
      expect(metaCreates()).toHaveLength(0);
    });

    it('gives up on events older than 7 days without calling Meta', async () => {
      const doc = await service.report({
        tenantId,
        event: 'conversation',
        refType: 'conversation',
        refId: 'conv-1',
        referral,
        occurredAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
      });

      expect(graph.post).not.toHaveBeenCalled();
      expect(doc?.status).toBe('failed');
      expect(doc?.lastError).toContain('7 días');
    });

    it('records the Meta rejection on the account and retries later', async () => {
      graph.post.mockRejectedValue(
        new MetaApiError('(#200) Permissions error', 403),
      );

      const doc = await service.report({
        tenantId,
        event: 'conversation',
        refType: 'conversation',
        refId: 'conv-1',
        referral,
      });

      expect(doc?.status).toBe('pending');
      expect(doc?.attempts).toBe(1);
      const [, update] = waModel.updateOne.mock.calls[0];
      expect(update.$set['metaConversions.lastError']).toContain('Permissions');
    });

    it('counts the accepted event and clears the last error', async () => {
      const doc = await service.report({
        tenantId,
        event: 'conversation',
        refType: 'conversation',
        refId: 'conv-1',
        referral,
      });

      expect(doc?.status).toBe('sent');
      const [, update] = waModel.updateOne.mock.calls[0];
      expect(update.$inc).toEqual({ 'metaConversions.sent': 1 });
      expect(update.$unset).toHaveProperty(['metaConversions.lastError']);
    });

    it('gives up when the account no longer has the Meta delivery enabled', async () => {
      waModel.findOne.mockReturnValue(
        buildQuery({ ...account, metaConversions: { enabled: false } }),
      );

      const doc = await service.report({
        tenantId,
        event: 'conversation',
        refType: 'conversation',
        refId: 'conv-1',
        referral,
      });

      expect(doc?.status).toBe('failed');
      expect(graph.post).not.toHaveBeenCalled();
    });
  });

  // ─── migración ────────────────────────────────────────────────────────────

  it('migrates legacy events to Ignia and drops the old unique index', async () => {
    const dropIndex = jest.fn().mockResolvedValue(undefined);
    model.updateMany = jest.fn().mockReturnValue(buildQuery({}));
    model.collection = { dropIndex };

    await service.onModuleInit();

    expect(model.updateMany).toHaveBeenCalledWith(
      { destination: { $exists: false } },
      { $set: { destination: 'ignia' } },
    );
    expect(dropIndex).toHaveBeenCalledWith(
      'tenantId_1_event_1_refType_1_refId_1',
    );
  });

  it('only sweeps Meta events when Ignia has no endpoint', async () => {
    service = build('');
    await service.flushPending();
    expect(model.find).toHaveBeenCalledWith(
      expect.objectContaining({ destination: { $in: ['meta'] } }),
    );
  });
});
