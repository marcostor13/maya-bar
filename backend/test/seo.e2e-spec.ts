import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { generateKeyPairSync } from 'node:crypto';
import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { ADMIN, bearer, createApp, login, registerTenant } from './support/app';
import { MailService } from '../src/mail/mail.service';
import { GeoClient, type GeoProvider } from '../src/seo/geo.client';
import { SeoService, limaDay } from '../src/seo/seo.service';
import { SeoConfig, SeoRun, type SeoDraft } from '../src/seo/seo.schemas';
import { GuideWriter } from '../src/seo/guide-writer';
import { GEO_QUESTIONS } from '../src/seo/geo-questions';
import { SeoDraftsService } from '../src/seo/seo-drafts.service';

const SITE = 'https://site.test';
const ok = (body: string, type = 'text/html') =>
  new Response(body, { status: 200, headers: { 'content-type': type } });
const html = (url: string, extra = '') =>
  `<html><head><title>T</title><meta name="description" content="D"><link rel="canonical" href="${url}">${extra}<script type="application/ld+json">{}</script></head><body><h1>T</h1><p>${'palabra '.repeat(200)}</p></body></html>`;

/** HU103: monitoreo diario de SEO y GEO, con la red simulada. */
describe('Monitoreo SEO/GEO (HU103, e2e)', () => {
  let app: NestExpressApplication;
  let seo: SeoService;
  let runs: Model<SeoRun>;
  let configs: Model<SeoConfig>;
  let sendHtml: jest.SpyInstance;
  let fetchSpy: jest.SpyInstance;
  let admin: Awaited<ReturnType<typeof login>>;
  const realFetch = global.fetch;
  /** `lastmod` de la página B en el sitemap simulado. */
  let lastmodB = '2026-12-01';
  const indexnowCalls: string[][] = [];
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    process.env.SEO_SITE_URL = SITE;
    app = await createApp();
    seo = app.get(SeoService);
    runs = app.get(getModelToken(SeoRun.name));
    configs = app.get(getModelToken(SeoConfig.name));
    sendHtml = jest
      .spyOn(app.get(MailService), 'sendHtml')
      .mockResolvedValue('mock');
    const geo = app.get(GeoClient);
    jest.spyOn(geo, 'providers').mockReturnValue(['claude', 'openai']);
    // Claude menciona y cita a Maya; ChatGPT solo nombra competidores.
    jest.spyOn(geo, 'ask').mockImplementation((p: GeoProvider) =>
      Promise.resolve(
        p === 'claude'
          ? {
              model: 'claude-opus-5-5',
              text: 'Prueba Maya CRM o Kommo.',
              sources: [`https://mayacrm.site/crm-whatsapp`],
            }
          : {
              model: 'gpt-5-mini',
              text: 'Kommo, HubSpot y Wati.',
              sources: ['https://kommo.com'],
            },
      ),
    );
    fetchSpy = jest
      .spyOn(global, 'fetch')
      .mockImplementation(async (input, init) => {
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.href
              : input.url;
        if (!url.startsWith('https://')) return realFetch(input, init);
        if (url === `${SITE}/sitemap.xml`)
          return ok(
            `<urlset><url><loc>${SITE}/a</loc><lastmod>2026-11-01</lastmod></url><url><loc>${SITE}/b</loc><lastmod>${lastmodB}</lastmod></url><url><loc>${SITE}/c</loc></url></urlset>`,
            'application/xml',
          );
        if (url === `${SITE}/a`) return ok(html(url));
        if (url === `${SITE}/b`)
          return ok(html(url, '<meta name="robots" content="noindex">'));
        if (url === `${SITE}/c`) return new Response('', { status: 404 });
        if (url === `${SITE}/robots.txt`)
          return ok('User-agent: *\nAllow: /', 'text/plain');
        if (url === `${SITE}/llms.txt`) return ok('# Maya', 'text/plain');
        if (url === 'https://api.indexnow.org/indexnow') {
          indexnowCalls.push(
            (JSON.parse(init?.body as string) as { urlList: string[] }).urlList,
          );
          return new Response('', { status: 202 });
        }
        if (url === 'https://oauth2.googleapis.com/token')
          return ok(
            JSON.stringify({ access_token: 'tok' }),
            'application/json',
          );
        if (url.includes('/searchAnalytics/query')) {
          const body = JSON.parse(init?.body as string) as {
            dimensions: string[];
          };
          const rows = body.dimensions.length
            ? [
                {
                  keys: ['maya crm'],
                  clicks: 3,
                  impressions: 40,
                  ctr: 0.075,
                  position: 2.4,
                },
              ]
            : [{ clicks: 5, impressions: 120, ctr: 0.0417, position: 8.13 }];
          return ok(JSON.stringify({ rows }), 'application/json');
        }
        throw new Error(`fetch no simulado: ${url}`);
      });
    admin = await login(app, ADMIN.email, ADMIN.password);
  });
  afterAll(async () => {
    fetchSpy.mockRestore();
    delete process.env.SEO_SITE_URL;
    await app.close();
  });

  it('C7: solo el superadmin entra; la configuración no devuelve credenciales', async () => {
    const owner = await registerTenant(app, 'SEO Ajeno SAC');
    await http().get('/admin/seo/runs').set(bearer(owner)).expect(403);
    await http().post('/admin/seo/run').set(bearer(owner)).expect(403);
    const cfg = (
      await http().get('/admin/seo/config').set(bearer(admin)).expect(200)
    ).body as Record<string, unknown>;
    expect(cfg).toMatchObject({
      questionsPerDay: 6,
      gscConfigured: false,
      gscProperty: 'sc-domain:mayacrm.site',
    });
    expect(cfg).not.toHaveProperty('gscCredentials');
  });

  it('C1–C6: corrida diaria (técnico, IndexNow, GEO, sin Search Console) y una sola por día', async () => {
    await http()
      .put('/admin/seo/config')
      .set(bearer(admin))
      .send({ questionsPerDay: GEO_QUESTIONS.length })
      .expect(200);
    const run = await seo.run('cron');
    const again = await seo.run('cron');
    expect(String(again._id)).toBe(String(run._id));
    expect(await runs.countDocuments({ date: limaDay() })).toBe(1);

    expect(run.status).toBe('done');
    expect(run.technical!.checked).toBe(3);
    expect(run.technical!.issues.map((i) => `${i.url}|${i.code}`)).toEqual([
      `${SITE}/b|noindex`,
      `${SITE}/c|status`,
    ]);
    // Primera corrida: todas las URL a IndexNow.
    expect(run.indexnow!.sent).toEqual([`${SITE}/a`, `${SITE}/b`, `${SITE}/c`]);
    expect(run.geo).toHaveLength(GEO_QUESTIONS.length * 2);
    const claude = run.geo.find((g) => g.provider === 'claude')!;
    expect(claude).toMatchObject({
      mentioned: true,
      cited: true,
      competitors: ['Kommo'],
    });
    expect(run.geo.find((g) => g.provider === 'openai')).toMatchObject({
      mentioned: false,
      cited: false,
      competitors: ['Kommo', 'HubSpot', 'Wati'],
    });
    expect(run.gsc).toEqual({ configured: false });
    expect(sendHtml).toHaveBeenCalledTimes(1);
    const mail = (
      sendHtml.mock.calls as [{ to: string; html: string }][]
    )[0][0];
    expect(mail.to).toBe('admin@ignia.site');
    expect(mail.html).toContain(`Problema técnico nuevo en ${SITE}/b`);
    expect(mail.html).toContain('Claude empezó a mencionar a Maya CRM');

    // "Día siguiente": cambia el lastmod de B y nada más.
    await runs.updateOne({ date: limaDay() }, { $set: { date: '2026-01-01' } });
    lastmodB = '2026-12-04';
    indexnowCalls.length = 0;
    sendHtml.mockClear();
    const next = await seo.run('cron');
    expect(next.indexnow!.sent).toEqual([`${SITE}/b`]);
    expect(indexnowCalls).toEqual([[`${SITE}/b`]]);
    expect(next.alerts).toEqual([]);
    expect(sendHtml).not.toHaveBeenCalled();

    // Una corrida que quedó colgada en `running` (proceso caído) se retoma.
    await runs.collection.updateOne(
      { date: limaDay() },
      {
        $set: {
          status: 'running',
          updatedAt: new Date(Date.now() - 60 * 60_000),
        },
      },
    );
    const resumed = await seo.run('cron');
    expect(resumed.status).toBe('done');
    // Una que de verdad está corriendo no se toca.
    await runs.collection.updateOne(
      { date: limaDay() },
      { $set: { status: 'running', updatedAt: new Date() } },
    );
    expect((await seo.run('cron')).status).toBe('running');
    await runs.updateOne({ date: limaDay() }, { $set: { status: 'done' } });
  });

  it('C5: con cuenta de servicio trae Search Console; un JSON inválido da 400', async () => {
    await http()
      .put('/admin/seo/config')
      .set(bearer(admin))
      .send({ gscCredentials: '{"no": "sirve"}' })
      .expect(400);
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const sa = JSON.stringify({
      client_email: 'seo@proyecto.iam.gserviceaccount.com',
      private_key: privateKey
        .export({ type: 'pkcs8', format: 'pem' })
        .toString(),
    });
    const cfg = (
      await http()
        .put('/admin/seo/config')
        .set(bearer(admin))
        .send({ gscCredentials: sa })
        .expect(200)
    ).body as Record<string, unknown>;
    expect(cfg.gscConfigured).toBe(true);
    expect(JSON.stringify(cfg)).not.toContain('PRIVATE KEY');
    const stored = (await configs.findOne({ key: 'main' }).lean())!;
    expect(stored.gscCredentials).not.toContain('PRIVATE KEY');

    const res = (
      await http().post('/admin/seo/run').set(bearer(admin)).expect(201)
    ).body as SeoRun;
    expect(res.gsc).toMatchObject({
      clicks: 5,
      impressions: 120,
      queries: [{ key: 'maya crm', clicks: 3, impressions: 40 }],
      pages: [{ key: 'maya crm' }],
    });
    // Corrida manual: como máximo una cada 10 minutos.
    await http().post('/admin/seo/run').set(bearer(admin)).expect(429);
    const list = (
      await http().get('/admin/seo/runs').set(bearer(admin)).expect(200)
    ).body as SeoRun[];
    expect(list[0].date).toBe(limaDay());
    expect(list[0].technical).not.toHaveProperty('lastmods');
  });

  it('HU104: genera un borrador, no se publica con [VERIFICAR], se edita, se publica y sale en la API pública', async () => {
    const writer = app.get(GuideWriter);
    jest.spyOn(writer, 'configured').mockReturnValue(true);
    const write = jest.spyOn(writer, 'write').mockResolvedValue({
      slug: 'Cómo elegir un CRM con WhatsApp',
      keyword: 'crm con whatsapp',
      reason: 'Consulta con impresiones y sin página.',
      title: 'Cómo elegir un CRM con WhatsApp en 2026',
      description:
        'Qué revisar antes de contratar un CRM con WhatsApp: API oficial, agentes de IA, precios en soles y soporte en español para tu pyme.',
      h1: 'Cómo elegir un CRM con WhatsApp',
      answer:
        'Busca API oficial, varios usuarios en un número y precios claros.',
      sections: [
        { h2: '¿Qué es?', paragraphs: ['Texto.'], items: [], steps: [] },
        {
          h2: '¿Cuánto cuesta?',
          paragraphs: ['Meta cobra [VERIFICAR] por mensaje.'],
          items: [],
          steps: [],
        },
      ],
      faqs: [{ q: '¿Hay prueba gratis?', a: 'No, hay demo.' }],
      related: ['a', 'no-existe'],
      model: 'claude-opus-5-5',
    });
    const owner = await registerTenant(app, 'SEO Guias Ajeno SAC');
    await http().get('/admin/seo/drafts').set(bearer(owner)).expect(403);

    const draft = (
      await http().post('/admin/seo/drafts').set(bearer(admin)).expect(201)
    ).body as SeoDraft;
    const brief = write.mock.calls[0][0];
    expect(brief.facts).toContain('S/ 249 + IGV al mes');
    expect(brief.facts).toContain('Puesta en marcha');
    expect(brief.existing).toEqual(['/a', '/b', '/c']);
    expect(brief.queries[0]).toContain('maya crm');
    expect(draft).toMatchObject({
      slug: 'guias/como-elegir-un-crm-con-whatsapp',
      status: 'draft',
    });
    expect(draft.page.related).toEqual(['a']);
    await http().post('/admin/seo/drafts').set(bearer(admin)).expect(429);
    await http()
      .get('/public/seo/guides/como-elegir-un-crm-con-whatsapp')
      .expect(404);

    const blocked = await http()
      .post(`/admin/seo/drafts/${String(draft._id)}/publish`)
      .set(bearer(admin))
      .expect(400);
    expect((blocked.body as { message: string }).message).toContain(
      '[VERIFICAR]',
    );

    const sections = draft.page.sections.map((x) => ({
      ...x,
      paragraphs: x.paragraphs.map((t) => t.replace(' [VERIFICAR]', '')),
    }));
    await http()
      .patch(`/admin/seo/drafts/${String(draft._id)}`)
      .set(bearer(admin))
      .send({ slug: 'elegir-crm-whatsapp', page: { sections } })
      .expect(200);
    indexnowCalls.length = 0;
    const pub = (
      await http()
        .post(`/admin/seo/drafts/${String(draft._id)}/publish`)
        .set(bearer(admin))
        .expect(201)
    ).body as SeoDraft;
    expect(pub.status).toBe('published');
    expect(indexnowCalls).toEqual([[`${SITE}/guias/elegir-crm-whatsapp`]]);
    await http()
      .patch(`/admin/seo/drafts/${String(draft._id)}`)
      .set(bearer(admin))
      .send({ slug: 'otra' })
      .expect(400);

    const list = (await http().get('/public/seo/guides').expect(200)).body as {
      slug: string;
      kind: string;
    }[];
    expect(list.map((g) => g.slug)).toEqual(['guias/elegir-crm-whatsapp']);
    const one = (
      await http().get('/public/seo/guides/elegir-crm-whatsapp').expect(200)
    ).body as Record<string, unknown>;
    expect(one).toMatchObject({
      kind: 'guia',
      h1: 'Cómo elegir un CRM con WhatsApp',
      published: limaDay(),
    });

    await http()
      .post(`/admin/seo/drafts/${String(draft._id)}/reject`)
      .set(bearer(admin))
      .expect(201);
    await http().get('/public/seo/guides/elegir-crm-whatsapp').expect(404);
    // El cron semanal no repite si ya hubo un borrador en la semana.
    write.mockClear();
    const cron = jest.spyOn(seo, 'cronEnabled').mockReturnValue(true);
    await app.get(SeoDraftsService).weekly();
    cron.mockRestore();
    expect(write).not.toHaveBeenCalled();
  });
});
