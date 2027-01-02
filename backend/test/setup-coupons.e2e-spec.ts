import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { ADMIN, bearer, createApp, login, registerTenant } from './support/app';
import {
  MercadoPagoClient,
  type MpPayment,
} from '../src/billing/mercadopago/mercadopago.client';
import { PaymentsService } from '../src/billing/payments.service';
import { MailService } from '../src/mail/mail.service';
import { NubefactProvider } from '../src/billing/invoicing/nubefact.provider';
import { InvoicingService } from '../src/billing/invoicing/invoicing.service';
import type { InvoiceRequest } from '../src/billing/invoicing/invoice-provider';
import { Coupon } from '../src/billing/coupons/coupon.schema';
import { CheckoutSession } from '../src/billing/checkout-session.schema';
import { Tenant } from '../src/tenants/tenant.schema';

const wait = (ms = 150) => new Promise((r) => setTimeout(r, ms));
const boleta = {
  docType: 'boleta',
  docNumber: '12345678',
  legalName: 'Ana Pérez',
};
let seq = 0;

interface Quote {
  total: number;
  subtotal: number;
  discount?: number;
  dueToday: number;
  setup: {
    id: string;
    price: number;
    discount: number;
    subtotal: number;
    total: number;
    couponDiscount?: number;
    couponCode?: string;
  };
}

