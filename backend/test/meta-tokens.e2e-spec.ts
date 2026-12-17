import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { getModelToken } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { InstagramAccount } from '../src/instagram-accounts/instagram-account.schema';
import { WhatsAppAccount } from '../src/whatsapp-accounts/whatsapp-account.schema';
import { MetaTokenHealthService } from '../src/channel-health/meta-token-health.service';
import { createApp, registerTenant, type Session } from './support/app';

describe('Tokens de Meta cifrados en reposo (HU116, e2e)', () => {
  let app: NestExpressApplication;
  let owner: Session;
  let ig: Model<InstagramAccount>;
  let wa: Model<WhatsAppAccount>;

  beforeAll(async () => {
    app = await createApp();
    owner = await registerTenant(app, 'Tienda tokens');
    ig = app.get(getModelToken(InstagramAccount.name));
    wa = app.get(getModelToken(WhatsAppAccount.name));
  });
  afterAll(() => app.close());

  it('C2: la migración cifra los tokens en claro, ignora vacíos y es idempotente', async () => {
    const tid = new Types.ObjectId(owner.user.tenantId as string);
    const { insertedId: igId } = await ig.collection.insertOne({
      tenantId: tid,
      label: 'IG antiguo',
      igBusinessAccountId: '9001',
      pageAccessToken: 'IGAA-legacy',
      active: true,
    });
    await ig.collection.insertOne({
      tenantId: tid,
      label: 'IG vacío',
      pageAccessToken: '',
      active: true,
    });
    const { insertedId: waId } = await wa.collection.insertOne({
      tenantId: tid,
      label: 'WA antiguo',
      provider: 'cloudapi',
      waAccessToken: 'EAAG-legacy',
      active: true,
    });

    const health = app.get(MetaTokenHealthService);
    await expect(health.encryptLegacyTokens()).resolves.toBe(2);
    await expect(health.encryptLegacyTokens()).resolves.toBe(0);

    const rawIg = await ig.collection.findOne({ _id: igId });
    const rawWa = await wa.collection.findOne({ _id: waId });
    expect(String(rawIg?.pageAccessToken)).toMatch(/^v1:/);
    expect(String(rawWa?.waAccessToken)).toMatch(/^v1:/);
    expect((await ig.findById(igId).exec())?.pageAccessToken).toBe(
      'IGAA-legacy',
    );
    expect((await wa.findById(waId).exec())?.waAccessToken).toBe('EAAG-legacy');

    const res = await request(app.getHttpServer())
      .get('/instagram-accounts')
      .set('Authorization', `Bearer ${owner.token}`)
      .expect(200);
    const text = JSON.stringify(res.body);
    expect(text).not.toMatch(/IGAA|v1:|pageAccessToken/);
    expect(text).toContain('"hasToken":true');
  });
});
