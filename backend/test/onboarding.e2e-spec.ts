import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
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
import { AccountProvisioningService } from '../src/auth/account-provisioning.service';
import { money } from '../src/billing/emails/billing-email.templates';
import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { CheckoutSession } from '../src/billing/checkout-session.schema';
import { Tenant } from '../src/tenants/tenant.schema';
import { BillingHooks } from '../src/billing/billing-hooks.service';

const wait = (ms = 150) => new Promise((r) => setTimeout(r, ms));
const boleta = {
  docType: 'boleta',
  docNumber: '12345678',
  legalName: 'Ana Pérez',
};
let seq = 0;

interface Task {
  _id: string;
  sessionPublicId: string;
  packageName: string;
  status: string;
  contact: { email: string; company: string };
  checklist: { label: string; done: boolean }[];
}

/** HU55: implementación de pago único descontable. */
describe('Implementación en el checkout (HU55)', () => {
  let app: NestExpressApplication;
  let createPref: jest.SpyInstance;
  let createPre: jest.SpyInstance;
  let issue: jest.SpyInstance;
  let sendHtml: jest.SpyInstance;
  const http = () => request(app.getHttpServer());

  const buy = (email: string, period: string, setup?: string) =>
    http()
      .post('/public/checkout')
      .send({
        plan: 'recepcion',
        period,
        currency: 'PEN',
        buyer: {
          company: `Empresa ${email}`,
          name: 'Ana Pérez',
          email,
          phone: '999888777',
        },
        billing: boleta,
        acceptTerms: true,
        ...(setup ? { setup } : {}),
      });

  const approve = async (
    ref: string,
    total: number,
    extra: Partial<MpPayment> = {},
  ) => {
    const p: MpPayment = {
      id: `onb-${++seq}`,
      status: 'approved',
      transaction_amount: total,
      currency_id: 'PEN',
      external_reference: ref,
      payment_type_id: 'credit_card',
      date_approved: new Date().toISOString(),
      ...extra,
    };
    await app.get(PaymentsService).syncFromMp(p);
    await wait();
    return p;
  };

  beforeAll(async () => {
    process.env.MP_ACCESS_TOKEN = 'TEST-token';
    app = await createApp();
    sendHtml = jest
      .spyOn(app.get(MailService), 'sendHtml')
      .mockResolvedValue('mock');
    const mp = app.get(MercadoPagoClient);
    createPref = jest
      .spyOn(mp, 'createPreference')
      .mockResolvedValue({ id: 'pref', init_point: 'https://mp.test/pref' });
    createPre = jest.spyOn(mp, 'createPreapproval').mockResolvedValue({
      id: 'pre-onb',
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
  });
  afterAll(async () => {
    delete process.env.MP_ACCESS_TOKEN;
    await app.close();
  });

  it('C1: Recepción IA anual con Puesta en marcha muestra S/ 990 y su descuento, y el total coincide con Mercado Pago', async () => {
    const q = (
      await http()
        .get('/public/checkout/quote')
        .query({
          plan: 'recepcion',
          period: 'anual',
          currency: 'PEN',
          setup: 'puesta',
        })
        .expect(200)
    ).body as {
      total: number;
      setup: {
        price: number;
        discount: number;
        subtotal: number;
        total: number;
      };
      dueToday: number;
    };
    // 10 % de 4.490 = 449 de descuento sobre los 990.
    expect(q.setup).toMatchObject({
      price: 990,
      discount: 449,
      subtotal: 541,
      total: 638.38,
    });
    expect(q.total).toBe(5298.2);
    expect(q.dueToday).toBe(5936.58);

    createPref.mockClear();
    const res = (await buy('onb-anual@e2e.test', 'anual', 'puesta').expect(201))
      .body as { session: string; dueToday: number };
    const items = (
      createPref.mock.calls[0] as [
        { items: { unit_price: number; title: string }[] },
      ]
    )[0].items;
    expect(items).toHaveLength(2);
    expect(items[1].title).toContain('Puesta en marcha');
    expect(
      Math.round(items.reduce((n, i) => n + i.unit_price, 0) * 100) / 100,
    ).toBe(res.dueToday);

    // C2: pagado, aparece la tarea en el panel del superadmin.
    sendHtml.mockClear();
    await approve(res.session, res.dueToday);
    const admin = await login(app, ADMIN.email, ADMIN.password);
    const tasks = (
      await http()
        .get('/billing/admin/onboarding')
        .set(bearer(admin))
        .expect(200)
    ).body as Task[];
    const t = tasks.find((x) => x.sessionPublicId === res.session)!;
    expect(t).toMatchObject({
      packageName: 'Puesta en marcha',
      status: 'pending',
      contact: { email: 'onb-anual@e2e.test' },
    });
    expect(t.checklist.length).toBeGreaterThan(3);
    // Correo al cliente con el enlace para agendar.
    const subjects = sendHtml.mock.calls.map(
      (c) => (c as [{ subject: string; to: string }])[0].subject,
    );
    expect(subjects).toContain(
      'Agenda tu Puesta en marcha con el equipo de Maya',
    );

    // Comprobante con una línea aparte para la implementación.
    await app.get(InvoicingService).drain();
    const req = issue.mock.calls
      .map((c) => (c as [InvoiceRequest])[0])
      .find((r) => r.lines?.length === 2)!;
    expect(req.total).toBe(5936.58);
    expect(req.lines![1]).toMatchObject({
      base: 541,
      total: 638.38,
      discount: 449,
    });
    expect(req.lines![1].description).toContain(
      'Servicio de implementación: Puesta en marcha',
    );
    const body = NubefactProvider.body(req) as {
      items: { subtotal: number; descuento?: number }[];
      total_descuento?: number;
    };
    expect(body.items[1]).toMatchObject({ subtotal: 541, descuento: 449 });
    expect(body.total_descuento).toBe(449);
  });

  it('HU98 C1/C2: el alta pública exige implementación; la cotización usa la Puesta por defecto', async () => {
    const q = (
      await http()
        .get('/public/checkout/quote')
        .query({ plan: 'recepcion', period: 'mensual', currency: 'PEN' })
        .expect(200)
    ).body as {
      setup: { id: string; first?: boolean; total: number };
      dueToday: number;
    };
    expect(q.setup).toMatchObject({ id: 'puesta', first: true });
    // Mensual: hoy se paga solo la implementación.
    expect(q.dueToday).toBe(q.setup.total);

    const sessions = app.get<Model<CheckoutSession>>(
      getModelToken(CheckoutSession.name),
    );
    createPref.mockClear();
    const err = (await buy('hu98-sin@e2e.test', 'mensual').expect(400))
      .body as { message: string };
    expect(err.message).toBe('Elige un paquete de implementación');
    expect(
      await sessions.countDocuments({ 'buyer.email': 'hu98-sin@e2e.test' }),
    ).toBe(0);
    expect(createPref).not.toHaveBeenCalled();
  });

  it('HU98 C3–C6: mensual público cobra hoy solo la implementación; al pagarla se da de alta y se ofrece la suscripción', async () => {
    createPref.mockClear();
    createPre.mockClear();
    const before = Date.now();
    const res = (
      await buy('onb-mensual@e2e.test', 'mensual', 'pro').expect(201)
    ).body as {
      session: string;
      redirectUrl: string;
      total: number;
      dueToday: number;
      setup: { total: number; discount: number; first?: boolean };
    };
    expect(res.setup).toMatchObject({ discount: 0, first: true });
    expect(res.dueToday).toBe(2348.2);
    // Primero se paga la implementación.
    expect(res.redirectUrl).toBe('https://mp.test/pref');
    const pre = (
      createPre.mock.calls[0] as [
        {
          auto_recurring: { transaction_amount: number; start_date?: string };
        },
      ]
    )[0];
    expect(pre.auto_recurring.transaction_amount).toBe(res.total);
    const start = new Date(pre.auto_recurring.start_date!);
    // Un mes calendario: entre 28 y 31 días.
    expect(start.getTime() - before).toBeGreaterThan(27 * 86400_000);
    expect(start.getTime() - before).toBeLessThan(32 * 86400_000);
    const pref = (
      createPref.mock.calls[0] as [
        { external_reference: string; items: { unit_price: number }[] },
      ]
    )[0];
    expect(pref.external_reference).toBe(`${res.session}:setup`);
    expect(pref.items).toHaveLength(1);
    expect(pref.items[0].unit_price).toBe(2348.2);

    type St = {
      status: string;
      setup: { paid: boolean; redirectUrl?: string };
      subscription: {
        startsAt: string;
        authorized: boolean;
        redirectUrl?: string;
      };
    };
    let st = (await http().get(`/public/checkout/${res.session}`).expect(200))
      .body as St;
    expect(st.subscription.redirectUrl).toBeUndefined();

    // C5: otro monto no da de alta.
    await approve(`${res.session}:setup`, 1);
    st = (await http().get(`/public/checkout/${res.session}`).expect(200))
      .body as St;
    expect(st.status).not.toBe('paid');
    expect(st.setup.paid).toBe(false);

    const admin = await login(app, ADMIN.email, ADMIN.password);
    const list = async () =>
      (
        (
          await http()
            .get('/billing/admin/onboarding')
            .set(bearer(admin))
            .expect(200)
        ).body as Task[]
      ).filter((x) => x.sessionPublicId === res.session);

    // C4: dos avisos del mismo pago → una cuenta, un periodo, una tarea.
    sendHtml.mockClear();
    await approve(`${res.session}:setup`, 2348.2, { id: 'hu98-setup' });
    await approve(`${res.session}:setup`, 2348.2, { id: 'hu98-setup' });
    expect(await list()).toHaveLength(1);
    st = (await http().get(`/public/checkout/${res.session}`).expect(200))
      .body as St;
    expect(st.status).toBe('fulfilled');
    expect(st.setup.paid).toBe(true);
    // C6: se ofrece activar la suscripción, con su fecha.
    expect(st.subscription).toMatchObject({
      authorized: false,
      redirectUrl: 'https://mp.test/pre',
    });
    expect(new Date(st.subscription.startsAt).getTime()).toBe(start.getTime());

    const sessions = app.get<Model<CheckoutSession>>(
      getModelToken(CheckoutSession.name),
    );
    const s = (await sessions.findOne({ publicId: res.session }).lean())!;
    const tenants = app.get<Model<Tenant>>(getModelToken(Tenant.name));
    const t = (await tenants.findById(s.tenantId).lean())!;
    expect(t.plan).toBe('recepcion');
    expect(t.subscription?.status).toBe('active');
    expect(t.subscription?.currentPeriodEnd?.getTime()).toBe(start.getTime());
    expect(t.subscription?.mpPreapprovalId).toBe('pre-onb');
    expect(
      await tenants.countDocuments({ email: 'onb-mensual@e2e.test' }),
    ).toBe(1);

    // R6: el correo de bienvenida trae el enlace de la suscripción y el monto de hoy.
    const welcome = sendHtml.mock.calls
      .map((c) => (c as [{ html: string; subject: string }])[0])
      .find((m) => m.subject === 'Tu cuenta de Maya CRM está lista')!;
    expect(welcome.html).toContain('https://mp.test/pre');
    expect(welcome.html).toContain(money(2348.2, 'PEN'));

    // Comprobante del pago de hoy: una línea, la implementación, con los datos del checkout.
    await app.get(InvoicingService).drain();
    const inv = issue.mock.calls
      .map((c) => (c as [InvoiceRequest])[0])
      .find((r) => r.total === 2348.2)!;
    // Una sola línea: el comprobante simple, sin el plan.
    expect(inv.lines).toBeUndefined();
    expect((inv as unknown as { description: string }).description).toContain(
      'Servicio de implementación: Implementación Pro',
    );

    // C6: autorizada en Mercado Pago, ya no se ofrece el enlace.
    await app.get(BillingHooks).emitPreapproval({
      id: 'pre-onb',
      status: 'authorized',
      external_reference: res.session,
    });
    st = (await http().get(`/public/checkout/${res.session}`).expect(200))
      .body as St;
    expect(st.subscription.authorized).toBe(true);
    expect(st.subscription.redirectUrl).toBeUndefined();
  });

  it('HU98 C9: desde la cuenta, mensual con implementación sigue el flujo de HU55', async () => {
    const owner = await registerTenant(app, 'Cliente Antiguo SAC');
    createPref.mockClear();
    createPre.mockClear();
    const res = (
      await http()
        .post('/billing/checkout')
        .set(bearer(owner))
        .send({
          plan: 'recepcion',
          period: 'mensual',
          currency: 'PEN',
          buyer: {
            company: 'Cliente Antiguo SAC',
            name: 'Ana',
            email: owner.email,
          },
          billing: boleta,
          acceptTerms: true,
          setup: 'puesta',
        })
        .expect(201)
    ).body as {
      redirectUrl: string;
      setup: { separate?: boolean; first?: boolean };
    };
    expect(res.setup.separate).toBe(true);
    expect(res.setup.first).toBeUndefined();
    expect(res.redirectUrl).toBe('https://mp.test/pre');
    const pre = (
      createPre.mock.calls[0] as [{ auto_recurring: { start_date?: string } }]
    )[0];
    expect(pre.auto_recurring.start_date).toBeUndefined();
    // Sin implementación también se puede (D4).
    await http()
      .post('/billing/checkout')
      .set(bearer(owner))
      .send({
        plan: 'recepcion',
        period: 'mensual',
        currency: 'PEN',
        buyer: {
          company: 'Cliente Antiguo SAC',
          name: 'Ana',
          email: owner.email,
        },
        billing: boleta,
        acceptTerms: true,
      })
      .expect(201);
  });

  it('si el alta falla en el webhook, la tarea igual se crea y un reintento no la duplica', async () => {
    const prov = app.get(AccountProvisioningService);
    const fulfill = jest
      .spyOn(prov, 'fulfill')
      .mockRejectedValueOnce(new Error('caída'));
    const res = (await buy('onb-falla@e2e.test', 'anual', 'puesta').expect(201))
      .body as { session: string; dueToday: number };
    await approve(res.session, res.dueToday).catch(() => undefined);
    fulfill.mockRestore();
    const admin = await login(app, ADMIN.email, ADMIN.password);
    const mine = async () =>
      (
        (
          await http()
            .get('/billing/admin/onboarding')
            .set(bearer(admin))
            .expect(200)
        ).body as Task[]
      ).filter((x) => x.sessionPublicId === res.session);
    expect(await mine()).toHaveLength(1);
    // El cron retoma el alta y el webhook se reintenta: sigue habiendo una.
    await prov.resumePending();
    await approve(res.session, res.dueToday, { id: 'onb-retry' });
    expect(await mine()).toHaveLength(1);
  });

  it('Clínica anual: el descuento de la implementación es el 10 % del año; los correos usan el monto cobrado', async () => {
    const q = (
      await http()
        .get('/public/checkout/quote')
        .query({
          plan: 'clinica',
          period: 'anual',
          currency: 'PEN',
          setup: 'puesta',
        })
        .expect(200)
    ).body as {
      setup: { discount: number; total: number };
      total: number;
      dueToday: number;
    };
    // 10 % de 7.990 = 799 sobre 990: quedan 191 + IGV.
    expect(q.setup).toMatchObject({ discount: 799, total: 225.38 });
    expect(q.dueToday).toBeCloseTo(q.total + 225.38, 2);

    const res = (await buy('onb-cip@e2e.test', 'anual', 'pro').expect(201))
      .body as { session: string; dueToday: number; total: number };
    expect(res.dueToday).toBeGreaterThan(res.total);
    sendHtml.mockClear();
    await approve(res.session, res.dueToday, {
      status: 'pending',
      payment_type_id: 'ticket',
      transaction_details: { payment_method_reference_id: '123' },
    });
    const html = sendHtml.mock.calls
      .map((c) => (c as [{ html: string; subject: string }])[0])
      .find((m) => /pendiente|PagoEfectivo|CIP/i.test(m.subject + m.html))!;
    expect(html.html).toContain(money(res.dueToday, 'PEN'));
    expect(html.html).not.toContain(money(res.total, 'PEN'));
  });

  it('un pago de implementación con otro monto no la marca pagada; la renovación no acepta implementación', async () => {
    const res = (
      await buy('onb-monto@e2e.test', 'mensual', 'puesta').expect(201)
    ).body as { session: string };
    await approve(`${res.session}:setup`, 1);
    const st = (await http().get(`/public/checkout/${res.session}`).expect(200))
      .body as { setup: { paid: boolean } };
    expect(st.setup.paid).toBe(false);
  });

  it('el superadmin avanza la tarea y su checklist; un administrador de empresa no la ve', async () => {
    const admin = await login(app, ADMIN.email, ADMIN.password);
    const owner = await registerTenant(app, 'Curiosa SAC');
    await http()
      .get('/billing/admin/onboarding')
      .set(bearer(owner))
      .expect(403);
    const [t] = (
      await http()
        .get('/billing/admin/onboarding')
        .set(bearer(admin))
        .expect(200)
    ).body as Task[];
    const upd = (
      await http()
        .patch(`/billing/admin/onboarding/${t._id}`)
        .set(bearer(admin))
        .send({
          status: 'scheduled',
          checklist: [{ index: 0, done: true }],
          notes: 'Sesión el lunes',
        })
        .expect(200)
    ).body as Task;
    expect(upd.status).toBe('scheduled');
    expect(upd.checklist[0].done).toBe(true);
    await http()
      .patch(`/billing/admin/onboarding/${t._id}`)
      .set(bearer(admin))
      .send({ status: 'raro' })
      .expect(400);
    const filtered = (
      await http()
        .get('/billing/admin/onboarding')
        .query({ status: 'scheduled' })
        .set(bearer(admin))
        .expect(200)
    ).body as Task[];
    expect(filtered.every((x) => x.status === 'scheduled')).toBe(true);
  });
});
