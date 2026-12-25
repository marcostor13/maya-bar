import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose, { Connection, Types } from 'mongoose';
import { PLANS } from '../billing/plans.catalog';
import { Tenant, TenantSchema } from '../tenants/tenant.schema';
import {
  ContentConfig,
  ContentConfigSchema,
  ContentPiece,
  ContentPieceSchema,
  ContentTopic,
  ContentTopicSchema,
  type Derivatives,
} from './autopilot.schemas';
import {
  AutopilotService,
  addDays,
  channelsForDay,
  engagement,
  limaAt,
  weekday,
} from './autopilot.service';
import { AuthError, PUBLISHERS } from './publishers';
import { checkConnection, verifyBlog, verifyPost } from './verify';

jest.mock('./verify', () => ({
  checkConnection: jest.fn(),
  verifyBlog: jest.fn(),
  verifyPost: jest.fn(),
}));
const blogOk = verifyBlog as jest.Mock;
const postState = verifyPost as jest.Mock;
const connection = checkConnection as jest.Mock;

jest.mock('./render', () => ({
  slidePng: jest.fn(() => Promise.resolve(Buffer.from('png'))),
  pngToJpeg: jest.fn(() => Promise.resolve(Buffer.from('jpg'))),
  storyVideo: jest.fn(() => Promise.resolve(Buffer.from('mp4'))),
}));

const TUESDAY = '2026-12-15';
const SATURDAY = '2026-12-19';
const SUNDAY = '2026-12-20';

const good = (): Derivatives => ({
  linkedin: 'LinkedIn',
  facebook: 'Facebook',
  instagram: 'Instagram',
  hashtags: ['ventas'],
  slides: [
    { title: 'Uno', body: 'a' },
    { title: 'Dos', body: 'b' },
    { title: 'Tres', body: 'c' },
  ],
  videoTitle: 'Video',
  videoDescription: 'Desc',
});

let mongod: MongoMemoryServer;
let conn: Connection;
let svc: AutopilotService;
let writer: {
  configured: jest.Mock;
  planWeek: jest.Mock;
  derive: jest.Mock;
  score: jest.Mock;
};
let drafts: Record<string, jest.Mock>;
let mail: { sendHtml: jest.Mock };
let titleN = 0;
const TITLES = [
  'Cómo responder rápido en WhatsApp',
  'Cuánto cuesta la API oficial en Perú',
  'Guía de agentes de IA para clínicas',
  'Embudo de ventas para academias',
  'Plantillas de WhatsApp que sí se aprueban',
  'Errores al importar contactos',
];

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  conn = await mongoose.createConnection(mongod.getUri()).asPromise();
}, 60_000); // Mongo en memoria tarda en arrancar con la suite en paralelo.
afterAll(async () => {
  await conn.close();
  await mongod.stop();
});

beforeEach(async () => {
  blogOk.mockReset().mockResolvedValue({ state: 'verified', detail: 'ok' });
  postState.mockReset().mockResolvedValue({ state: 'verified', detail: 'ok' });
  connection.mockReset();
  await conn.dropDatabase();
  writer = {
    configured: jest.fn(() => true),
    planWeek: jest.fn((b: { days: string[] }) =>
      Promise.resolve(
        b.days.map((day) => ({
          day,
          pillar: 'funcion',
          topic: `Tema ${day}`,
          angle: 'a',
          keyword: 'k',
        })),
      ),
    ),
    derive: jest.fn(() => Promise.resolve(good())),
    score: jest.fn(() => Promise.resolve({ score: 8, notes: 'bien' })),
  };
  drafts = {
    generate: jest.fn(() =>
      Promise.resolve({
        _id: new Types.ObjectId(),
        slug: `guias/g${++titleN}`,
        page: {
          title: TITLES[titleN % TITLES.length],
          h1: 'h',
          answer: 'a',
          sections: [],
          faqs: [],
          related: [],
        },
      }),
    ),
    publish: jest.fn(() => Promise.resolve({})),
    setStatus: jest.fn(() => Promise.resolve({})),
    existingPaths: jest.fn(() => Promise.resolve([])),
    recentQueries: jest.fn(() => Promise.resolve([])),
  };
  mail = { sendHtml: jest.fn(() => Promise.resolve()) };
  const env: Record<string, string> = {
    JWT_SECRET: 'secreto-de-prueba',
    NODE_ENV: 'test',
  };
  svc = new AutopilotService(
    conn.model(ContentConfig.name, ContentConfigSchema),
    conn.model(ContentTopic.name, ContentTopicSchema),
    conn.model(ContentPiece.name, ContentPieceSchema),
    conn.model(Tenant.name, TenantSchema),
    {
      siteUrl: 'https://mayacrm.site',
      defaultEmail: () => 'ventas@test',
    } as never,
    drafts as never,
    writer as never,
    {
      uploadBuffer: jest.fn((_b: Buffer, _t: string, f: string, n: string) =>
        Promise.resolve({ url: `https://s3/${f}/${n}` }),
      ),
    } as never,
    mail as never,
    { get: (k: string) => env[k], getOrThrow: (k: string) => env[k] } as never,
  );
});

