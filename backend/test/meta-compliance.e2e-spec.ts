import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { getModelToken } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { InstagramAccount } from '../src/instagram-accounts/instagram-account.schema';
import { MessengerAccount } from '../src/messenger-accounts/messenger-account.schema';
import { PushService } from '../src/push/push.service';
import { MessengerService } from '../src/messenger/messenger.service';
import { buildSignedRequest } from '../src/shared/meta-signed-request';
import { createApp, registerTenant, type Session } from './support/app';

const IG_SECRET = 'ig-secret-hu117';
const FB_SECRET = 'fb-secret-hu117';

describe('Desautorización y borrado de datos de Meta (HU117, e2e)', () => {
  let app: NestExpressApplication;
  let owner: Session;
  let ig: Model<InstagramAccount>;
  let ms: Model<MessengerAccount>;
  const prev = {
    ig: process.env.INSTAGRAM_APP_SECRET,
    fb: process.env.FACEBOOK_APP_SECRET,
  };
  const http = () => request(app.getHttpServer());
  const signed = (userId: string, secret: string) =>
    buildSignedRequest(
      {
        algorithm: 'HMAC-SHA256',
        user_id: userId,
        issued_at: Math.floor(Date.now() / 1000),
      },
      secret,
    );

  beforeAll(async () => {
    process.env.INSTAGRAM_APP_SECRET = IG_SECRET;
    process.env.FACEBOOK_APP_SECRET = FB_SECRET;
    app = await createApp();
    owner = await registerTenant(app, 'Tienda Meta');
    ig = app.get(getModelToken(InstagramAccount.name));
    ms = app.get(getModelToken(MessengerAccount.name));
    jest.spyOn(app.get(PushService), 'sendToTenant').mockResolvedValue(0);
  });

  afterAll(async () => {
    process.env.INSTAGRAM_APP_SECRET = prev.ig;
    process.env.FACEBOOK_APP_SECRET = prev.fb;
    await app.close();
  });

  const tid = () => new Types.ObjectId(owner.user.tenantId as string);

  it('C1: un signed_request inválido responde 400 y no toca nada', async () => {
    const acc = await ig.create({
      tenantId: tid(),
      label: 'IG',
      igBusinessAccountId: '1784',
      oauthUserId: 'ig-user-1',
      pageAccessToken: 'IG-TOKEN',
      active: true,
    });
    await http()
      .post('/meta/deauthorize?platform=instagram')
      .type('form')
      .send({ signed_request: signed('ig-user-1', 'otro-secreto') })
      .expect(400);
    await http().post('/meta/deauthorize').send({}).expect(400);
    const after = await ig.findById(acc._id).exec();
    expect(after?.active).toBe(true);
    expect(after?.pageAccessToken).toBe('IG-TOKEN');
  });

  it('C1: desautorizar desde Instagram desactiva la cuenta y borra el token', async () => {
    await http()
      .post('/meta/deauthorize?platform=instagram')
      .type('form')
      .send({ signed_request: signed('ig-user-1', IG_SECRET) })
      .expect(200, { success: true });
    const after = await ig.findOne({ oauthUserId: 'ig-user-1' }).exec();
    expect(after?.active).toBe(false);
    expect(after?.pageAccessToken).toBeUndefined();
    expect(after?.health).toBe('needs_reconnect');
  });

  it('C2: el borrado desde Facebook devuelve url y código, y la URL muestra el estado', async () => {
    await ms.create({
      tenantId: tid(),
      label: 'Página',
      pageId: '555',
      pageName: 'Mi Página',
      username: 'mipagina',
      oauthUserId: 'fb-user-9',
      pageAccessToken: 'PAGE-TOKEN',
      active: true,
    });
    const res = await http()
      .post('/meta/data-deletion?platform=facebook')
      .type('form')
      .send({ signed_request: signed('fb-user-9', FB_SECRET) })
      .expect(200);
    const body = res.body as { url: string; confirmation_code: string };
    expect(body.confirmation_code).toMatch(/^[\w-]{6,40}$/);
    expect(body.url).toContain(`/meta/data-deletion/${body.confirmation_code}`);

    const page = await ms.findOne({ oauthUserId: 'fb-user-9' }).exec();
    expect(page?.active).toBe(false);
    expect(page?.pageAccessToken).toBeUndefined();
    expect(page?.pageName).toBeUndefined();
    expect(page?.username).toBeUndefined();
    expect(page?.label).toBe('Cuenta desconectada');

    const status = await http()
      .get(`/meta/data-deletion/${body.confirmation_code}`)
      .expect(200);
    expect(status.headers['content-type']).toContain('text/html');
    expect(status.text).toContain('Solicitud de borrado completada');
    expect(status.text).toContain(body.confirmation_code);
    await http().get('/meta/data-deletion/no-existe-123').expect(404);
  });

  it('C3: eliminar una cuenta en Maya la desuscribe en Meta', async () => {
    const acc = await ms.create({
      tenantId: tid(),
      label: 'Otra página',
      pageId: '777',
      pageAccessToken: 'PAGE-2',
      active: true,
    });
    const unsub = jest
      .spyOn(app.get(MessengerService), 'unsubscribeWebhook')
      .mockResolvedValue(true);
    await http()
      .delete(`/messenger-accounts/${String(acc._id)}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .expect(200);
    expect(unsub).toHaveBeenCalledWith(
      expect.objectContaining({ pageId: '777', pageAccessToken: 'PAGE-2' }),
    );
  });
});
