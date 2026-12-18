import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { WhatsAppAccount } from '../src/whatsapp-accounts/whatsapp-account.schema';
import { MetaApiError, MetaGraphClient } from '../src/shared/meta-graph.client';
import { signMetaBody } from '../src/shared/meta-signature';
import {
  bearer,
  createApp,
  createUser,
  registerTenant,
  type Session,
} from './support/app';

const WABA = '310000000000001';
const PHONE_ID = '320000000000001';
const SECRET = 'fb-secret-hu125';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Alta de WhatsApp robusta (HU125), con Graph simulado: eventos del popup,
 * alta pendiente, PIN propio y heredado, reintento con PIN del usuario,
 * estado de Meta y avisos de cuenta por webhook firmado.
 */
describe('Alta de WhatsApp con Embedded Signup (HU125, e2e)', () => {
  let app: NestExpressApplication;
  let a: Session;
  let b: Session;
  let accounts: Model<WhatsAppAccount>;
  let graphPost: jest.SpyInstance;
  /** PIN que Meta acepta en /register; null = acepta cualquiera. */
  let acceptedPin: string | null = null;
  const prev = {
    id: process.env.FACEBOOK_APP_ID,
    secret: process.env.FACEBOOK_APP_SECRET,
    api: process.env.PUBLIC_API_URL,
  };
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    process.env.FACEBOOK_APP_ID = '800000000125';
    process.env.FACEBOOK_APP_SECRET = SECRET;
    process.env.PUBLIC_API_URL = 'http://api.test';
    app = await createApp();
    a = await registerTenant(app, 'WA Alta A');
    b = await registerTenant(app, 'WA Alta B');
    accounts = app.get(getModelToken(WhatsAppAccount.name));
    const graph = app.get(MetaGraphClient);
    jest.spyOn(graph, 'get').mockImplementation((path: string) => {
      if (path === '/oauth/access_token')
        return Promise.resolve({
          access_token: 'BIZ-TOKEN',
          expires_in: 5_184_000,
        });
      if (path === `/${PHONE_ID}`)
        return Promise.resolve({
          display_phone_number: '+51 999 111 222',
          verified_name: 'Tienda HU125',
          name_status: 'PENDING_REVIEW',
          quality_rating: 'GREEN',
          messaging_limit_tier: 'TIER_250',
        });
      if (path === `/${WABA}`)
        return Promise.resolve({ account_review_status: 'PENDING' });
      return Promise.resolve({ data: [] });
    });
    graphPost = jest
      .spyOn(graph, 'post')
      .mockImplementation(
        (path: string, opts?: { json?: { pin?: string } }) => {
          if (
            path.endsWith('/register') &&
            acceptedPin &&
            opts?.json?.pin !== acceptedPin
          )
            return Promise.reject(
              new MetaApiError('Two step verification PIN Mismatch', 400, {
                error: { code: 133005 },
              }),
            );
          return Promise.resolve({ success: true });
        },
      );
  });

  afterAll(async () => {
    process.env.FACEBOOK_APP_ID = prev.id;
    process.env.FACEBOOK_APP_SECRET = prev.secret;
    process.env.PUBLIC_API_URL = prev.api;
    await app.close();
  });

  const event = (s: Session, body: Record<string, unknown>) =>
    http()
      .post('/whatsapp-accounts/oauth/session-event')
      .set(bearer(s))
      .send(body);
  const pending = async (s: Session) =>
    (
      (
        await http()
          .get('/whatsapp-accounts/oauth/pending')
          .set(bearer(s))
          .expect(200)
      ).body as { pending: { wabaId: string; metaConfirmed: boolean } | null }
    ).pending;

  it('C2/C5: FINISH sin código deja un alta pendiente solo para su empresa; Meta la confirma por webhook', async () => {
    await event(a, {
      event: 'CANCEL',
      step: 'PHONE_NUMBER_VERIFICATION',
    }).expect(201);
    await event(a, { event: 'ERROR', errorMessage: 'x'.repeat(301) }).expect(
      400,
    );
    await event(a, {
      event: 'FINISH',
      wabaId: WABA,
      phoneNumberId: PHONE_ID,
    }).expect(201);
    await event(a, { event: 'NO_CODE', wabaId: WABA }).expect(201);

    expect(await pending(a)).toMatchObject({
      wabaId: WABA,
      metaConfirmed: false,
    });
    expect(await pending(b)).toBeNull();

    // Meta avisa por webhook que la app quedó instalada en esa WABA.
    const body = JSON.stringify({
      object: 'whatsapp_business_account',
      entry: [
        {
          id: WABA,
          changes: [
            {
              field: 'account_update',
              value: {
                event: 'PARTNER_APP_INSTALLED',
                waba_info: { waba_id: WABA },
              },
            },
          ],
        },
      ],
    });
    await http()
      .post('/wa/webhook/cloud')
      .set('Content-Type', 'application/json')
      .set('X-Hub-Signature-256', signMetaBody(body, SECRET))
      .send(body)
      .expect(200);
    await wait(150);
    expect(await pending(a)).toMatchObject({ metaConfirmed: true });
  });

  it('C5: un rol sin gestión no puede registrar eventos ni ver el pendiente', async () => {
    const seller = await createUser(app, a, 'MARKETING');
    await http()
      .get('/whatsapp-accounts/oauth/pending')
      .set(bearer(seller))
      .expect(403);
    await event(seller, { event: 'OPEN' }).expect(403);
  });

  it('C3: conectar registra con PIN propio, guarda estado y quita el pendiente; el PIN no sale en la lista', async () => {
    const res = await http()
      .post('/whatsapp-accounts/oauth/connect')
      .set(bearer(a))
      .send({ code: 'CODE', wabaId: WABA, phoneNumberId: PHONE_ID })
      .expect(201);
    const acc = res.body as {
      _id: string;
      setup: { registered: boolean; webhook: boolean };
      metaStatus: Record<string, unknown>;
      registrationPin?: string;
    };
    expect(acc.setup).toMatchObject({ registered: true, webhook: true });
    expect(acc.metaStatus).toMatchObject({
      accountReview: 'PENDING',
      nameStatus: 'PENDING_REVIEW',
      paymentMethod: false,
    });
    expect(acc.registrationPin).toBeUndefined();
    const calls = graphPost.mock.calls as [string, { json: { pin: string } }][];
    const reg = calls.find(([p]) => p === `/${PHONE_ID}/register`);
    const pin = reg![1].json.pin;
    expect(pin).toMatch(/^\d{6}$/);
    expect(pin).not.toBe('112233');

    expect(await pending(a)).toBeNull();
    const list = await http()
      .get('/whatsapp-accounts')
      .set(bearer(a))
      .expect(200);
    expect(JSON.stringify(list.body)).not.toContain(pin);

    // El PIN solo se ve pidiéndolo, y solo en su empresa.
    const shown = await http()
      .get(`/whatsapp-accounts/${acc._id}/pin`)
      .set(bearer(a))
      .expect(200);
    expect(shown.body).toEqual({ pin });
    await http()
      .get(`/whatsapp-accounts/${acc._id}/pin`)
      .set(bearer(b))
      .expect(404);
  });

  it('C3: con otro PIN en el número pide el PIN y lo acepta al reintentar', async () => {
    acceptedPin = '246810';
    const acc = await accounts.findOne({ waPhoneNumberId: PHONE_ID }).exec();
    await accounts
      .updateOne({ _id: acc!._id }, { $set: { 'setup.registered': false } })
      .exec();
    const fail = await http()
      .post(`/whatsapp-accounts/${String(acc!._id)}/setup/retry`)
      .set(bearer(a))
      .send({})
      .expect(201);
    expect(
      (fail.body as { setup: Record<string, unknown> }).setup,
    ).toMatchObject({
      registered: false,
      needsPin: true,
    });
    await http()
      .post(`/whatsapp-accounts/${String(acc!._id)}/setup/retry`)
      .set(bearer(a))
      .send({ pin: '12' })
      .expect(400);
    const ok = await http()
      .post(`/whatsapp-accounts/${String(acc!._id)}/setup/retry`)
      .set(bearer(a))
      .send({ pin: '246810' })
      .expect(201);
    expect((ok.body as { setup: Record<string, unknown> }).setup).toMatchObject(
      {
        registered: true,
      },
    );
    acceptedPin = null;
  });

  it('C4: los avisos firmados de revisión y nombre actualizan el estado; sin firma no', async () => {
    const send = (
      field: string,
      value: Record<string, unknown>,
      sign = SECRET,
    ) => {
      const body = JSON.stringify({
        object: 'whatsapp_business_account',
        entry: [{ id: WABA, changes: [{ field, value }] }],
      });
      return http()
        .post('/wa/webhook/cloud')
        .set('Content-Type', 'application/json')
        .set('X-Hub-Signature-256', signMetaBody(body, sign))
        .send(body)
        .expect(200);
    };
    await send('account_review_update', { decision: 'REJECTED' }, 'otro');
    await send('phone_number_name_update', {
      display_phone_number: '51999111222',
      decision: 'APPROVED',
      requested_verified_name: 'Tienda HU125',
    });
    await send('account_review_update', { decision: 'APPROVED' });
    await wait(200);
    const acc = await accounts
      .findOne({ waPhoneNumberId: PHONE_ID })
      .lean()
      .exec();
    expect(acc?.metaStatus).toMatchObject({
      accountReview: 'APPROVED',
      nameStatus: 'APPROVED',
    });
  });
});