const pieces = () =>
  conn.model<ContentPiece>(ContentPiece.name, ContentPieceSchema);

describe('fechas y reglas del calendario', () => {
  it('Lima es UTC−5 y el sábado solo publica las redes elegidas', () => {
    expect(limaAt(TUESDAY, '12:00').toISOString()).toBe(
      '2026-12-15T17:00:00.000Z',
    );
    expect(weekday(TUESDAY)).toBe(2);
    expect(addDays(TUESDAY, 5)).toBe(SUNDAY);
    const cfg = { saturdayChannels: ['blog', 'instagram'] as never };
    expect(channelsForDay(cfg, SATURDAY)).toEqual(['blog', 'instagram']);
    expect(channelsForDay(cfg, SUNDAY)).toEqual([]);
    expect(channelsForDay(cfg, TUESDAY)).toHaveLength(6);
  });

  it('el puntaje pesa más los registros que los me gusta', () => {
    expect(engagement({ likes: 10 })).toBe(10);
    expect(engagement({ signups: 1 })).toBe(50);
  });
});

describe('configuración', () => {
  it('guarda los secretos cifrados y nunca los devuelve', async () => {
    const v = await svc.updateChannel('facebook', {
      enabled: true,
      accountId: '9',
      secret: '{"token":"EAA-secreto"}',
    });
    expect(v.channels.facebook).toMatchObject({
      connected: true,
      enabled: true,
      accountId: '9',
    });
    expect(JSON.stringify(v)).not.toContain('EAA-secreto');
    const raw = await conn
      .collection('content_config')
      .findOne({ key: 'main' });
    expect(JSON.stringify(raw)).not.toContain('EAA-secreto');
    await expect(
      svc.updateChannel('facebook', { secret: 'no-json' }),
    ).rejects.toThrow('JSON');
    await expect(
      svc.updateChannel('facebook', { time: '25:00' }),
    ).rejects.toThrow('Hora');
  });
});

describe('plan semanal', () => {
  it('no pisa un tema escrito a mano', async () => {
    await svc.setTopic(TUESDAY, { pillar: 'industria', topic: 'Mi tema' });
    await svc.planDays([TUESDAY, addDays(TUESDAY, 1)]);
    expect(writer.planWeek.mock.calls[0][0].days).toEqual([
      addDays(TUESDAY, 1),
    ]);
    const t = await conn.collection('content_topics').findOne({ day: TUESDAY });
    expect(t?.topic).toBe('Mi tema');
  });
});

