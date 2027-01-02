import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { getModelToken } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { AiAgent } from '../src/ai-agents/ai-agent.schema';
import { AiService } from '../src/ai/ai.service';
import { Conversation } from '../src/conversations/conversation.schema';
import { Message } from '../src/conversations/message.schema';
import { ConversionsService } from '../src/conversions/conversions.service';
import { ConversionEvent } from '../src/conversions/conversion-event.schema';
import { PushService } from '../src/push/push.service';
import { MetaGraphClient } from '../src/shared/meta-graph.client';
import { AdSale } from '../src/store/ad-sale.schema';
import { StoreSalesService } from '../src/store/store-sales.service';
import { WooConnection } from '../src/store/woo-connection.schema';
import { WooConnectionService } from '../src/store/woo-connection.service';
import { WhatsAppAccount } from '../src/whatsapp-accounts/whatsapp-account.schema';
import { WhatsAppService } from '../src/whatsapp/whatsapp.service';
import { bearer, createApp, registerTenant, type Session } from './support/app';

const AD1 = '120210000000000001';
const AD2 = '120210000000000002';
const LINK = 'https://tienda-hu154.pe/reservar';
const DAY = 86_400_000;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('Anuncio de origen: del chat al enlace y a la venta (HU154, e2e)', () => {
  let app: NestExpressApplication;
  let owner: Session;
  let other: Session;
  let convs: Model<Conversation>;
  let msgs: Model<Message>;
  let events: Model<ConversionEvent>;
  let sales: Model<AdSale>;
  let conns: Model<WooConnection>;
  let account: string;
  let otherAccount: string;
  let sent: { to: string; body: string }[] = [];
  const prevSecret = process.env.FACEBOOK_APP_SECRET;
  const http = () => request(app.getHttpServer());
  const tid = (s = owner) => new Types.ObjectId(s.user.tenantId as string);
  let n = 0;

  const say = (
    from: string,
    o: { ad?: string; at?: number; id?: string; acc?: string; clid?: string },
  ) =>
    http()
      .post(`/wa/webhook/cloud/${o.acc ?? account}`)
      .send({
        entry: [
          {
            changes: [
              {
                value: {
                  contacts: [{ wa_id: from, profile: { name: 'Cliente' } }],
                  messages: [
                    {
                      from,
                      id: o.id ?? `wamid.hu154.${++n}`,
                      type: 'text',
                      text: { body: 'Quiero comprar' },
                      timestamp: String(
                        Math.floor((o.at ?? Date.now()) / 1000),
                      ),
                      ...(o.ad
                        ? {
                            referral: {
                              source_type: 'ad',
                              source_id: o.ad,
                              headline: `Anuncio ${o.ad.slice(-1)}`,
                              ...(o.clid ? { ctwa_clid: o.clid } : {}),
                            },
                          }
                        : {}),
                    },
                  ],
                },
              },
            ],
          },
        ],
      })
      .expect(200);
  /** Espera la respuesta número `count` a ese contacto. */
  const replyTo = async (to: string, count = 1) => {
    for (let i = 0; i < 150; i++) {
      const mine = sent.filter((s) => s.to === to);
      if (mine.length >= count) return mine[count - 1].body;
      await wait(30);
    }
    throw new Error(`Sin respuesta ${count}`);
  };
  const convOf = (contact: string, s = owner) =>
    convs
      .findOne({ tenantId: tid(s), contact })
      .lean()
      .exec();

  const setup = async (s: Session, phoneNumberId: string) => {
    const wa: Model<WhatsAppAccount> = app.get(
      getModelToken(WhatsAppAccount.name),
    );
    const acc = await wa.create({
      tenantId: tid(s),
      label: 'WA',
      provider: 'cloudapi',
      waPhoneNumberId: phoneNumberId,
      waAccessToken: 'WA-TOKEN',
      waBusinessAccountId: 'WABA-154',
      active: true,
    });
    const agents: Model<AiAgent> = app.get(getModelToken(AiAgent.name));
    await agents.create({
      tenantId: tid(s),
      createdBy: new Types.ObjectId(),
      name: 'Ventas',
      systemPrompt: `Para reservar envía ${LINK}`,
      provider: 'openai',
      ragEnabled: false,
      replyDelaySeconds: 0,
      published: true,
      accountIds: [acc._id],
      adLinks: { enabled: true, domains: ['tienda-hu154.pe'] },
    });
    return String(acc._id);
  };

  beforeAll(async () => {
    delete process.env.FACEBOOK_APP_SECRET;
    app = await createApp();
    owner = await registerTenant(app, 'Tienda HU154');
    other = await registerTenant(app, 'Otra HU154');
    convs = app.get(getModelToken(Conversation.name));
    msgs = app.get(getModelToken(Message.name));
    events = app.get(getModelToken(ConversionEvent.name));
    sales = app.get(getModelToken(AdSale.name));
    conns = app.get(getModelToken(WooConnection.name));
    account = await setup(owner, '154000001');
    otherAccount = await setup(other, '154000002');
    jest
      .spyOn(app.get(PushService), 'sendToTenant')
      .mockResolvedValue(undefined as never);
    const ai = app.get(AiService);
    jest.spyOn(ai, 'usesClaude').mockResolvedValue(false);
    jest.spyOn(ai, 'chatMessages').mockResolvedValue(`Reserva en ${LINK}`);
    jest
      .spyOn(app.get(WhatsAppService), 'sendMessage')
      .mockImplementation((to, body) => {
        sent.push({ to, body });
        return Promise.resolve(`out-154-${++n}`);
      });
    jest
      .spyOn(app.get(MetaGraphClient), 'post')
      .mockResolvedValue({ events_received: 1 });
  });
  beforeEach(() => {
    sent = [];
  });
  afterAll(async () => {
    jest.restoreAllMocks();
    if (prevSecret !== undefined) process.env.FACEBOOK_APP_SECRET = prevSecret;
    await app.close();
  });

  it('un segundo anuncio cambia el enlace, pero no el origen de los reportes', async () => {
    const from = '51900154001';
    await say(from, { ad: AD1, clid: 'clid-1', at: Date.now() - 2 * 3600_000 });
    expect(await replyTo(from)).toContain(
      `${LINK}?utm_source=agente_ia&utm_medium=whatsapp&utm_campaign=anuncios-meta&utm_content=${AD1}`,
    );
    await say(from, { ad: AD2 });
    const second = await replyTo(from, 2);
    expect(second).toContain(`utm_content=${AD2}`);
    expect(second).not.toContain('clid');
    const conv = await convOf(from);
    expect(conv?.adReferral?.adId).toBe(AD1);
    expect(conv?.campaign?.id).toBe(AD1);
    expect(conv?.lastAdReferral?.adId).toBe(AD2);
    // El clic del primero no se queda pegado al segundo.
    expect(conv?.lastAdReferral?.ctwaClid).toBeUndefined();

    // Llega tarde un mensaje más antiguo del primer anuncio: no lo pisa.
    await say(from, { ad: AD1, at: Date.now() - 3600_000 });
    expect(await replyTo(from, 3)).toContain(`utm_content=${AD2}`);
    // Y un mensaje normal conserva el anuncio.
    await say(from, {});
    expect(await replyTo(from, 4)).toContain(`utm_content=${AD2}`);
  });

  it('sin anuncio, o con uno vencido, el enlace sale como siempre', async () => {
    await say('51900154002', {});
    expect(await replyTo('51900154002')).toBe(`Reserva en ${LINK}`);
    await say('51900154003', { ad: AD1 });
    await replyTo('51900154003');
    await convs.updateOne(
      { contact: '51900154003' },
      { $set: { 'lastAdReferral.at': new Date(Date.now() - 31 * DAY) } },
    );
    await say('51900154003', {});
    expect(await replyTo('51900154003', 2)).toBe(`Reserva en ${LINK}`);
  });

  it('un chat anterior al cambio usa el anuncio que ya tenía', async () => {
    await say('51900154004', { ad: AD1 });
    await replyTo('51900154004');
    await convs.updateOne(
      { contact: '51900154004' },
      { $unset: { lastAdReferral: 1 } },
    );
    await say('51900154004', {});
    expect(await replyTo('51900154004', 2)).toContain(`utm_content=${AD1}`);
  });

  it('un mensaje repetido por Meta no se guarda dos veces', async () => {
    await say('51900154005', { ad: AD1, id: 'wamid.rep' });
    await replyTo('51900154005');
    await say('51900154005', { ad: AD1, id: 'wamid.rep' });
    await wait(300);
    const conv = await convOf('51900154005');
    expect(
      await msgs.countDocuments({
        conversationId: conv!._id,
        direction: 'in',
      }),
    ).toBe(1);
  });

  it('el mismo cliente en otra empresa no hereda el anuncio', async () => {
    await say('51900154001', { acc: otherAccount });
    expect(await replyTo('51900154001')).toBe(`Reserva en ${LINK}`);
    expect(
      (await convOf('51900154001', other))?.lastAdReferral,
    ).toBeUndefined();
  });

  it('si falla guardar el anuncio, el cliente recibe su respuesta', async () => {
    const from = '51900154006';
    const real = convs.updateOne.bind(convs) as unknown;
    const spy = jest.spyOn(convs, 'updateOne').mockImplementation(((
      f: unknown,
      u: { $set?: Record<string, unknown> },
      ...rest: unknown[]
    ) => {
      if (u?.$set && 'lastAdReferral' in u.$set)
        return { exec: () => Promise.reject(new Error('Mongo caído')) };
      return (real as (...a: unknown[]) => unknown)(f, u, ...rest);
    }) as never);
    await say(from, { ad: AD1 });
    expect(await replyTo(from)).toContain(LINK);
    spy.mockRestore();
    expect((await convOf(from))?.lastAdReferral).toBeUndefined();
  });

  describe('ventas de la tienda', () => {
    const order = (
      id: number,
      o: {
        status?: string;
        ad?: string;
        source?: string;
        phone?: string;
        at?: number;
      } = {},
    ) => ({
      id,
      status: o.status ?? 'processing',
      date_created_gmt: new Date(o.at ?? Date.now() - 3600_000)
        .toISOString()
        .slice(0, 19),
      total: '89.50',
      currency: 'PEN',
      billing: { phone: o.phone ?? '900 154 001' },
      meta_data: [
        {
          key: '_wc_order_attribution_utm_source',
          value: o.source ?? 'agente_ia',
        },
        { key: '_wc_order_attribution_utm_medium', value: 'whatsapp' },
        { key: '_wc_order_attribution_utm_content', value: o.ad ?? AD1 },
      ],
    });
    let ordersSince: jest.SpyInstance;
    let orders: ReturnType<typeof order>[] = [];
    const sync = async () => {
      await conns.updateOne(
        { tenantId: tid() },
        { $unset: { salesClaimedAt: 1 } },
      );
      await app.get(StoreSalesService).syncAll();
      return sales.countDocuments({ tenantId: tid() });
    };
    const report = async (s = owner) =>
      (await http().get('/reports/ads?days=30').set(bearer(s)).expect(200))
        .body as {
        rows: {
          adId: string;
          name: string;
          sales: number;
          storeOrders: number;
          storeAmounts: { currency: string; amount: number }[];
        }[];
        totals: { storeOrders: number };
      };

    beforeAll(async () => {
      await conns.create({
        tenantId: tid(),
        storeUrl: 'https://tienda-hu154.pe',
        consumerKey: 'x',
        consumerSecret: 'x',
      });
      ordersSince = jest
        .spyOn(app.get(WooConnectionService), 'ordersSince')
        .mockImplementation(() => Promise.resolve(orders as never));
    });

    it('suma los pedidos pagados del agente, una vez y por anuncio', async () => {
      orders = [
        order(1),
        order(2, { ad: AD2 }),
        order(3, { status: 'pending' }),
        order(4, { source: 'google' }),
      ];
      expect(await sync()).toBe(2);
      await sync();
      const r = await report();
      expect(r.totals.storeOrders).toBe(2);
      expect(r.rows.find((x) => x.adId === AD1)).toMatchObject({
        storeOrders: 1,
        sales: 0,
        storeAmounts: [{ currency: 'PEN', amount: 89.5 }],
      });
      // AD2 no abrió ningún chat nuevo: aparece igual, con su título.
      expect(r.rows.find((x) => x.adId === AD2)?.name).toBe('Anuncio 2');
      expect((await report(other)).totals.storeOrders).toBe(0);
      // Sin datos del comprador.
      expect(JSON.stringify(await sales.find().lean())).not.toContain(
        '154 001',
      );
      // Conversiones a Meta apagadas: no se avisa nada.
      expect(await events.countDocuments({ refType: 'store_order' })).toBe(0);
    });

    it('un pedido devuelto deja de contar', async () => {
      orders = [order(2, { ad: AD2, status: 'refunded' })];
      await sync();
      expect((await report()).totals.storeOrders).toBe(1);
    });

    it('con las conversiones activadas avisa la compra a Meta una sola vez', async () => {
      const wa: Model<WhatsAppAccount> = app.get(
        getModelToken(WhatsAppAccount.name),
      );
      await wa.updateOne(
        { _id: new Types.ObjectId(account) },
        { $set: { metaConversions: { enabled: true, datasetId: 'ds-154' } } },
      );
      orders = [
        order(10),
        // De otro comprador, sin chat de ese anuncio: no se puede atribuir.
        order(11, { phone: '911111111' }),
        // De hace más de 7 días: Meta lo rechazaría.
        order(12, { at: Date.now() - 8 * DAY }),
      ];
      await sync();
      await sync();
      const list = await events
        .find({ tenantId: tid(), refType: 'store_order' })
        .lean()
        .exec();
      expect(list).toHaveLength(1);
      expect(list[0]).toMatchObject({
        refId: 'tienda-hu154.pe:10',
        event: 'purchase',
        destination: 'meta',
        adId: AD1,
        ctwaClid: 'clid-1',
        value: 89.5,
        status: 'sent',
      });

      // Otro pedido del mismo monto es otra compra.
      orders = [order(13)];
      await sync();
      // El equipo marca ganada esa misma venta, redondeada: no va otra vez.
      const won = (phone: string) =>
        app.get(ConversionsService).report({
          tenantId: tid(),
          event: 'purchase',
          refType: 'lead',
          refId: new Types.ObjectId().toString(),
          phone,
          value: 90,
          destinations: ['meta'],
          referral: { adId: AD2, ctwaClid: `clid-${phone}`, sourceType: 'ad' },
        });
      expect(await won('+51900154001')).toBeNull();
      // La de otro cliente sí.
      expect(await won('+51900154099')).not.toBeNull();
      // Y al revés: si el equipo avisó primero, el pedido no repite.
      await say('51900154099', { ad: AD1, clid: 'clid-99' });
      await replyTo('51900154099');
      orders = [order(14, { phone: '900154099' })];
      await sync();
      expect(
        await events.distinct('refId', { refType: 'store_order' }),
      ).toEqual(['tienda-hu154.pe:10', 'tienda-hu154.pe:13']);
    });

    it('otra tienda con el mismo número de pedido no pisa la venta', async () => {
      await conns.updateOne(
        { tenantId: tid() },
        { $set: { storeUrl: 'https://segunda-hu154.pe' } },
      );
      const before = await sales.countDocuments({ tenantId: tid() });
      orders = [order(1, { status: 'cancelled' })];
      expect(await sync()).toBe(before);
    });

    it('dos servidores no leen la misma tienda a la vez', async () => {
      await sync();
      ordersSince.mockClear();
      await app.get(StoreSalesService).syncAll();
      expect(ordersSince).not.toHaveBeenCalled();
    });
  });
});
