import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { getModelToken } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { InstagramAccount } from '../src/instagram-accounts/instagram-account.schema';
import { MessengerAccount } from '../src/messenger-accounts/messenger-account.schema';
import { Conversation } from '../src/conversations/conversation.schema';
import { ConversionEvent } from '../src/conversions/conversion-event.schema';
import { ConversionsService } from '../src/conversions/conversions.service';
import { ShortLink } from '../src/links/link.schemas';
import { MetaGraphClient } from '../src/shared/meta-graph.client';
import { PushService } from '../src/push/push.service';
import { signMetaBody } from '../src/shared/meta-signature';
import { bearer, createApp, registerTenant, type Session } from './support/app';

const IG_SECRET = 'ig-secret-121';
const FB_SECRET = 'fb-secret-121';
const IG_USER = '17841400000121001';
const PAGE_ID = '55500012100';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('Anuncios a Instagram y Messenger (HU121, e2e)', () => {
  let app: NestExpressApplication;
  let owner: Session;
  let conversations: Model<Conversation>;
  let events: Model<ConversionEvent>;
  let msId: string;
  let graphPost: jest.SpyInstance;
  let graphGet: jest.SpyInstance;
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
  const msEvent = (event: object) =>
    signed('/messenger/webhook', FB_SECRET, {
      object: 'page',
      entry: [{ id: PAGE_ID, messaging: [event] }],
    });
  const igEvent = (event: object) =>
    signed('/ig/webhook', IG_SECRET, {
      object: 'instagram',
      entry: [{ id: IG_USER, messaging: [event] }],
    });
  const convOf = async (contact: string, until = (c: Conversation) => !!c) => {
    for (let i = 0; i < 80; i++) {
      const conv = await conversations
        .findOne({ tenantId: tid(), contact })
        .exec();
      if (conv && until(conv)) return conv;
      await wait(30);
    }
    return null;
  };

  beforeAll(async () => {
    process.env.INSTAGRAM_APP_SECRET = IG_SECRET;
    process.env.FACEBOOK_APP_SECRET = FB_SECRET;
    app = await createApp();
    owner = await registerTenant(app, 'Tienda HU121');
    conversations = app.get(getModelToken(Conversation.name));
    events = app.get(getModelToken(ConversionEvent.name));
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
    graphGet = jest.spyOn(graph, 'get').mockResolvedValue({ name: 'Cliente' });
    graphPost = jest
      .spyOn(graph, 'post')
      .mockResolvedValue({ message_id: 'mx' });
  });

  afterAll(async () => {
    process.env.INSTAGRAM_APP_SECRET = prev.ig;
    process.env.FACEBOOK_APP_SECRET = prev.fb;
    await app.close();
  });

  it('C1: un chat de Messenger desde un anuncio queda atribuido a ese anuncio', async () => {
    await msEvent({
      sender: { id: 'psid-ad' },
      recipient: { id: PAGE_ID },
      timestamp: Date.now(),
      message: {
        mid: 'ms-ad-1',
        text: 'Hola, vi su anuncio',
        referral: {
          ad_id: '120210000000001',
          source: 'ADS',
          type: 'OPEN_THREAD',
          ads_context_data: { ad_title: 'Promo diciembre' },
        },
      },
    });
    const conv = await convOf('psid-ad');
    expect(conv?.campaign).toMatchObject({
      kind: 'ad',
      id: '120210000000001',
      name: 'Promo diciembre',
    });
    expect(conv?.adReferral?.adId).toBe('120210000000001');
  });

  it('C2: lo mismo en Instagram, también con un referral suelto sobre un chat existente', async () => {
    await igEvent({
      sender: { id: 'igsid-ad' },
      recipient: { id: IG_USER },
      timestamp: Date.now(),
      message: {
        mid: 'ig-ad-1',
        text: 'Info',
        referral: { ad_id: '120210000000002', source: 'ADS' },
      },
    });
    const conv = await convOf('igsid-ad');
    expect(conv?.campaign).toMatchObject({ kind: 'ad', id: '120210000000002' });

    // Chat sin origen que luego toca un anuncio sin escribir.
    await igEvent({
      sender: { id: 'igsid-old' },
      recipient: { id: IG_USER },
      timestamp: Date.now(),
      message: { mid: 'ig-old-1', text: 'Hola' },
    });
    expect((await convOf('igsid-old'))?.campaign).toBeUndefined();
    await igEvent({
      sender: { id: 'igsid-old' },
      recipient: { id: IG_USER },
      timestamp: Date.now(),
      referral: { ad_id: '120210000000003', source: 'ADS' },
    });
    const later = await convOf('igsid-old', (c) => !!c.campaign);
    expect(later?.campaign).toMatchObject({
      kind: 'ad',
      id: '120210000000003',
    });
  });

  it('C3: un link m.me?ref= de Links cortos atribuye el chat a ese link', async () => {
    const links: Model<ShortLink> = app.get(getModelToken(ShortLink.name));
    const link = await links.create({
      tenantId: tid(),
      code: 'bioig',
      title: 'Link de la bio',
      destination: `https://m.me/${PAGE_ID}?ref=bio-2026`,
    });
    await msEvent({
      sender: { id: 'psid-ref' },
      recipient: { id: PAGE_ID },
      timestamp: Date.now(),
      postback: {
        mid: 'pb-ref',
        title: 'Empezar',
        payload: 'Empezar',
        referral: { ref: 'bio-2026', source: 'SHORTLINK', type: 'OPEN_THREAD' },
      },
    });
    const conv = await convOf('psid-ref');
    expect(conv?.campaign).toMatchObject({
      kind: 'link',
      id: String(link._id),
      name: 'Link de la bio',
    });
    // Un ref que no es de ningún link no atribuye nada.
    await msEvent({
      sender: { id: 'psid-ref-x' },
      recipient: { id: PAGE_ID },
      timestamp: Date.now(),
      message: { mid: 'm-x', text: 'Hola', referral: { ref: 'otro' } },
    });
    expect((await convOf('psid-ref-x'))?.campaign).toBeUndefined();
  });

  it('C4: con el envío activado, el chat y la venta de un anuncio de Messenger van a Meta', async () => {
    graphGet.mockResolvedValueOnce({ data: [{ id: 'ds-page-121' }] });
    const on = await http()
      .patch(`/messenger-accounts/${msId}/meta-conversions`)
      .send({ enabled: true })
      .set(bearer(owner))
      .expect(200);
    expect(on.body).toMatchObject({ enabled: true, datasetId: 'ds-page-121' });

    graphPost.mockClear();
    await msEvent({
      sender: { id: 'psid-buy' },
      recipient: { id: PAGE_ID },
      timestamp: Date.now(),
      message: {
        mid: 'ms-buy-1',
        text: 'Quiero comprar',
        referral: { ad_id: '120210000000009', source: 'ADS' },
      },
    });
    const conv = await convOf('psid-buy', (c) => !!c.customerId);
    let chat: ConversionEvent | null = null;
    for (let i = 0; i < 80 && !chat?.sentAt; i++) {
      chat = await events
        .findOne({
          tenantId: tid(),
          event: 'conversation',
          destination: 'meta',
        })
        .exec();
      await wait(30);
    }
    expect(chat).toMatchObject({ psid: 'psid-buy', status: 'sent' });

    await app.get(ConversionsService).report({
      tenantId: tid(),
      event: 'purchase',
      refType: 'lead',
      refId: new Types.ObjectId().toString(),
      customerId: conv!.customerId,
      value: 250,
      currency: 'PEN',
    });
    const calls = graphPost.mock.calls as [
      string,
      { json: { data: Record<string, unknown>[] } },
    ][];
    const sent = calls.filter((c) => c[0] === '/ds-page-121/events');
    const purchase = sent.find(
      (c) => c[1].json.data[0].event_name === 'Purchase',
    );
    expect(purchase?.[1].json.data[0]).toMatchObject({
      action_source: 'business_messaging',
      messaging_channel: 'messenger',
      user_data: { page_id: PAGE_ID, page_scoped_user_id: 'psid-buy' },
      custom_data: { currency: 'PEN', value: 250 },
    });
  });

  it('C5: Resultados por anuncio incluye Instagram y Messenger y filtra por canal', async () => {
    const all = await http()
      .get('/reports/ads?days=30')
      .set(bearer(owner))
      .expect(200);
    const rows = (all.body as { rows: { adId: string; channels: string[] }[] })
      .rows;
    expect(rows.find((r) => r.adId === '120210000000002')?.channels).toEqual([
      'instagram',
    ]);
    const onlyMs = await http()
      .get('/reports/ads?days=30&channel=messenger')
      .set(bearer(owner))
      .expect(200);
    const msRows = (onlyMs.body as { rows: { channels: string[] }[] }).rows;
    expect(msRows.length).toBeGreaterThan(0);
    expect(msRows.every((r) => r.channels.join() === 'messenger')).toBe(true);
  });
});