describe('pieza del día', () => {
  it('en modo revisión queda lista, con el blog pendiente y las redes sin conectar para copiar', async () => {
    const p = await svc.generateFor(TUESDAY);
    expect(p.status).toBe('ready');
    expect(writer.planWeek).toHaveBeenCalled();
    expect(drafts.generate).toHaveBeenCalledWith(
      expect.objectContaining({
        notify: false,
        topic: expect.objectContaining({ topic: `Tema ${TUESDAY}` }),
      }),
    );
    const byCh = Object.fromEntries(p.posts.map((x) => [x.channel, x]));
    expect(byCh.blog.status).toBe('pending');
    expect(byCh.facebook).toMatchObject({
      status: 'skipped',
      error: expect.stringContaining('Sin conectar'),
    });
    expect(p.assets.feed).toHaveLength(3);
    expect(p.assets.video).toContain('video.mp4');
    expect(mail.sendHtml).toHaveBeenCalledWith(
      expect.objectContaining({ subject: expect.stringContaining('listo') }),
    );
    // Una sola pieza por día.
    await svc.generateFor(TUESDAY);
    expect(drafts.generate).toHaveBeenCalledTimes(1);
  });

  it('si los controles fallan pide otra versión y, si sigue mal, queda en revisión y no se publica', async () => {
    const bad = {
      ...good(),
      facebook: 'Cuesta S/ 37 y somos socio oficial de Meta',
    };
    writer.derive.mockResolvedValue(bad);
    await svc.updateConfig({ mode: 'auto' });
    await svc.updateChannel('blog', { time: '00:00' });
    const p = await svc.generateFor(TUESDAY);
    expect(writer.derive).toHaveBeenCalledTimes(2);
    expect(writer.derive.mock.calls[1][0].feedback).toContain('S/ 37');
    expect(p.status).toBe('needs_review');
    expect(p.problems.join(' ')).toMatch(/socio oficial/);
    await svc.publishDue();
    expect(drafts.publish).not.toHaveBeenCalled();
  });

  it('un puntaje bajo también bloquea', async () => {
    writer.score.mockResolvedValue({ score: 4, notes: 'flojo' });
    const p = await svc.generateFor(TUESDAY);
    expect(p.status).toBe('needs_review');
    expect(p.problems.join(' ')).toContain('4/10');
  });

  it('si se pasa el tope diario de IA, la pieza queda fallida y avisa', async () => {
    await svc.updateConfig({ maxAiCallsPerDay: 3 });
    const p = await svc.generateFor(TUESDAY);
    expect(p.status).toBe('failed');
    expect(p.error).toContain('tope diario');
    expect(mail.sendHtml).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('No se pudo'),
      }),
    );
  });
});

