import type { NestExpressApplication } from '@nestjs/platform-express';
import { getModelToken } from '@nestjs/mongoose';
import request from 'supertest';
import { Types, type Model } from 'mongoose';
import {
  bearer,
  createApp,
  createUser,
  registerTenant,
  type Session,
} from './support/app';
import { Customer } from '../src/customers/customer.schema';
import { WooConnection } from '../src/store/woo-connection.schema';
import { WooConnectionService } from '../src/store/woo-connection.service';

// La tienda es simulada: no se resuelve su nombre.
jest.mock('../src/shared/network', () => ({
  ...jest.requireActual<object>('../src/shared/network'),
  assertPublicHost: (host: string) =>
    host === 'interna.pe'
      ? Promise.reject(new Error('La dirección no es pública'))
      : Promise.resolve(),
}));

const KEY = `ck_${'a'.repeat(40)}`;
const SECRET = `cs_${'b'.repeat(40)}`;
const BAD = `ck_${'0'.repeat(40)}`;
const order = (id: number, phone: string, email: string, number = `${id}`) => ({
  id,
  number,
  status: 'processing',
  date_created_gmt: `2026-12-${10 + (id % 10)}T10:00:00`,
  total: '89.00',
  currency_symbol: 'S&#47;',
  billing: { phone, email },
  line_items: [{ name: 'OFF! Repelente &#8211; 170gr', quantity: 2 }],
  shipping_lines: [{ method_title: 'Delivery Lima' }],
});
const ORDERS = [
  order(101, '999 888 777', 'ana@correo.pe'),
  order(102, '911222333', 'ANA@correo.pe'),
  order(103, '900000000', 'otro@correo.pe'),
  order(555, '+51999888777', 'x@correo.pe', '20561'),
  // Numeración con prefijo: dos series con los mismos dígitos.
  order(701, '900000000', 'otro@correo.pe', 'B-7788'),
  order(702, '999888777', 'x@correo.pe', 'FC-7788'),
];

