import { getModelToken } from '@nestjs/mongoose';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Model } from 'mongoose';
import { AiService } from '../src/ai/ai.service';
import {
  type AiCallInfo,
  AiAlertsService,
} from '../src/ai/alerts/ai-alerts.service';
import { withProviderStatus } from '../src/ai/alerts/ai-failure';
import { AiIncident } from '../src/ai/alerts/ai-incident.schema';
import { MailService } from '../src/mail/mail.service';
import { createApp, registerTenant } from './support/app';

const MIN = 60_000;
const HOUR = 60 * MIN;
const OWNER = 'avisos@e2e.test';
const err = (msg: string, status: number) =>
  withProviderStatus(new Error(`Claude API error: ${msg}`), status);
const badKey = () => err('invalid x-api-key sk-ant-SECRETO-1234', 401);
const busy = () => err('overloaded_error', 529);

describe('Aviso por correo si una IA deja de funcionar (HU150, e2e)', () => {
  let app: NestExpressApplication;
  let alerts: AiAlertsService;
  let incidents: Model<AiIncident>;
  let send: jest.SpyInstance;
  let company: Awaited<ReturnType<typeof registerTenant>>;
  let tenants: string[];
  const t0 = new Date('2026-12-30T15:00:00Z');
  const at = (ms: number) => new Date(t0.getTime() + ms);

  const own = (over: Partial<AiCallInfo> = {}): AiCallInfo => ({
    provider: 'claude',
    model: 'claude-x',
    source: 'byok',
    tenantId: tenants[0],
    use: 'Agente «Ana»',
    ...over,
  });
  const mails = () =>
    (
      send.mock.calls as [
        { to: string; subject: string; html: string; text: string },
      ][]
    ).map((c) => c[0]);
  const toOwner = () => mails().filter((m) => m.to === OWNER);

  beforeAll(async () => {
    process.env.AI_ALERTS_ENABLED = 'true';
    process.env.AI_ALERT_EMAIL = OWNER;
    app = await createApp();
    alerts = app.get(AiAlertsService);
    // El cron de cada minuto no debe mezclarse con las pruebas.
    jest.spyOn(alerts, 'tick').mockResolvedValue();
    incidents = app.get<Model<AiIncident>>(getModelToken(AiIncident.name));
    company = await registerTenant(app, 'Botica');
    const more = [
      await registerTenant(app, 'Academia'),
      await registerTenant(app, 'Taller'),
    ];
    tenants = [company, ...more].map((s) => s.user.tenantId as string);
  });

  beforeEach(async () => {
    await incidents.deleteMany({});
    await alerts.flush(t0);
    send = jest
      .spyOn(app.get(MailService), 'sendHtml')
      .mockReset()
      .mockResolvedValue('ok');
  });

  afterAll(async () => {
    delete process.env.AI_ALERTS_ENABLED;
    delete process.env.AI_ALERT_EMAIL;
    await app.close();
  });

  it('C1, C6: clave propia inválida: un correo a Maya y otro a la empresa, sin la clave', async () => {
    await alerts.recordFailure(own(), badKey(), undefined, t0);
    await alerts.flush(t0);
    expect(
      mails()
        .map((m) => m.to)
        .sort(),
    ).toEqual([OWNER, company.email.toLowerCase()].sort());
    for (const m of mails()) {
      expect(m.subject).toContain('Claude');
      expect(m.text).toMatch(/Botica/);
      expect(m.text).toContain('Agente «Ana»');
      expect(m.text).toContain('claude-x');
      expect(m.text).toContain('no es válida');
      expect(m.text).toContain('/settings/ia');
      expect(m.html + m.text).not.toMatch(/SECRETO|x-api-key/);
    }
    expect(JSON.stringify(await incidents.find().lean())).not.toContain(
      'SECRETO',
    );
  });

  it('C1: de punta a punta, un proveedor que responde 401 deja el aviso y el error sigue igual', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response('{"error":{"type":"authentication_error"}}', {
        status: 401,
      }),
    );
    const call = app
      .get(AiService)
      .chatMessages([{ role: 'user', content: 'x' }], {
        provider: 'claude',
        apiKeys: { claude: 'sk-ant-mala' },
        use: 'Agente «Ana»',
        meter: { tenantId: tenants[0], action: 'agent_reply' },
      });
    await expect(call).rejects.toThrow('Claude API error');
    fetchSpy.mockRestore();
    for (let i = 0; i < 50 && !(await incidents.countDocuments()); i++)
      await new Promise((r) => setTimeout(r, 50));
    await alerts.flush();
    expect(toOwner()).toHaveLength(1);
  });

  it('C4: 50 fallos a la vez y dos envíos a la vez dan un correo; recuerda a las 24 h si sigue fallando', async () => {
    await Promise.all(
      Array.from({ length: 50 }, () =>
        alerts.recordFailure(own(), badKey(), undefined, t0),
      ),
    );
    expect(await incidents.countDocuments()).toBe(1);
    await Promise.all([alerts.flush(t0), alerts.flush(t0)]);
    expect(toOwner()).toHaveLength(1);

    await alerts.recordFailure(own(), badKey(), undefined, at(20 * HOUR));
    await alerts.flush(at(20 * HOUR));
    expect(toOwner()).toHaveLength(1);
    await alerts.flush(at(25 * HOUR));
    expect(toOwner()).toHaveLength(2);
    expect(toOwner()[1].subject).toContain('Sigue fallando');
    // Un día sin fallos: no insiste, lo da por resuelto y lo dice.
    await alerts.flush(at(30 * HOUR));
    expect(toOwner()).toHaveLength(2);
    await alerts.flush(at(50 * HOUR));
    await alerts.flush(at(80 * HOUR));
    expect(toOwner()).toHaveLength(3);
    expect(toOwner()[2].subject).toContain('Sin fallos en 24 horas');
  });

  it('C5: la clave del servidor junta a las 3 empresas en un correo y no escribe a ninguna', async () => {
    for (const tenantId of tenants)
      await alerts.recordFailure(
        own({ source: 'credits', tenantId }),
        badKey(),
        undefined,
        t0,
      );
    await alerts.flush(at(MIN));
    expect(mails()).toHaveLength(0);
    await alerts.flush(at(3 * MIN));
    expect(mails()).toHaveLength(1);
    expect(mails()[0].to).toBe(OWNER);
    for (const n of ['Botica', 'Academia', 'Taller'])
      expect(mails()[0].text).toContain(n);
  });

  it('C3: la saturación avisa al quinto fallo seguido; una respuesta correcta reinicia la cuenta', async () => {
    const fail = (min: number) =>
      alerts.recordFailure(own(), busy(), undefined, at(min * MIN));
    for (let i = 0; i < 4; i++) await fail(i);
    await alerts.recordSuccess(own(), at(4 * MIN));
    for (let i = 5; i < 9; i++) await fail(i);
    expect(await incidents.countDocuments()).toBe(0);
    await fail(9);
    await alerts.flush(at(9 * MIN));
    expect(toOwner()).toHaveLength(1);
  });

  it('C3: cinco fallos repartidos en más de 10 minutos no avisan', async () => {
    const info = own({ provider: 'openai' });
    for (let i = 0; i < 5; i++)
      await alerts.recordFailure(info, busy(), undefined, at(i * 4 * MIN));
    expect(await incidents.countDocuments()).toBe(0);
  });

  it('C7: al volver manda «Resuelto» una vez, y no lo cierra una respuesta pedida antes del fallo', async () => {
    await alerts.recordFailure(own(), badKey(), undefined, t0);
    await alerts.flush(t0);
    await alerts.recordSuccess(own(), at(-MIN), at(MIN));
    expect(await incidents.countDocuments({ open: true })).toBe(1);
    await alerts.recordSuccess(own(), at(30 * MIN), at(30 * MIN));
    await alerts.recordSuccess(own(), at(31 * MIN), at(31 * MIN));
    await alerts.flush(at(31 * MIN));
    await alerts.flush(at(60 * MIN));
    expect(toOwner()).toHaveLength(2);
    expect(toOwner()[1].subject).toContain('Resuelto');
    expect(toOwner()[1].text).toContain('30 min');
  });

  it('una petición rechazada no se da por resuelta con otro agente, y al repetirse no insiste ese día', async () => {
    const rejected = () => err('unsupported parameter', 400);
    await alerts.recordFailure(own(), rejected(), undefined, t0);
    await alerts.flush(t0);
    await alerts.recordSuccess(own({ use: 'Agente «Leo»' }), at(MIN), at(MIN));
    expect(await incidents.countDocuments({ open: true })).toBe(1);
    await alerts.recordSuccess(own(), at(2 * MIN), at(2 * MIN));
    await alerts.flush(at(3 * MIN));
    await alerts.recordFailure(own(), rejected(), undefined, at(5 * MIN));
    await alerts.flush(at(6 * MIN));
    expect(toOwner().map((m) => m.subject.split(':')[0])).toEqual([
      'Dejó de funcionar',
      'Resuelto',
    ]);
  });

  it('si se cambió de proveedor no recuerda en falso: cierra a las 24 h del último fallo', async () => {
    await alerts.recordFailure(own(), badKey(), undefined, t0);
    await alerts.flush(at(MIN));
    await alerts.recordFailure(own(), badKey(), undefined, at(20 * MIN));
    for (const h of [12, 24.1, 24.5, 30]) await alerts.flush(at(h * HOUR));
    expect(toOwner().map((m) => m.subject.split(':')[0])).toEqual([
      'Dejó de funcionar',
      'Sin fallos en 24 horas',
    ]);
    expect(await incidents.countDocuments({ open: true })).toBe(0);
  });

  it('R4: un modelo rechazado con la clave de Maya da un solo correo, no uno por agente', async () => {
    for (const tenantId of tenants)
      await alerts.recordFailure(
        own({ source: 'credits', tenantId, use: `Agente de ${tenantId}` }),
        err('unsupported parameter', 400),
        undefined,
        t0,
      );
    // Que a otro le funcione no lo da por resuelto.
    await alerts.recordSuccess(own({ source: 'credits' }), at(MIN), at(MIN));
    await alerts.flush(at(3 * MIN));
    expect(mails()).toHaveLength(1);
    expect(mails()[0].text).toContain('Taller');
  });

  it('si vuelve a funcionar mientras sale el aviso, también manda «Resuelto»', async () => {
    await alerts.recordFailure(own(), badKey(), undefined, t0);
    send.mockImplementationOnce(async () => {
      await alerts.recordSuccess(own(), at(MIN), at(MIN));
      return 'ok';
    });
    await alerts.flush(at(MIN));
    await alerts.flush(at(2 * MIN));
    expect(toOwner().map((m) => m.subject.split(':')[0])).toEqual([
      'Dejó de funcionar',
      'Resuelto',
    ]);
  });

  it('una conversación demasiado larga no es una caída; repetida cinco veces, sí', async () => {
    const long = () => err('prompt is too long', 400);
    for (let i = 0; i < 4; i++)
      await alerts.recordFailure(own(), long(), undefined, at(i * MIN));
    expect(await incidents.countDocuments()).toBe(0);
    await alerts.recordFailure(own(), long(), undefined, at(4 * MIN));
    expect(await incidents.countDocuments()).toBe(1);
  });

  it('R8: con el clasificador en Claude y el agente en «Automático», dice que respondió otro', async () => {
    const shared = own({ source: 'credits' });
    const helper = { ...shared, auxiliary: true };
    await alerts.recordFailure(helper, badKey(), undefined, t0);
    await alerts.recordFailure(shared, badKey(), 'openai', t0);
    await alerts.recordFailure(helper, badKey(), undefined, at(MIN));
    await alerts.flush(at(3 * MIN));
    expect(mails()[0].text).toContain('respondió OpenAI en su lugar');
  });

  it('si a una empresa nadie la cubre, no dice que el servicio sigue activo', async () => {
    const shared = own({ source: 'credits' });
    await alerts.recordFailure(shared, badKey(), undefined, t0);
    await alerts.recordFailure(shared, badKey(), 'openai', t0);
    await alerts.flush(at(3 * MIN));
    expect(mails()[0].text).not.toContain('sigue activo');
  });

  it('un archivo ilegible del cliente no es una caída', async () => {
    await alerts.recordFailure(
      own({ userFile: true }),
      err('Could not process image', 400),
      undefined,
      t0,
    );
    expect(await incidents.countDocuments()).toBe(0);
  });

  it('R8: dice qué proveedor respondió en su lugar', async () => {
    await alerts.recordFailure(own(), badKey(), 'openai', t0);
    await alerts.flush(t0);
    expect(toOwner()[0].text).toContain('respondió OpenAI en su lugar');
  });

  it('si el correo falla lo reintenta solo a quien faltó', async () => {
    send.mockImplementation((m: { to: string }) =>
      m.to === OWNER ? Promise.reject(new Error('caído')) : Promise.resolve(''),
    );
    await alerts.recordFailure(own(), badKey(), undefined, t0);
    await alerts.flush(t0);
    send.mockClear().mockResolvedValue('ok');
    await alerts.flush(at(6 * MIN));
    expect(mails().map((m) => m.to)).toEqual([OWNER]);
  });

  it('C8: con la base caída la llamada responde igual y el error original no cambia', async () => {
    const down = jest.spyOn(incidents, 'updateOne').mockImplementation(() => {
      throw new Error('sin base');
    });
    const boom = badKey();
    await expect(alerts.watch(own(), () => Promise.reject(boom))).rejects.toBe(
      boom,
    );
    await expect(
      alerts.watch(own(), () => Promise.resolve('hola')),
    ).resolves.toBe('hola');
    await new Promise((r) => setTimeout(r, 50));
    down.mockRestore();
  });

  it('apagado no anota nada', async () => {
    process.env.AI_ALERTS_ENABLED = 'false';
    await expect(
      alerts.watch(own(), () => Promise.reject(badKey())),
    ).rejects.toThrow();
    await new Promise((r) => setTimeout(r, 50));
    process.env.AI_ALERTS_ENABLED = 'true';
    expect(await incidents.countDocuments()).toBe(0);
  });
});