describe('publicación', () => {
  const fb = jest.fn();
  beforeEach(async () => {
    fb.mockReset();
    PUBLISHERS.facebook = fb;
    await svc.updateConfig({ mode: 'auto' });
    await svc.updateChannel('blog', { time: '00:00' });
    await svc.updateChannel('facebook', {
      enabled: true,
      time: '00:00',
      accountId: '9',
      secret: '{"token":"t"}',
    });
  });

  it('en automático publica primero el blog y luego la red, con UTM de la red', async () => {
    fb.mockResolvedValue({
      externalId: '9_1',
      url: 'https://facebook.com/9_1',
    });
    const p = await svc.generateFor(TUESDAY);
    expect(p.status).toBe('approved');
    await svc.publishDue();
    expect(drafts.publish).toHaveBeenCalledTimes(1);
    const [input, acc, secret] = fb.mock.calls[0];
    expect(input.url).toBe(
      `https://mayacrm.site/${p.slug}?utm_source=facebook&utm_medium=social&utm_campaign=maya-auto-${TUESDAY}`,
    );
    expect(acc.accountId).toBe('9');
    expect(secret).toEqual({ token: 't' });
    const after = (await pieces().findOne({ day: TUESDAY }).lean())!;
    expect(after.status).toBe('done');
    expect(after.posts.find((x) => x.channel === 'facebook')).toMatchObject({
      status: 'published',
      externalId: '9_1',
    });
    // No se publica dos veces.
    await svc.publishDue();
    expect(fb).toHaveBeenCalledTimes(1);
  });

  it('un error pasajero se reintenta más tarde; un token vencido falla, marca la red y avisa', async () => {
    fb.mockRejectedValueOnce(new Error('timeout'));
    await svc.generateFor(TUESDAY);
    await svc.publishDue();
    let post = (await pieces().findOne({ day: TUESDAY }).lean())!.posts.find(
      (x) => x.channel === 'facebook',
    )!;
    expect(post).toMatchObject({
      status: 'pending',
      attempts: 1,
      error: 'timeout',
    });
    expect(new Date(post.scheduledFor).getTime()).toBeGreaterThan(Date.now());

    const id = String((await pieces().findOne({ day: TUESDAY }).lean())!._id);
    fb.mockRejectedValueOnce(new AuthError('Facebook: token vencido'));
    await svc.publishNow(id, 'facebook');
    post = (await pieces().findOne({ day: TUESDAY }).lean())!.posts.find(
      (x) => x.channel === 'facebook',
    )!;
    expect(post.status).toBe('failed');
    const v = await svc.view();
    expect(v.channels.facebook.authError).toContain('token vencido');
    expect(mail.sendHtml).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('No se publicó en facebook'),
      }),
    );
  });

  it('rechazar una pieza descarta lo pendiente y la guía', async () => {
    await svc.updateConfig({ mode: 'review' });
    const p = await svc.generateFor(TUESDAY);
    const r = await svc.reject(String(p._id));
    expect(r.posts.every((x) => x.status === 'skipped')).toBe(true);
    expect(drafts.setStatus).toHaveBeenCalledWith(
      String(p.draftId),
      'rejected',
    );
    await expect(svc.publishNow(String(p._id))).rejects.toThrow('Aprueba');
  });

  it('editar los textos vuelve a pasar los controles', async () => {
    await svc.updateConfig({ mode: 'review' });
    const p = await svc.generateFor(TUESDAY);
    const pen = PLANS.inicia.monthly!.PEN;
    const ok = await svc.updateDerivatives(String(p._id), {
      facebook: `Desde S/ ${pen} al mes`,
    });
    expect(ok.problems).toEqual([]);
    const bad = await svc.updateDerivatives(String(p._id), {
      facebook: 'Desde S/ 1 al mes',
    });
    expect(bad.problems[0]).toContain('S/ 1');
  });
});

describe('comprobar la conexión (HU138)', () => {
  beforeEach(() =>
    svc.updateChannel('tiktok', {
      enabled: true,
      secret: '{"refreshToken":"R1-secreto"}',
    }),
  );

  it('guarda lo que falta, conserva el token rotado y no devuelve secretos', async () => {
    connection.mockImplementation(
      async (_c, _a, s: Record<string, string>, _apps, save) => {
        expect(s.refreshToken).toBe('R1-secreto');
        await save({ refreshToken: 'R2-secreto' });
        return { missing: ['Permiso X'], notes: [] };
      },
    );
    const v = await svc.checkChannel('tiktok');
    expect(v.channels.tiktok.check).toMatchObject({
      state: 'missing',
      missing: ['Permiso X'],
    });
    expect(JSON.stringify(v)).not.toContain('secreto');
    connection.mockImplementation((_c, _a, s: Record<string, string>) => {
      expect(s.refreshToken).toBe('R2-secreto');
      return Promise.resolve({ missing: [], notes: [] });
    });
    expect(
      (await svc.checkChannel('tiktok')).channels.tiktok.check?.state,
    ).toBe('ok');
    // Cambiar los secretos invalida la comprobación anterior.
    const n = await svc.updateChannel('tiktok', { secret: '{"a":"b"}' });
    expect(n.channels.tiktok.check ?? null).toBeNull();
  });

  it('si la red no responde no la marca como mal conectada', async () => {
    connection.mockRejectedValueOnce(new Error('HTTP 503'));
    expect(
      (await svc.checkChannel('tiktok')).channels.tiktok.check,
    ).toMatchObject({ state: 'error', missing: [], notes: ['HTTP 503'] });
    connection.mockRejectedValueOnce(new AuthError('token vencido'));
    expect(
      (await svc.checkChannel('tiktok')).channels.tiktok.check,
    ).toMatchObject({ state: 'missing', missing: ['token vencido'] });
    await expect(svc.checkChannel('facebook')).rejects.toThrow('Conecta');
    await expect(svc.checkChannel('blog')).rejects.toThrow('desconocida');
  });
});

