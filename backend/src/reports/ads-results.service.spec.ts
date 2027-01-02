import { Types } from 'mongoose';
import { AdsResultsService, normalizeDays } from './ads-results.service';

const tenantId = new Types.ObjectId().toString();

function query(result: unknown) {
  const q: any = { exec: jest.fn().mockResolvedValue(result) };
  for (const m of ['select', 'lean']) q[m] = jest.fn().mockReturnValue(q);
  return q;
}

describe('AdsResultsService (HU114)', () => {
  const ana = new Types.ObjectId();
  const beto = new Types.ObjectId();
  const caro = new Types.ObjectId();
  let convModel: any;
  let leadModel: any;
  let stageModel: any;
  let eventModel: any;
  let saleModel: any;
  let service: AdsResultsService;

  beforeEach(() => {
    convModel = {
      aggregate: jest.fn().mockReturnValue(
        query([
          {
            _id: 'ad1',
            name: 'Demo gratis',
            chats: 3,
            customerIds: [ana, beto, caro],
            channels: ['whatsapp', 'messenger'],
          },
          { _id: 'ad2', name: 'Precios', chats: 1, customerIds: [] },
        ]),
      ),
    };
    leadModel = {
      find: jest.fn().mockReturnValue(
        query([
          { customerId: ana, stage: 'won', status: 'won', value: 490 },
          { customerId: beto, stage: 'qualified', status: 'open', value: 0 },
          { customerId: caro, stage: 'lost', status: 'lost', value: 900 },
        ]),
      ),
    };
    stageModel = { find: jest.fn().mockReturnValue(query([])) };
    eventModel = {
      find: jest.fn().mockReturnValue(
        query([
          // La misma compra del checkout guardada para Ignia y para Meta.
          {
            adId: 'ad2',
            refType: 'checkout',
            refId: 'chk1',
            destination: 'ignia',
            status: 'sent',
            value: 578.2,
          },
          {
            adId: 'ad2',
            refType: 'checkout',
            refId: 'chk1',
            destination: 'meta',
            status: 'sent',
            value: 578.2,
          },
          {
            adId: 'ad1',
            refType: 'lead',
            refId: 'l1',
            destination: 'meta',
            status: 'sent',
            value: 490,
          },
          {
            adId: 'ad1',
            refType: 'lead',
            refId: 'l2',
            destination: 'meta',
            status: 'failed',
            value: 0,
          },
        ]),
      ),
    };
    saleModel = { aggregate: jest.fn().mockReturnValue(query([])) };
    service = new AdsResultsService(
      convModel,
      leadModel,
      stageModel,
      eventModel,
      saleModel,
    );
  });

  it('C1/C2: una fila por anuncio con chats, calificados, ventas y monto', async () => {
    const res = await service.summary(tenantId, '30');
    const ad1 = res.rows.find((r) => r.adId === 'ad1')!;
    expect(ad1).toEqual({
      adId: 'ad1',
      name: 'Demo gratis',
      channels: ['messenger', 'whatsapp'],
      chats: 3,
      qualified: 2, // Ana (ganada) y Beto (calificado); Caro perdida no.
      sales: 1,
      amount: 490,
      sentToMeta: 1, // El fallido no cuenta (C4).
      storeOrders: 0,
      storeAmounts: [],
    });
  });

  it('C3: la compra del checkout cuenta una vez aunque fue a dos destinos', async () => {
    const res = await service.summary(tenantId, 30);
    const ad2 = res.rows.find((r) => r.adId === 'ad2')!;
    expect(ad2).toMatchObject({ sales: 1, amount: 578.2, sentToMeta: 1 });
    expect(res.totals).toEqual({
      chats: 4,
      qualified: 2,
      sales: 2,
      amount: 1068.2,
      sentToMeta: 2,
      storeOrders: 0,
      storeAmounts: [],
    });
  });

  it('HU154: suma los pedidos de la tienda aparte, también de un anuncio sin chats nuevos', async () => {
    convModel.findOne = jest
      .fn()
      .mockReturnValue(query({ lastAdReferral: { headline: 'Oferta' } }));
    saleModel.aggregate.mockReturnValue(
      query([
        {
          _id: { adId: 'ad1', currency: 'PEN' },
          orders: 2,
          amount: 178.1,
          channels: ['whatsapp'],
        },
        {
          _id: { adId: 'ad9', currency: 'USD' },
          orders: 1,
          amount: 20,
          channels: [null],
        },
      ]),
    );
    const res = await service.summary(tenantId, 30);
    // La venta ganada del embudo no cambia.
    expect(res.rows.find((r) => r.adId === 'ad1')).toMatchObject({
      sales: 1,
      amount: 490,
      storeOrders: 2,
      storeAmounts: [{ currency: 'PEN', amount: 178.1 }],
    });
    expect(res.rows.find((r) => r.adId === 'ad9')).toMatchObject({
      name: 'Oferta',
      chats: 0,
      channels: [],
      storeOrders: 1,
    });
    // Soles y dólares no se suman entre sí.
    expect(res.totals.storeAmounts).toEqual([
      { currency: 'PEN', amount: 178.1 },
      { currency: 'USD', amount: 20 },
    ]);
  });

  it('HU121: filtra por canal y descarta un canal desconocido', async () => {
    await service.summary(tenantId, 30, 'instagram');
    expect(convModel.aggregate.mock.calls[0][0][0].$match.channel).toBe(
      'instagram',
    );
    await service.summary(tenantId, 30, 'telegram');
    expect(
      convModel.aggregate.mock.calls[1][0][0].$match.channel,
    ).toBeUndefined();
  });

  it('C5: solo 7, 30 o 90 días; cualquier otro valor usa 30', async () => {
    expect(normalizeDays('7')).toBe(7);
    expect(normalizeDays(90)).toBe(90);
    expect(normalizeDays('15')).toBe(30);
    expect(normalizeDays(undefined)).toBe(30);
    const res = await service.summary(tenantId, '15');
    expect(res.days).toBe(30);
  });

  it('C6: todas las consultas van filtradas por el tenant', async () => {
    await service.summary(tenantId, 7);
    const tid = new Types.ObjectId(tenantId);
    expect(convModel.aggregate.mock.calls[0][0][0].$match.tenantId).toEqual(
      tid,
    );
    expect(leadModel.find.mock.calls[0][0].tenantId).toEqual(tid);
    expect(eventModel.find.mock.calls[0][0].tenantId).toEqual(tid);
    expect(stageModel.find.mock.calls[0][0].tenantId).toEqual(tid);
  });

  it('sin chats de anuncios devuelve vacío sin más consultas', async () => {
    convModel.aggregate.mockReturnValue(query([]));
    const res = await service.summary(tenantId);
    expect(res.rows).toEqual([]);
    expect(leadModel.find).not.toHaveBeenCalled();
  });
});
