import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { getModelToken } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { Tenant } from '../src/tenants/tenant.schema';
import { Customer } from '../src/customers/customer.schema';
import { Lead } from '../src/leads/lead.schema';
import { Conversation } from '../src/conversations/conversation.schema';
import { Message } from '../src/conversations/message.schema';
import {
  bearer,
  createApp,
  createUser,
  registerTenant,
  type Session,
} from './support/app';

interface MineRes {
  slug: string;
  profile: Record<string, unknown> | null;
  urls: { privacy: string; terms: string; deletion: string };
}

const PROFILE = {
  legalName: 'Bodega Sol SAC',
  ruc: '20123456789',
  address: 'Av. Lima 123, Lima',
  privacyEmail: 'privacidad@sol.pe',
  website: 'https://sol.pe',
  retentionMonths: 24,
  enabled: true,
  accepted: true,
};

/** HU105: páginas legales por empresa y solicitudes de eliminación de datos. */
describe('Páginas legales por empresa (HU105)', () => {
  let app: NestExpressApplication;
  let owner: Session;
  let other: Session;
  let manager: Session;
  let slug: string;
  let otherSlug: string;
  const http = () => request(app.getHttpServer());
  const tid = (s: Session) => new Types.ObjectId(s.user.tenantId as string);
  const put = (s: Session, body: object) =>
    http().put('/legal-pages/me').set(bearer(s)).send(body);

  beforeAll(async () => {
    app = await createApp();
    owner = await registerTenant(app, 'Legal Sol');
    other = await registerTenant(app, 'Legal Luna');
    manager = await createUser(app, owner, 'MANAGER');
    slug = (
      (await http().get('/legal-pages/me').set(bearer(owner)).expect(200))
        .body as MineRes
    ).slug;
    otherSlug = (
      (await http().get('/legal-pages/me').set(bearer(other)).expect(200))
        .body as MineRes
    ).slug;
  });
  afterAll(async () => {
    await app.close();
  });

  it('C3: sin ficha publicada la página pública da 404', async () => {
    await http().get(`/public/legal/${slug}`).expect(404);
    await http().get('/public/legal/no-existe-xyz').expect(404);
  });

  it('C8: no publica sin aceptar el texto ni con datos inválidos', async () => {
    await put(owner, { ...PROFILE, accepted: false }).expect(400);
    await put(owner, { ...PROFILE, ruc: '123' }).expect(400);
    await put(owner, { ...PROFILE, privacyEmail: 'no-es-correo' }).expect(400);
    await http().get(`/public/legal/${slug}`).expect(404);
  });

  it('solo el administrador edita la ficha', async () => {
    await put(manager, PROFILE).expect(403);
    await http().put('/legal-pages/me').send(PROFILE).expect(401);
  });

  it('C1/C2/C7: publica la ficha y la API pública trae solo los datos legales', async () => {
    const res = await put(owner, PROFILE).expect(200);
    const mine = res.body as MineRes;
    expect(mine.urls.privacy).toMatch(new RegExp(`/l/${slug}/privacidad$`));
    expect(mine.urls.terms).toMatch(/\/terminos$/);
    expect(mine.urls.deletion).toMatch(/\/eliminacion-datos$/);

    const pub = await http().get(`/public/legal/${slug}`).expect(200);
    expect(pub.body).toEqual({
      slug,
      name: expect.stringMatching(/^Legal Sol/) as string,
      legalName: 'Bodega Sol SAC',
      ruc: '20123456789',
      address: 'Av. Lima 123, Lima',
      privacyEmail: 'privacidad@sol.pe',
      website: 'https://sol.pe',
      retentionMonths: 24,
      updatedAt: expect.any(String) as string,
    });
  });

  it('C3: una empresa suspendida da 404', async () => {
    await put(other, PROFILE).expect(200);
    await http().get(`/public/legal/${otherSlug}`).expect(200);
    const tenants = app.get<Model<Tenant>>(getModelToken(Tenant.name));
    await tenants.updateOne({ _id: tid(other) }, { isActive: false });
    await http().get(`/public/legal/${otherSlug}`).expect(404);
    await tenants.updateOne({ _id: tid(other) }, { isActive: true });
  });

  it('C5/C6: solicitud de borrado, aprobación y aislamiento entre empresas', async () => {
    const customers = app.get<Model<Customer>>(getModelToken(Customer.name));
    const leads = app.get<Model<Lead>>(getModelToken(Lead.name));
    const convs = app.get<Model<Conversation>>(
      getModelToken(Conversation.name),
    );
    const msgs = app.get<Model<Message>>(getModelToken(Message.name));

    // El mismo número existe en las dos empresas.
    const seed = async (s: Session) => {
      const c = await customers.create({
        tenantId: tid(s),
        name: 'Ana',
        phone: '+51 999 888 777',
      });
      await leads.create({
        tenantId: tid(s),
        customerId: c._id,
        title: 'Venta',
      });
      const conv = await convs.create({
        tenantId: tid(s),
        channel: 'whatsapp',
        accountId: new Types.ObjectId(),
        contact: '51999888777',
      });
      await msgs.create({
        tenantId: tid(s),
        conversationId: conv._id,
        direction: 'in',
        author: 'customer',
        text: 'hola',
      });
      return { customerId: c._id, convId: conv._id };
    };
    const mine = await seed(owner);
    // Contacto antiguo guardado sin código de país.
    const legacy = await customers.create({
      tenantId: tid(owner),
      name: 'Ana (importada)',
      phone: '999888777',
      email: 'otra@x.pe',
    });
    const theirs = await seed(other);

    await http()
      .post(`/public/legal/${slug}/data-deletion`)
      .send({})
      .expect(400);

    const created = await http()
      .post(`/public/legal/${slug}/data-deletion`)
      .send({ phone: '999 888 777', comment: 'Borren mis datos' })
      .expect(201);
    const { code } = created.body as { code: string };
    expect(created.body).toEqual({
      code: expect.any(String) as string,
      status: 'pending',
    });

    const st = await http()
      .get(`/public/legal/${slug}/data-deletion/${code}`)
      .expect(200);
    expect(st.body).toMatchObject({ code, status: 'pending' });
    expect(JSON.stringify(st.body)).not.toContain('999');
    // El código no sirve en la página de otra empresa.
    await http()
      .get(`/public/legal/${otherSlug}/data-deletion/${code}`)
      .expect(404);

    const list = await http()
      .get('/legal-pages/requests')
      .set(bearer(owner))
      .expect(200);
    const reqs = list.body as Array<{ _id: string; code: string }>;
    expect(reqs.map((r) => r.code)).toEqual([code]);
    const theirList = await http()
      .get('/legal-pages/requests')
      .set(bearer(other))
      .expect(200);
    expect(theirList.body).toEqual([]);

    // Otra empresa no puede aprobarla.
    await http()
      .post(`/legal-pages/requests/${reqs[0]._id}/approve`)
      .set(bearer(other))
      .expect(404);

    const done = await http()
      .post(`/legal-pages/requests/${reqs[0]._id}/approve`)
      .set(bearer(owner))
      .expect(201);
    expect(done.body).toMatchObject({
      status: 'done',
      deleted: { contacts: 2, conversations: 1 },
    });

    expect(await customers.countDocuments({ _id: mine.customerId })).toBe(0);
    expect(await customers.countDocuments({ _id: legacy._id })).toBe(0);
    // Hecho el borrado, la solicitud ya no guarda a quién pertenecía.
    expect(done.body).not.toHaveProperty('phone');
    expect(done.body).not.toHaveProperty('comment');
    expect(await leads.countDocuments({ customerId: mine.customerId })).toBe(0);
    expect(await convs.countDocuments({ _id: mine.convId })).toBe(0);
    expect(await msgs.countDocuments({ conversationId: mine.convId })).toBe(0);

    expect(await customers.countDocuments({ _id: theirs.customerId })).toBe(1);
    expect(await leads.countDocuments({ customerId: theirs.customerId })).toBe(
      1,
    );
    expect(await convs.countDocuments({ _id: theirs.convId })).toBe(1);
    expect(await msgs.countDocuments({ conversationId: theirs.convId })).toBe(
      1,
    );

    const after = await http()
      .get(`/public/legal/${slug}/data-deletion/${code}`)
      .expect(200);
    expect((after.body as { status: string }).status).toBe('done');

    // No se resuelve dos veces.
    await http()
      .post(`/legal-pages/requests/${reqs[0]._id}/reject`)
      .set(bearer(owner))
      .send({ reason: 'x' })
      .expect(400);
  });
});