describe('confirmar lo publicado (HU138)', () => {
  const fb = jest.fn();
  const seed = async (publishedAt: Date) => {
    await svc.updateChannel('facebook', {
      enabled: true,
      accountId: '9',
      secret: '{"token":"t"}',
    });
    const base = { attempts: 0, scheduledFor: publishedAt, publishedAt };
    return pieces().create({
      day: TUESDAY,
      status: 'done',
      title: 't',
      slug: 'guias/x',
      derivatives: good(),
      posts: [
        {
          ...base,
          channel: 'blog',
          status: 'published',
          verification: { state: 'verified', detail: 'ok' },
        },
        {
          ...base,
          channel: 'facebook',
          status: 'published',
          externalId: '9_1',
          verification: { state: 'processing', detail: 'Por confirmar' },
        },
      ],
    });
  };
  const post = async () =>
    (await pieces().findOne({ day: TUESDAY }).lean())!.posts.find(
      (x) => x.channel === 'facebook',
    )!;
  beforeEach(() => {
    fb.mockReset().mockResolvedValue({ externalId: '9_2' });
    PUBLISHERS.facebook = fb;
  });

  it('confirma con el enlace de la red y deja de consultar', async () => {
    await seed(new Date());
    postState.mockResolvedValue({
      state: 'verified',
      detail: 'ok',
      url: 'https://fb/1',
    });
    await svc.verifyDue();
    expect(await post()).toMatchObject({
      status: 'published',
      url: 'https://fb/1',
      verification: { state: 'verified' },
    });
    await svc.verifyDue();
    expect(postState).toHaveBeenCalledTimes(1);
    expect(blogOk).not.toHaveBeenCalled();
  });

  it('si la red la rechaza queda fallida, avisa y se reintenta solo esa red', async () => {
    const p = await seed(new Date());
    postState.mockResolvedValueOnce({ state: 'rejected', detail: 'duración' });
    await svc.verifyDue();
    expect(await post()).toMatchObject({ status: 'failed', error: 'duración' });
    expect(mail.sendHtml).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('facebook rechazó'),
      }),
    );
    const r = await svc.publishNow(String(p._id), 'facebook');
    expect(fb).toHaveBeenCalledTimes(1);
    expect(drafts.publish).not.toHaveBeenCalled();
    expect(r.status).toBe('done');
    expect(await post()).toMatchObject({
      status: 'published',
      externalId: '9_2',
      verification: { state: 'verified' },
    });
    // Ya publicada: no se puede volver a lanzar.
    await expect(svc.publishNow(String(p._id), 'facebook')).rejects.toThrow(
      'Aprueba',
    );
    expect(fb).toHaveBeenCalledTimes(1);
  });

  it('un fallo de red se reintenta; pasadas 24 horas se deja y avisa', async () => {
    await seed(new Date());
    postState.mockRejectedValue(new Error('HTTP 503'));
    await svc.verifyDue();
    expect((await post()).verification?.state).toBe('processing');
    expect(mail.sendHtml).not.toHaveBeenCalled();
    await pieces().updateOne(
      { day: TUESDAY, 'posts.channel': 'facebook' },
      { $set: { 'posts.$.publishedAt': new Date(Date.now() - 25 * 3600_000) } },
    );
    await svc.verifyDue();
    expect((await post()).verification).toMatchObject({
      state: 'unverifiable',
      detail: expect.stringContaining('24 horas'),
    });
    expect(mail.sendHtml).toHaveBeenCalledTimes(1);
    await svc.verifyDue();
    expect(postState).toHaveBeenCalledTimes(2);
  });

  it('una caída no pisa lo confirmado ni avisa, aunque hayan pasado días', async () => {
    const p = await seed(new Date(Date.now() - 72 * 3600_000));
    await pieces().updateOne(
      { day: TUESDAY, 'posts.channel': 'facebook' },
      { $set: { 'posts.$.verification.state': 'verified' } },
    );
    postState.mockRejectedValue(new Error('HTTP 503'));
    await svc.verifyPiece(String(p._id));
    postState.mockRejectedValue(new AuthError('token vencido'));
    await svc.verifyPiece(String(p._id));
    postState.mockResolvedValue({ state: 'processing', detail: 'HTTP 503' });
    await svc.verifyPiece(String(p._id));
    expect(postState).toHaveBeenCalledTimes(3);
    expect((await post()).verification?.state).toBe('verified');
    expect(mail.sendHtml).not.toHaveBeenCalled();
  });

  it('«falta un paso» se vuelve a consultar durante el primer día', async () => {
    await seed(new Date());
    postState.mockResolvedValueOnce({ state: 'limited', detail: 'bandeja' });
    await svc.verifyDue();
    expect((await post()).verification?.state).toBe('limited');
    await svc.verifyDue();
    expect((await post()).verification?.state).toBe('verified');
  });

  it('dos comprobaciones a la vez avisan una sola vez del rechazo', async () => {
    const p = await seed(new Date());
    // Nadie responde hasta que las dos han leído la publicación.
    let open!: () => void;
    const both = new Promise<void>((resolve) => (open = resolve));
    let calls = 0;
    postState.mockImplementation(async () => {
      if (++calls === 2) open();
      await both;
      return { state: 'rejected', detail: 'duración' };
    });
    await Promise.all([
      svc.verifyPiece(String(p._id)),
      svc.verifyPiece(String(p._id)),
    ]);
    expect(postState).toHaveBeenCalledTimes(2);
    expect(mail.sendHtml).toHaveBeenCalledTimes(1);
  });

  it('publicar a mano una pieza no lanza otras que estén en hora', async () => {
    const p = await seed(new Date());
    await pieces().create({
      day: SATURDAY,
      status: 'approved',
      title: 'otra',
      derivatives: good(),
      posts: [
        {
          channel: 'facebook',
          status: 'pending',
          attempts: 0,
          scheduledFor: new Date(0),
        },
      ],
    });
    await pieces().updateOne(
      { day: TUESDAY, 'posts.channel': 'facebook' },
      { $set: { 'posts.$.status': 'failed' } },
    );
    await svc.publishNow(String(p._id), 'facebook');
    expect(fb).toHaveBeenCalledTimes(1);
    const other = (await pieces().findOne({ day: SATURDAY }).lean())!;
    expect(other.posts[0].status).toBe('pending');
  });

  it('el proceso confirma aunque el piloto esté apagado, sin publicar', async () => {
    await seed(new Date());
    jest.spyOn(svc, 'cronEnabled').mockReturnValue(true);
    const publish = jest.spyOn(svc, 'publishDue');
    await svc.tickCron();
    expect(publish).not.toHaveBeenCalled();
    expect((await post()).verification?.state).toBe('verified');
  });
});

