import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { getModelToken } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { ADMIN, bearer, createApp, login, registerTenant } from './support/app';
import { MercadoPagoClient } from '../src/billing/mercadopago/mercadopago.client';
import { PaymentsService } from '../src/billing/payments.service';
import { MailService } from '../src/mail/mail.service';
import { Coupon } from '../src/billing/coupons/coupon.schema';
import { CouponsService } from '../src/billing/coupons/coupons.service';
import { CheckoutSession } from '../src/billing/checkout-session.schema';
import { addMonths } from '../src/billing/plans.catalog';
import { Referral } from '../src/billing/referrals/referral.schema';
import { Tenant } from '../src/tenants/tenant.schema';
import { TenantsService } from '../src/tenants/tenants.service';
import { Quote } from '../src/quotes/quote.schema';
import { Event } from '../src/events/event.schema';
import { EventsService } from '../src/events/events.service';

const DAY = 86400_000;
const billing = {
  docType: 'boleta',
  docNumber: '12345678',
  legalName: 'Ana Pérez',
};
interface Program {
  code: string;
  link: string;
  monthsEarned: number;
  referrals: { company: string; status: string }[];
}

/** HU132: del enlace de recomendación al mes gratis, con Mongo real. */
describe('Programa de referidos (HU132)', () => {
  let app: NestExpressApplication;
  let tenants: Model<Tenant>;
  let owner: Awaited<ReturnType<typeof registerTenant>>;
  let code: string;
  const end = new Date(Date.now() + 60 * DAY);
  const http = () => request(app.getHttpServer());
  const program = async () =>
    (await http().get('/billing/referrals').set(bearer(owner)).expect(200))
      .body as Program;

  beforeAll(async () => {
    process.env.MP_ACCESS_TOKEN = 'TEST-token';
    process.env.CHECKOUT_SETUP_REQUIRED = 'false';
    app = await createApp();
    jest.spyOn(app.get(MailService), 'sendHtml').mockResolvedValue('mock');
    jest
      .spyOn(app.get(MercadoPagoClient), 'createPreference')
      .mockResolvedValue({ id: 'pref', init_point: 'https://mp.test/pref' });
    jest
      .spyOn(app.get(MercadoPagoClient), 'createPreapproval')
      .mockResolvedValue({
        id: 'pre-ref',
        init_point: 'https://mp.test/pre',
        status: 'pending',
      });
    tenants = app.get(getModelToken(Tenant.name));
    await app.get<Model<Coupon>>(getModelToken(Coupon.name)).init();
    await app.get<Model<Referral>>(getModelToken(Referral.name)).init();
    owner = await registerTenant(app, 'Recomienda SAC');
    await tenants.updateOne(
      { _id: owner.user.tenantId },
      {
        $set: {
          plan: 'recepcion',
          subscription: {
            status: 'active',
            period: 'annual',
            currency: 'PEN',
            currentPeriodEnd: end,
          },
        },
      },
    );
  });
  afterAll(async () => {
    delete process.env.MP_ACCESS_TOKEN;
    delete process.env.CHECKOUT_SETUP_REQUIRED;
    await app.close();
  });

  it('C1: el código es el mismo aunque se pida a la vez', async () => {
    const [a, b] = await Promise.all([program(), program()]);
    code = a.code;
    expect(b.code).toBe(code);
    expect(a.link).toContain(`/checkout?cupon=${code}`);
    expect(a.referrals).toEqual([]);
  });

  it('C10: la dueña no puede usar su propio código', async () => {
    await http()
      .get('/billing/checkout/quote')
      .query({
        plan: 'recepcion',
        period: 'anual',
        currency: 'PEN',
        coupon: code,
      })
      .set(bearer(owner))
      .expect(400);
  });

  it('C10: tampoco puede pagar con él desde su cuenta', async () => {
    const res = await http()
      .post('/billing/checkout')
      .set(bearer(owner))
      .send({
        plan: 'recepcion',
        period: 'anual',
        currency: 'PEN',
        buyer: {
          company: 'Recomienda SAC',
          name: 'Ana Pérez',
          email: owner.user.email,
        },
        billing,
        acceptTerms: true,
        coupon: code,
      })
      .expect(400);
    expect((res.body as { message: string }).message).toBe(
      'No puedes usar tu propio código',
    );
  });

  it('C2 + C3: una empresa nueva paga con el código y quien recomienda gana un solo mes', async () => {
    const res = await http()
      .post('/public/checkout')
      .send({
        plan: 'recepcion',
        period: 'anual',
        currency: 'PEN',
        buyer: {
          company: 'Recomendada SAC',
          name: 'Ana Pérez',
          email: 'recomendada@e2e.test',
        },
        billing,
        acceptTerms: true,
        coupon: code,
      })
      .expect(201);
    const session = (res.body as { session: string }).session;
    // C14: subida de plan de quien recomienda, abierta antes del premio.
    const sessions = app.get<Model<CheckoutSession>>(
      getModelToken(CheckoutSession.name),
    );
    await sessions.collection.insertOne({
      publicId: 'subida-abierta',
      tenantId: new Types.ObjectId(owner.user.tenantId!),
      kind: 'upgrade',
      status: 'awaiting_payment',
      quotedPeriodEnd: end,
    });
    const pay = (id: string) =>
      app.get(PaymentsService).syncFromMp({
        id,
        status: 'approved',
        transaction_amount: 1,
        currency_id: 'PEN',
        external_reference: session,
        payment_type_id: 'credit_card',
        date_approved: new Date().toISOString(),
      });
    await pay('ref-1');
    await pay('ref-1');
    await pay('ref-2');

    const p = await program();
    expect(p.monthsEarned).toBe(1);
    expect(p.referrals).toHaveLength(1);
    expect(p.referrals[0]).toMatchObject({
      company: 'Recomendada SAC',
      status: 'credited',
    });
    const t = (await tenants.findById(owner.user.tenantId).lean())!;
    const days =
      (t.subscription!.currentPeriodEnd!.getTime() - end.getTime()) / DAY;
    expect(days).toBeGreaterThan(27);
    expect(days).toBeLessThan(32);
    const up = await sessions.findOne({ publicId: 'subida-abierta' }).lean();
    expect(up!.quotedPeriodEnd).toEqual(t.subscription!.currentPeriodEnd);
  });

  it('C10: sin sesión, con el correo de una empresa que ya contrató, tampoco pasa', async () => {
    const buy = (email: string) =>
      http()
        .post('/public/checkout')
        .send({
          plan: 'recepcion',
          period: 'anual',
          currency: 'PEN',
          buyer: { company: 'Otra vez SAC', name: 'Ana Pérez', email },
          billing,
          acceptTerms: true,
          coupon: code,
        });
    // La dueña del código y una empresa que ya usó el código una vez.
    await buy(owner.user.email.toUpperCase()).expect(400);
    await buy('recomendada@e2e.test').expect(400);
  });

  it('C11 + C15: en el alta mensual con implementación, el 15 % llega al primer cobro del plan, que es el que premia', async () => {
    process.env.CHECKOUT_SETUP_REQUIRED = 'true';
    try {
      const res = await http()
        .post('/public/checkout')
        .send({
          plan: 'recepcion',
          period: 'mensual',
          currency: 'PEN',
          buyer: {
            company: 'Mensual SAC',
            name: 'Ana Pérez',
            email: 'mensual-ref@e2e.test',
          },
          billing,
          acceptTerms: true,
          setup: 'puesta',
          coupon: code,
        })
        .expect(201);
      const session = (res.body as { session: string }).session;
      const sessions = app.get<Model<CheckoutSession>>(
        getModelToken(CheckoutSession.name),
      );
      const open = (await sessions.findOne({ publicId: session }).lean())!;
      await app.get(PaymentsService).syncFromMp({
        id: 'ref-mensual',
        status: 'approved',
        transaction_amount: open.setup!.total,
        currency_id: 'PEN',
        external_reference: `${session}:setup`,
        payment_type_id: 'credit_card',
        date_approved: new Date().toISOString(),
      });
      const s = (await sessions.findOne({ publicId: session }).lean())!;
      expect(s.status).toBe('fulfilled');
      const firstCharge = s.planStartsAt!;
      const get = async () =>
        (await tenants.findById(s.tenantId).lean())!.subscription!;
      const agreed = (await get()).amount!;
      expect(agreed).toBeCloseTo(s.coupon!.listSubtotal * 0.85, 2);

      // El día del primer cobro sigue con descuento; antes del segundo ya no.
      const coupons = app.get(CouponsService);
      await coupons.expireDiscounts(firstCharge);
      expect((await get()).amount).toBe(agreed);
      expect((await get()).discount?.code).toBe(code);
      await coupons.expireDiscounts(
        new Date(addMonths(firstCharge, 1).getTime() - DAY),
      );
      expect((await get()).amount).toBe(s.coupon!.listSubtotal);
      expect((await get()).discount).toBeUndefined();

      // C15: pagar solo la implementación no premia; el primer cobro sí, una vez.
      expect((await program()).monthsEarned).toBe(1);
      const charge = (id: string, status: string) =>
        app.get(PaymentsService).syncFromMp({
          id,
          status,
          transaction_amount: agreed,
          currency_id: 'PEN',
          preapproval_id: s.mpPreapprovalId,
          payment_type_id: 'credit_card',
          date_created: new Date().toISOString(),
        });
      await charge('ref-cobro-0', 'rejected');
      expect((await program()).monthsEarned).toBe(1);
      await charge('ref-cobro-1', 'approved');
      expect((await program()).monthsEarned).toBe(2);
      await charge('ref-cobro-2', 'approved');
      expect((await program()).monthsEarned).toBe(2);
    } finally {
      process.env.CHECKOUT_SETUP_REQUIRED = 'false';
    }
  });

  it('C17: el mes gratis que entra durante una renovación no se pierde', async () => {
    const id = owner.user.tenantId!;
    const before = (await tenants.findById(id).lean())!.subscription!;
    const oneMore = addMonths(before.currentPeriodEnd!, 1);
    // Justo después de que la renovación lee la empresa, entra el premio.
    jest.spyOn(tenants, 'findById').mockImplementationOnce((() => ({
      exec: async () => {
        const read = await tenants.findOne({ _id: id }).exec();
        await tenants.updateOne(
          { _id: id },
          { $set: { 'subscription.currentPeriodEnd': oneMore } },
        );
        return read;
      },
    })) as never);
    await app.get(TenantsService).activatePlan(id, {
      plan: 'recepcion',
      period: 'annual',
      currency: 'PEN',
      amount: 100,
      renewal: true,
    });
    const after = (await tenants.findById(id).lean())!.subscription!;
    expect(after.currentPeriodEnd).toEqual(addMonths(oneMore, 12));
  });

  it('C7: la lista completa es del SUPERADMIN, con los nombres de ambas empresas', async () => {
    await http().get('/billing/referrals/admin').set(bearer(owner)).expect(403);
    await http().get('/billing/referrals').expect(401);
    const admin = await login(app, ADMIN.email, ADMIN.password);
    await http()
      .get('/billing/referrals')
      .set(bearer(admin))
      .expect((r) => expect([400, 403]).toContain(r.status));
    const list = (
      await http()
        .get('/billing/referrals/admin')
        .set(bearer(admin))
        .expect(200)
    ).body as object[];
    expect(list).toHaveLength(2);
    expect(list).toContainEqual(
      expect.objectContaining({
        referrer: expect.stringContaining('Recomienda SAC') as string,
        referred: 'Recomendada SAC',
        couponCode: code,
        status: 'credited',
      }),
    );
  });

  it('C5 + C13: una empresa en prueba paga desde su cuenta; el premio pendiente se cierra a mano una vez', async () => {
    await tenants.updateOne(
      { _id: owner.user.tenantId },
      { $set: { 'subscription.mpPreapprovalId': 'mp-auto' } },
    );
    const trial = await registerTenant(app, 'En prueba SAC');
    const open = async () =>
      (
        (
          await http()
            .post('/billing/checkout')
            .set(bearer(trial))
            .send({
              plan: 'recepcion',
              period: 'anual',
              currency: 'PEN',
              buyer: {
                company: 'En prueba SAC',
                name: 'Ana Pérez',
                email: trial.user.email,
              },
              billing,
              acceptTerms: true,
              coupon: code,
            })
            .expect(201)
        ).body as { session: string }
      ).session;
    // Dos pagos abiertos antes de completar el primero: un solo premio, por el
    // índice único de empresa recomendada (C5).
    const opened = [await open(), await open()];
    expect(opened[0]).not.toBe(opened[1]);
    for (const session of opened)
      await app.get(PaymentsService).syncFromMp({
        id: `ref-trial-${session}`,
        status: 'approved',
        transaction_amount: 1,
        currency_id: 'PEN',
        external_reference: session,
        payment_type_id: 'credit_card',
        date_approved: new Date().toISOString(),
      });
    const admin = await login(app, ADMIN.email, ADMIN.password);
    const list = (
      await http()
        .get('/billing/referrals/admin')
        .set(bearer(admin))
        .expect(200)
    ).body as { id: string; referred: string; status: string }[];
    const rows = list.filter((r) => r.referred.startsWith('En prueba SAC'));
    expect(rows).toHaveLength(1);
    const row = rows[0];
    expect(row.status).toBe('pending');
    const apply = (s: Parameters<typeof bearer>[0]) =>
      http().post(`/billing/referrals/admin/${row.id}/apply`).set(bearer(s));
    await apply(owner).expect(403);
    await apply(admin).expect(201);
    await apply(admin).expect(409);
    expect(
      (await program()).referrals.find((r) =>
        r.company.startsWith('En prueba SAC'),
      )!.status,
    ).toBe('credited');
  });

  it('C12 + HU131 C7: la demo y la marca blanca no tienen código ni sello', async () => {
    const coupons = app.get<Model<Coupon>>(getModelToken(Coupon.name));
    const mine = (s: Parameters<typeof bearer>[0]) =>
      http().get('/billing/referrals').set(bearer(s)).expect(200);
    const seal = async (tenantId: string) =>
      (
        await app
          .get(EventsService)
          .findPublicEvent(await publishEvent(tenantId))
      ).madeWith;
    const publishEvent = async (tenantId: string) => {
      const slug = `ev-${tenantId}`;
      await app
        .get<Model<Event>>(getModelToken(Event.name))
        .collection.insertOne({
          slug,
          status: 'published',
          tenantId: new Types.ObjectId(tenantId),
          title: 'Fiesta',
        });
      return slug;
    };
    const demo = await registerTenant(app, 'Demo');
    await tenants.updateOne(
      { _id: demo.user.tenantId },
      { $set: { demo: true } },
    );
    const agency = await registerTenant(app, 'Agencia');
    await tenants.updateOne(
      { _id: agency.user.tenantId },
      { $set: { agency: { seats: 5 }, whiteLabel: { appName: 'Andes' } } },
    );
    const client = await registerTenant(app, 'Cliente');
    await tenants.updateOne(
      { _id: client.user.tenantId },
      { $set: { parentTenantId: new Types.ObjectId(agency.user.tenantId!) } },
    );
    for (const s of [demo, client]) {
      expect((await mine(s)).body).toEqual({ available: false });
      expect(
        await coupons.countDocuments({
          referrerTenantId: new Types.ObjectId(s.user.tenantId!),
        }),
      ).toBe(0);
    }
    expect(await seal(client.user.tenantId!)).toBe(false);
    expect(await seal(owner.user.tenantId!)).toBe(true);
    const quoteSeal = async (tenantId: string) => {
      const publicToken = `cot-${tenantId}`;
      await app
        .get<Model<Quote>>(getModelToken(Quote.name))
        .collection.insertOne({
          publicToken,
          tenantId: new Types.ObjectId(tenantId),
          number: 'C-1',
          status: 'viewed',
          currency: 'PEN',
          items: [],
          total: 0,
        });
      const res = await http().get(`/public/quotes/${publicToken}`).expect(200);
      return (res.body as { madeWith: boolean }).madeWith;
    };
    expect(await quoteSeal(client.user.tenantId!)).toBe(false);
    expect(await quoteSeal(owner.user.tenantId!)).toBe(true);
  });
});
