import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { ThrottlerGuard } from '@nestjs/throttler';
import { MailService } from '../src/mail/mail.service';
import { ComplaintsService } from '../src/complaints/complaints.service';
import type { CreateComplaintDto } from '../src/complaints/dto/complaints.dto';
import {
  ADMIN,
  bearer,
  createApp,
  login,
  registerTenant,
  type Session,
} from './support/app';

interface Sheet {
  id: string;
  code: string;
  status: string;
  copySent: boolean;
  copySentAt?: string;
  response?: string;
  provider: { legalName: string; ruc: string; address: string; code: string };
  consumer: { guardian?: { name: string } };
}
interface Mail {
  to: string;
  subject: string;
  html: string;
}

const BODY = {
  type: 'reclamo',
  name: 'Ana <b>Pérez</b>',
  docType: 'DNI',
  docNumber: '45678912',
  address: 'Jr. Lima 123',
  email: 'ana@correo.test',
  goodType: 'servicio',
  goodDescription: 'Plan Crece mensual',
  amount: 293.82,
  currency: 'PEN',
  detail: 'Me cobraron dos veces.',
  request: 'Quiero la devolución.',
  accepted: true,
};

/** HU136: Libro de Reclamaciones virtual según el D.S. 011-2011-PCM. */
describe('Libro de Reclamaciones (HU136, e2e)', () => {
  let app: NestExpressApplication;
  let admin: Session;
  let tenant: Session;
  let sendHtml: jest.SpyInstance;
  const http = () => request(app.getHttpServer());
  const post = (body: object) => http().post('/public/complaints').send(body);
  const mails = () => sendHtml.mock.calls.map((c) => (c as [Mail])[0]);

  beforeAll(async () => {
    process.env.COMPANY_RUC = '20123456786';
    process.env.COMPLAINTS_EMAIL = 'libro@maya.test, otra@maya.test';
    app = await createApp();
    // El límite por IP se prueba aparte; aquí todas salen de la misma.
    jest.spyOn(ThrottlerGuard.prototype, 'canActivate').mockResolvedValue(true);
    admin = await login(app, ADMIN.email, ADMIN.password);
    tenant = await registerTenant(app, 'Reclamos SAC');
    sendHtml = jest
      .spyOn(app.get(MailService), 'sendHtml')
      .mockResolvedValue('mock');
  });
  beforeEach(() => sendHtml.mockReset().mockResolvedValue('mock'));
  afterAll(async () => {
    delete process.env.COMPANY_RUC;
    delete process.env.COMPLAINTS_EMAIL;
    jest.restoreAllMocks();
    await app.close();
  });

  it('C1: registra la hoja con correlativo, proveedor y copia automática', async () => {
    const res = (await post(BODY).expect(201)).body as Sheet;
    expect(res.code).toMatch(/^000000001-\d{4}$/);
    expect(res.provider).toMatchObject({ ruc: '20123456786' });
    expect(res.provider.address).toContain('Lima');
    expect(res.copySent).toBe(true);
    const copy = mails().find((m) => m.to === BODY.email)!;
    expect(copy.subject).toContain(res.code);
    expect(copy.html).toContain('Me cobraron dos veces.');
    expect(copy.html).toContain('quince (15) días hábiles');
    // Lo que escribe el consumidor va escapado.
    expect(copy.html).not.toContain('<b>Pérez</b>');
    for (const to of ['libro@maya.test', 'otra@maya.test'])
      expect(mails().some((m) => m.to === to)).toBe(true);
  });

  it('C2: valida lo mínimo de la norma', async () => {
    for (const bad of [
      { accepted: false },
      { docNumber: '123' },
      { docType: 'RUC', docNumber: '20123456789' },
      { email: 'x' },
      { address: ' ' },
      { detail: '' },
      { request: '' },
      { type: 'otro' },
      { amount: -1 },
      { isMinor: true },
    ])
      await post({ ...BODY, ...bad }).expect(400);
  });

  it('C2: una queja no exige pedido y un menor lleva a su representante', async () => {
    const res = (
      await post({
        ...BODY,
        type: 'queja',
        request: undefined,
        amount: undefined,
        isMinor: true,
        guardianName: 'Luis Pérez',
        guardianAddress: 'Jr. Lima 123',
        guardianPhone: '999999999',
        guardianEmail: 'luis@correo.test',
      }).expect(201)
    ).body as Sheet;
    expect(res.consumer.guardian?.name).toBe('Luis Pérez');
  });

  it('C3: hojas simultáneas no repiten número ni dejan huecos', async () => {
    const svc = app.get(ComplaintsService);
    const at = new Date('2031-05-05T15:00:00Z');
    const all = await Promise.all(
      [1, 2, 3, 4].map(() => svc.create(BODY as CreateComplaintDto, at)),
    );
    expect(all.map((s) => s.code).sort()).toEqual(
      [1, 2, 3, 4].map((n) => `00000000${n}-2031`),
    );
  });

  it('C4: si el correo falla la hoja queda registrada y se puede reenviar', async () => {
    sendHtml.mockRejectedValue(new Error('sin correo'));
    const res = (await post(BODY).expect(201)).body as Sheet;
    expect(res.copySent).toBe(false);
    const list = (
      await http().get('/admin/complaints').set(bearer(admin)).expect(200)
    ).body as Sheet[];
    const row = list.find((s) => s.code === res.code)!;
    expect(row.copySentAt).toBeUndefined();
    sendHtml.mockResolvedValue('mock');
    const again = (
      await http()
        .post(`/admin/complaints/${row.id}/resend`)
        .set(bearer(admin))
        .expect(201)
    ).body as Sheet;
    expect(again.copySentAt).toBeTruthy();
  });

  it('C5: la respuesta sale por correo y solo entonces queda respondida', async () => {
    const code = ((await post(BODY).expect(201)).body as Sheet).code;
    const open = async () =>
      (
        (
          await http()
            .get('/admin/complaints?status=open')
            .set(bearer(admin))
            .expect(200)
        ).body as Sheet[]
      ).find((s) => s.code === code);
    const { id } = (await open())!;
    const respond = () =>
      http()
        .post(`/admin/complaints/${id}/respond`)
        .set(bearer(admin))
        .send({ response: 'Te devolvemos el cobro.' });
    sendHtml.mockRejectedValueOnce(new Error('sin correo'));
    await respond().expect(502);
    expect(await open()).toBeTruthy();
    sendHtml.mockClear();
    const done = (await respond().expect(201)).body as Sheet;
    expect(done).toMatchObject({
      status: 'answered',
      response: 'Te devolvemos el cobro.',
    });
    expect(mails()[0].to).toBe(BODY.email);
    await respond().expect(400);
    expect(await open()).toBeUndefined();
  });

  it('C6: solo el superadmin ve y responde las hojas', async () => {
    await http().get('/admin/complaints').expect(401);
    await http().get('/admin/complaints').set(bearer(tenant)).expect(403);
    await http()
      .post('/admin/complaints/abc/respond')
      .set(bearer(tenant))
      .send({ response: 'x' })
      .expect(403);
    await http()
      .post('/admin/complaints/abc/respond')
      .set(bearer(admin))
      .send({ response: 'x' })
      .expect(404);
  });
});