describe('métricas y ranking', () => {
  it('cuenta registros por red con la campaña de la pieza y arma el ranking por pilar', async () => {
    const tenants = conn.collection('tenants');
    await tenants.insertMany([
      {
        name: 'a',
        acquisition: {
          utmCampaign: `maya-auto-${TUESDAY}`,
          utmSource: 'facebook',
        },
      },
      {
        name: 'b',
        acquisition: {
          utmCampaign: `maya-auto-${TUESDAY}`,
          utmSource: 'facebook',
        },
      },
      {
        name: 'c',
        acquisition: { utmCampaign: 'otra', utmSource: 'facebook' },
      },
    ]);
    expect(await svc.signupsBySource(`maya-auto-${TUESDAY}`)).toEqual({
      facebook: 2,
    });
    const today = addDays(new Date().toISOString().slice(0, 10), -1);
    await pieces().create({
      day: today,
      status: 'done',
      pillar: 'industria',
      title: 't',
      posts: [
        {
          channel: 'facebook',
          status: 'published',
          attempts: 0,
          scheduledFor: new Date(),
          metrics: { likes: 10, signups: 1 },
        },
      ],
    });
    const r = await svc.ranking();
    expect(r[0]).toMatchObject({
      pillar: 'industria',
      pieces: 1,
      score: 60,
      signups: 1,
    });
  });
});