/** HU100: cupones sobre la implementación (con la regla de HU98 activa). */
describe('Cupones de implementación (HU100)', () => {
  let app: NestExpressApplication;
  let createPref: jest.SpyInstance;
  let issue: jest.SpyInstance;
  let sessions: Model<CheckoutSession>;
  let tenants: Model<Tenant>;
  let coupons: Model<Coupon>;
  let admin: Awaited<ReturnType<typeof login>>;
  const http = () => request(app.getHttpServer());

  const quote = (q: Record<string, string>) =>
    http()
      .get('/public/checkout/quote')
      .query({ plan: 'recepcion', currency: 'PEN', ...q });

  const buy = (email: string, period: string, setup: string, coupon?: string) =>
    http()
      .post('/public/checkout')
      .send({
        plan: 'recepcion',
        period,
        currency: 'PEN',
        buyer: { company: `Empresa ${email}`, name: 'Ana Pérez', email },
        billing: boleta,
        acceptTerms: true,
        setup,
        ...(coupon ? { coupon } : {}),
      });

  const approve = async (ref: string, total: number) => {
    const p: MpPayment = {
      id: `scp-${++seq}`,
      status: 'approved',
      transaction_amount: total,
      currency_id: 'PEN',
      external_reference: ref,
      payment_type_id: 'credit_card',
      date_approved: new Date().toISOString(),
    };
    await app.get(PaymentsService).syncFromMp(p);
    await wait();
  };

  const newCoupon = (body: Record<string, unknown>) =>
    http().post('/billing/admin/coupons').set(bearer(admin)).send(body);

  beforeAll(async () => {
    process.env.MP_ACCESS_TOKEN = 'TEST-token';
    app = await createApp();
    jest.spyOn(app.get(MailService), 'sendHtml').mockResolvedValue('mock');
    const mp = app.get(MercadoPagoClient);
    createPref = jest
      .spyOn(mp, 'createPreference')
      .mockResolvedValue({ id: 'pref', init_point: 'https://mp.test/pref' });
    jest.spyOn(mp, 'createPreapproval').mockResolvedValue({
      id: 'pre-scp',
      init_point: 'https://mp.test/pre',
      status: 'pending',
    });
    const nf = app.get(NubefactProvider);
    jest.spyOn(nf, 'configured').mockReturnValue(true);
    jest.spyOn(nf, 'find').mockResolvedValue(null);
    issue = jest.spyOn(nf, 'issue').mockResolvedValue({
      pdfUrl: 'https://nf.test/a.pdf',
      xmlUrl: 'https://nf.test/a.xml',
    });
    sessions = app.get(getModelToken(CheckoutSession.name));
    tenants = app.get(getModelToken(Tenant.name));
    coupons = app.get(getModelToken(Coupon.name));
    admin = await login(app, ADMIN.email, ADMIN.password);
  });
  afterAll(async () => {
    delete process.env.MP_ACCESS_TOKEN;
    await app.close();
  });

  it('C1: el superadmin crea un cupón de implementación (siempre "una vez"); otro rol no', async () => {
    const owner = await registerTenant(app, 'Sin Cupones Impl SAC');
    await http()
      .post('/billing/admin/coupons')
      .set(bearer(owner))
      .send({ code: 'NOPE', type: 'percent', value: 10, duration: 'once' })
      .expect(403);
    const c = (
      await newCoupon({
        code: 'verano-hu100',
        type: 'fixed',
        value: 100,
        currency: 'PEN',
        appliesTo: 'setup',
        setups: ['puesta'],
        duration: 'forever',
      }).expect(201)
    ).body as Coupon;
    expect(c).toMatchObject({
      code: 'VERANO-HU100',
      appliesTo: 'setup',
      setups: ['puesta'],
      duration: 'once',
    });
    await newCoupon({
      code: 'MALPAQUETE',
      type: 'percent',
      value: 10,
      appliesTo: 'setup',
      setups: ['otro'],
      duration: 'once',
    }).expect(400);
  });

  it('C2 + C4: Recepción IA mensual con Puesta y el cupón → implementación a 890 + IGV, plan intacto y sin descuento pactado', async () => {
    const q = (
      await quote({
        period: 'mensual',
        setup: 'puesta',
        coupon: 'verano-hu100',
      }).expect(200)
    ).body as Quote;
    expect(q.total).toBe(529.82);
    expect(q.discount).toBeUndefined();
    expect(q.setup).toMatchObject({
      price: 990,
      couponDiscount: 100,
      couponCode: 'VERANO-HU100',
      subtotal: 890,
      total: 1050.2,
    });
    expect(q.dueToday).toBe(1050.2);

    createPref.mockClear();
    const before = (await coupons.findOne({ code: 'VERANO-HU100' }).lean())!
      .used;
    const res = (
      await buy(
        'scp-mensual@e2e.test',
        'mensual',
        'puesta',
        'VERANO-HU100',
      ).expect(201)
    ).body as { session: string };
    const pref = (
      createPref.mock.calls[0] as [{ items: { unit_price: number }[] }]
    )[0];
    expect(pref.items.map((i) => i.unit_price)).toEqual([1050.2]);
    expect((await coupons.findOne({ code: 'VERANO-HU100' }).lean())!.used).toBe(
      before + 1,
    );

    issue.mockClear();
    await approve(`${res.session}:setup`, 1050.2);
    await app.get(InvoicingService).drain();
    // R6: el comprobante del pago de la implementación muestra el descuento.
    const inv = issue.mock.calls
      .map((c) => (c as [InvoiceRequest])[0])
      .find((r) => r.total === 1050.2)!;
    expect(inv.description).toContain('Servicio de implementación');
    expect(inv.discount).toBe(100);
    expect(inv.base).toBe(890);
    const s = (await sessions.findOne({ publicId: res.session }).lean())!;
    expect(s.status).toBe('fulfilled');
    expect(s.coupon).toMatchObject({ appliesTo: 'setup', discount: 100 });
    const t = (await tenants.findById(s.tenantId).lean())!;
    expect(t.subscription?.status).toBe('active');
    expect(t.subscription?.discount).toBeUndefined();
    expect(t.subscription?.amount).toBe(449);
  });

  it('C3: con otro paquete, o desde la cuenta sin implementación, el cupón no aplica', async () => {
    const pro = (
      await quote({
        period: 'mensual',
        setup: 'pro',
        coupon: 'VERANO-HU100',
      }).expect(400)
    ).body as { message: string };
    expect(pro.message).toBe(
      'Este cupón no aplica a este paquete de implementación',
    );
    const owner = await registerTenant(app, 'Cliente Cupón SAC');
    const acc = (
      await http()
        .get('/billing/checkout/quote')
        .set(bearer(owner))
        .query({
          plan: 'recepcion',
          period: 'mensual',
          currency: 'PEN',
          coupon: 'VERANO-HU100',
        })
        .expect(400)
    ).body as { message: string };
    expect(acc.message).toBe('Este cupón es para la implementación');
  });

  it('C5: implementación al 100 % → en mensual público, 400; en anual, la preferencia lleva solo el plan y la tarea se crea', async () => {
    await newCoupon({
      code: 'IMPL-GRATIS',
      type: 'percent',
      value: 100,
      appliesTo: 'setup',
      duration: 'once',
    }).expect(201);
    const err = (
      await buy('scp-cero@e2e.test', 'mensual', 'pro', 'IMPL-GRATIS').expect(
        400,
      )
    ).body as { message: string };
    expect(err.message).toBe(
      'En mensual la implementación no puede quedar en 0',
    );
    expect(
      await sessions.countDocuments({ 'buyer.email': 'scp-cero@e2e.test' }),
    ).toBe(0);
    // El cupo reservado se liberó.
    expect((await coupons.findOne({ code: 'IMPL-GRATIS' }).lean())!.used).toBe(
      0,
    );
    // La cotización ya lo avisa, y desde la cuenta (pago aparte) tampoco llega a MP.
    const qz = (
      await quote({
        period: 'mensual',
        setup: 'pro',
        coupon: 'IMPL-GRATIS',
      }).expect(400)
    ).body as { message: string };
    expect(qz.message).toBe(
      'En mensual la implementación no puede quedar en 0',
    );
    const owner = await registerTenant(app, 'Cuenta Impl Cero SAC');
    createPref.mockClear();
    const acc = (
      await http()
        .post('/billing/checkout')
        .set(bearer(owner))
        .send({
          plan: 'recepcion',
          period: 'mensual',
          currency: 'PEN',
          buyer: {
            company: 'Cuenta Impl Cero SAC',
            name: 'Ana',
            email: owner.email,
          },
          billing: boleta,
          acceptTerms: true,
          setup: 'pro',
          coupon: 'IMPL-GRATIS',
        })
        .expect(400)
    ).body as { message: string };
    expect(acc.message).toBe(
      'En mensual la implementación no puede quedar en 0',
    );
    expect(createPref).not.toHaveBeenCalled();
    expect((await coupons.findOne({ code: 'IMPL-GRATIS' }).lean())!.used).toBe(
      0,
    );

    createPref.mockClear();
    const res = (
      await buy('scp-anual0@e2e.test', 'anual', 'pro', 'IMPL-GRATIS').expect(
        201,
      )
    ).body as { session: string; total: number; dueToday: number };
    expect(res.dueToday).toBe(res.total);
    const items = (createPref.mock.calls[0] as [{ items: { id: string }[] }])[0]
      .items;
    expect(items.map((i) => i.id)).toEqual(['recepcion-annual']);
    await approve(res.session, res.total);
    const tasks = (
      await http()
        .get('/billing/admin/onboarding')
        .set(bearer(admin))
        .expect(200)
    ).body as { sessionPublicId: string }[];
    expect(tasks.some((t) => t.sessionPublicId === res.session)).toBe(true);
  });

  it('C6: anual con Puesta y cupón de implementación → el descuento va en la línea de la implementación', async () => {
    await newCoupon({
      code: 'IMPL-50',
      type: 'percent',
      value: 50,
      appliesTo: 'setup',
      duration: 'once',
    }).expect(201);
    const res = (
      await buy('scp-anual@e2e.test', 'anual', 'puesta', 'IMPL-50').expect(201)
    ).body as Quote & { session: string };
    // 990 − 449 (10 % del año) = 541; −50 % = 270,5.
    expect(res.setup).toMatchObject({
      couponDiscount: 270.5,
      discount: 719.5,
      subtotal: 270.5,
    });
    issue.mockClear();
    await approve(res.session, res.dueToday);
    await app.get(InvoicingService).drain();
    const req = issue.mock.calls
      .map((c) => (c as [InvoiceRequest])[0])
      .find((r) => r.lines?.length === 2)!;
    expect(req.total).toBe(res.dueToday);
    expect(req.lines![0].discount).toBeUndefined();
    expect(req.lines![1]).toMatchObject({ discount: 719.5, base: 270.5 });
    const s = (await sessions.findOne({ publicId: res.session }).lean())!;
    const t = (await tenants.findById(s.tenantId).lean())!;
    expect(t.subscription?.discount).toBeUndefined();
  });
});