describe('Conexión con WooCommerce (HU134, e2e)', () => {
  let app: NestExpressApplication;
  let owner: Session;
  let other: Session;
  let conns: Model<WooConnection>;
  let customers: Model<Customer>;
  let woo: WooConnectionService;
  let calls: { url: URL; auth?: string }[] = [];
  let down = false;
  const http = () => request(app.getHttpServer());
  const env = {
    PUBLIC_API_URL: 'https://api.maya.test',
    FRONTEND_URL: 'https://maya.test',
  };
  const saved: Record<string, string | undefined> = {};

  /** La tienda: con www redirige, exige clave y busca de forma amplia. */
  const store = (input: unknown, init?: RequestInit): Promise<Response> => {
    const url = new URL(String(input));
    const auth = (init?.headers as Record<string, string>)?.Authorization;
    calls.push({ url, auth });
    if (down) return Promise.reject(new Error('ECONNREFUSED'));
    const json = (b: unknown, status = 200) =>
      Promise.resolve(new Response(JSON.stringify(b), { status }));
    if (url.hostname === 'sinwoo.pe') return json({}, 404);
    if (url.hostname === 'tienda.pe')
      return Promise.resolve(
        new Response(null, {
          status: 301,
          headers: {
            location: `https://www.tienda.pe${url.pathname}${url.search}`,
          },
        }),
      );
    if (url.pathname.includes('/wc/store/v1/')) return json([{ id: 1 }]);
    const good = `Basic ${Buffer.from(`${KEY}:${SECRET}`).toString('base64')}`;
    if (auth !== good) return json({}, 401);
    const id = /orders\/(\d+)$/.exec(url.pathname)?.[1];
    if (id) {
      const o = ORDERS.find((x) => String(x.id) === id);
      return o ? json(o) : json({}, 404);
    }
    // Como la tienda real, devuelve de más: el filtro lo pone Maya.
    return json(ORDERS);
  };

  const connect = async (s: Session, storeUrl = 'https://tienda.pe') => {
    const r = await http()
      .post('/store/connect')
      .set(bearer(s))
      .send({ storeUrl })
      .expect(200);
    return new URL((r.body as { url: string }).url);
  };
  const deliver = (code: string, key = KEY) =>
    http().post('/public/store/woocommerce/callback').send({
      key_id: 1,
      user_id: code,
      consumer_key: key,
      consumer_secret: SECRET,
      key_permissions: 'read',
    });

  beforeAll(async () => {
    for (const [k, v] of Object.entries(env)) {
      saved[k] = process.env[k];
      process.env[k] = v;
    }
    app = await createApp();
    conns = app.get(getModelToken(WooConnection.name));
    customers = app.get(getModelToken(Customer.name));
    woo = app.get(WooConnectionService);
    owner = await registerTenant(app, 'Farmacia');
    other = await registerTenant(app, 'Otra');
    jest.spyOn(global, 'fetch').mockImplementation(store);
  });
  beforeEach(() => {
    calls = [];
    down = false;
  });
  afterAll(async () => {
    jest.restoreAllMocks();
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    await app.close();
  });

  it('C1: conectar lleva a la autorización de la propia tienda, solo lectura', async () => {
    const url = await connect(owner);
    expect(url.origin + url.pathname).toBe(
      'https://www.tienda.pe/wc-auth/v1/authorize',
    );
    expect(url.searchParams.get('scope')).toBe('read');
    expect(url.searchParams.get('callback_url')).toMatch(
      /^https:\/\/.+\/public\/store\/woocommerce\/callback$/,
    );
    // El código no queda en claro en la base.
    const raw = JSON.stringify(await conns.find().lean());
    expect(raw).not.toContain(url.searchParams.get('user_id'));
    const s = await http().get('/store/status').set(bearer(owner)).expect(200);
    expect((s.body as { connected: boolean }).connected).toBe(false);
  });

  it('C1: rechaza una web sin WooCommerce o de la red interna', async () => {
    for (const [storeUrl, msg] of [
      ['https://sinwoo.pe', 'No encontramos WooCommerce'],
      ['https://interna.pe', 'no respondió'],
      ['http://localhost', 'https'],
    ]) {
      const r = await http()
        .post('/store/connect')
        .set(bearer(owner))
        .send({ storeUrl })
        .expect(400);
      expect((r.body as { message: string }).message).toContain(msg);
    }
    expect(calls.some((c) => c.url.hostname === 'interna.pe')).toBe(false);
  });

  it('C2: el código sirve una sola vez, no vencido, y las claves quedan cifradas', async () => {
    await deliver('inventado').expect(400);
    const expired = (await connect(owner)).searchParams.get('user_id')!;
    await conns.updateOne(
      { tenantId: new Types.ObjectId(owner.user.tenantId!) },
      { $set: { 'pending.expiresAt': new Date(Date.now() - 1000) } },
    );
    await deliver(expired).expect(400);

    const code = (await connect(owner)).searchParams.get('user_id')!;
    await deliver(code, 'cualquier cosa').expect(400);
    await deliver(code).expect(200);
    await deliver(code).expect(400);

    const doc = await conns
      .findOne({ tenantId: new Types.ObjectId(owner.user.tenantId!) })
      .lean();
    expect(doc!.consumerKey).toMatch(/^v1:/);
    expect(JSON.stringify(doc)).not.toContain(KEY);
    expect(JSON.stringify(doc)).not.toContain(SECRET);
    const s = await http().get('/store/status').set(bearer(owner)).expect(200);
    expect(s.body).toMatchObject({
      connected: true,
      storeUrl: 'https://www.tienda.pe',
    });
    expect(s.text).not.toMatch(/ck_|cs_|v1:/);
    const log = await http().get('/audit').set(bearer(owner)).expect(200);
    expect(log.text).toContain('store.connected');
  });

  it('C4: los pedidos del contacto, solo los de su teléfono o correo', async () => {
    const c = await customers.create({
      tenantId: new Types.ObjectId(owner.user.tenantId!),
      name: 'Ana',
      phone: '+51 999 888 777',
      email: 'ana@correo.pe',
    });
    const r = await http()
      .get(`/customers/${String(c._id)}/store-orders`)
      .set(bearer(owner))
      .expect(200);
    const list = r.body as { id: number; total: string }[];
    expect(list.map((o) => o.id).sort()).toEqual([101, 102, 555, 702]);
    expect(list[0]).toMatchObject({
      total: 'S/ 89.00',
      statusLabel: 'En preparación',
      items: [{ name: 'OFF! Repelente – 170gr', quantity: 2 }],
      shipping: 'Delivery Lima',
    });
    // C7: otra empresa no llega al contacto ni a la tienda.
    await http()
      .get(`/customers/${String(c._id)}/store-orders`)
      .set(bearer(other))
      .expect(404);
    // R9: con la tienda caída se explica y queda en el estado.
    down = true;
    const e = await http()
      .get(`/customers/${String(c._id)}/store-orders`)
      .set(bearer(owner))
      .expect(502);
    expect((e.body as { message: string }).message).toContain('no respondió');
    const s = await http().get('/store/status').set(bearer(owner)).expect(200);
    expect((s.body as { lastError: string }).lastError).toContain(
      'no respondió',
    );
  });

  it('C5: un pedido solo se informa a quien lo hizo', async () => {
    const t = owner.user.tenantId!;
    const mine = await woo.orderFor(t, '#101', { phone: '51999888777' });
    expect(mine).toMatchObject({ number: '101' });
    expect(mine!.items).toHaveLength(1);
    // Numeración propia: 20561 es el id interno 555.
    expect((await woo.orderFor(t, '20561', { phone: '51999888777' }))?.id).toBe(
      555,
    );
    expect(await woo.orderFor(t, '555', { phone: '51999888777' })).toBeNull();
    for (const n of ['FC-7788', 'pedido FC-7788', '7788'])
      expect((await woo.orderFor(t, n, { phone: '51999888777' }))?.id).toBe(
        702,
      );
    expect(
      await woo.orderFor(t, 'B-7788', { phone: '51911222333' }),
    ).toBeNull();
    // Solo con el correo: sin los productos.
    const byEmail = await woo.orderFor(t, '103', { email: 'OTRO@correo.pe' });
    expect(byEmail).toMatchObject({ number: '103' });
    expect(byEmail).not.toHaveProperty('items');
    // Ajeno e inexistente responden igual.
    expect(await woo.orderFor(t, '103', { phone: '51999888777' })).toBeNull();
    expect(await woo.orderFor(t, '9999', { phone: '51999888777' })).toBeNull();
    expect(await woo.orderFor(t, '103', {})).toBeNull();
  });

  it('C7: solo el administrador conecta; otra empresa no ve nada', async () => {
    const seller = await createUser(app, owner, 'MARKETING');
    const body = { storeUrl: 'https://tienda.pe' };
    await http()
      .post('/store/connect')
      .set(bearer(seller))
      .send(body)
      .expect(403);
    await http().get('/store/status').set(bearer(seller)).expect(403);
    await http().delete('/store').set(bearer(seller)).expect(403);
    await http()
      .get('/store/enabled')
      .set(bearer(seller))
      .expect(200)
      .expect({ connected: true, storeUrl: 'https://www.tienda.pe' });
    await http()
      .get('/store/enabled')
      .set(bearer(other))
      .expect(200)
      .expect({ connected: false, storeUrl: null });
  });

  it('C3: con claves pegadas, se comprueban antes de guardar', async () => {
    const send = (consumerKey: string) =>
      http().post('/store/connect-manual').set(bearer(other)).send({
        storeUrl: 'https://tienda.pe',
        consumerKey,
        consumerSecret: SECRET,
      });
    const bad = await send(BAD).expect(400);
    expect((bad.body as { message: string }).message).toContain('rechazó');
    await send('hola').expect(400);
    await http()
      .get('/store/enabled')
      .set(bearer(other))
      .expect({ connected: false, storeUrl: null });
    await send(KEY).expect(200);
    // Las claves nunca viajan a la dirección que redirige.
    expect(
      calls.filter((c) => c.auth && c.url.hostname !== 'www.tienda.pe'),
    ).toEqual([]);
  });

  it('C6: desconectar borra las claves', async () => {
    await http().delete('/store').set(bearer(owner)).expect(200);
    expect(
      await conns.countDocuments({
        tenantId: new Types.ObjectId(owner.user.tenantId!),
      }),
    ).toBe(0);
    await http()
      .get('/store/enabled')
      .set(bearer(other))
      .expect({ connected: true, storeUrl: 'https://www.tienda.pe' });
  });
});
