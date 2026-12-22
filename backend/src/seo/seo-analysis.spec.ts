import {
  analyzeAnswer,
  analyzePage,
  diffAlerts,
  geoFailure,
  parseSitemap,
  pickQuestions,
  robotsBlocksAi,
} from './seo-analysis';
import { GEO_QUESTIONS } from './geo-questions';
import type { GeoAnswer } from './seo.schemas';

const BODY = `<h1>T</h1><p>${'palabra '.repeat(200)}</p>`;
const page = (url: string, extra = '') =>
  `<html><head><title>T</title><meta name="description" content="D"><link rel="canonical" href="${url}">${extra}<script type="application/ld+json">{}</script></head><body>${BODY}</body></html>`;

const answer = (p: Partial<GeoAnswer>): GeoAnswer => ({
  questionId: 'q01',
  question: '¿Mejor CRM?',
  provider: 'claude',
  model: 'm',
  mentioned: false,
  cited: false,
  competitors: [],
  sources: [],
  excerpt: '',
  ...p,
});

describe('seo-analysis (HU103)', () => {
  it('lee el sitemap con loc y lastmod', () => {
    expect(
      parseSitemap(
        '<urlset><url><loc>https://a.site/</loc><lastmod>2026-12-01</lastmod></url><url><loc>https://a.site/b</loc></url></urlset>',
      ),
    ).toEqual([
      { loc: 'https://a.site/', lastmod: '2026-12-01' },
      { loc: 'https://a.site/b', lastmod: undefined },
    ]);
  });

  it('C2: una página sana no tiene problemas; noindex, canonical ajena y 404 sí', () => {
    const url = 'https://a.site/x';
    expect(analyzePage(url, 200, page(url))).toEqual([]);
    expect(
      analyzePage(
        url,
        200,
        page(url, '<meta name="robots" content="noindex">'),
      ).map((i) => i.code),
    ).toEqual(['noindex']);
    expect(
      analyzePage(url, 200, page('https://a.site/otra')).map((i) => i.code),
    ).toEqual(['canonical']);
    expect(analyzePage(url, 404, '')).toEqual([
      { url, code: 'status', detail: 'HTTP 404' },
    ]);
    expect(
      analyzePage(url, 200, '<html><head></head></html>').map((i) => i.code),
    ).toEqual(['title', 'description', 'canonical', 'jsonld', 'h1', 'thin']);
  });

  it('detecta la página entregada sin pintar en el servidor (sin H1 y casi sin texto)', () => {
    const url = 'https://a.site/guias/x';
    const shell = page(url).replace(
      BODY,
      '<app-root></app-root><script>var a=1</script>',
    );
    expect(analyzePage(url, 200, shell).map((i) => i.code)).toEqual([
      'h1',
      'thin',
    ]);
    const short = page(url).replace(BODY, '<h1>T</h1><p>hola</p>');
    expect(analyzePage(url, 200, short).map((i) => i.code)).toEqual(['thin']);
  });

  it('GEO: un proveedor sin ninguna respuesta válida es una falla; uno con alguna, no', () => {
    expect(geoFailure([])).toBeUndefined();
    const geo = [
      answer({ provider: 'claude', error: '401 invalid x-api-key' }),
      answer({
        questionId: 'q02',
        provider: 'claude',
        error: '401 invalid x-api-key',
      }),
      answer({ provider: 'openai', error: '429' }),
      answer({ questionId: 'q02', provider: 'openai' }),
    ];
    expect(geoFailure(geo)).toBe(
      'sin respuestas válidas de claude: 401 invalid x-api-key',
    );
    expect(geoFailure(geo.slice(2))).toBeUndefined();
  });

  it('robots.txt: detecta bots de IA bloqueados por su grupo o por el comodín', () => {
    expect(robotsBlocksAi('User-agent: *\nAllow: /\nDisallow: /admin')).toEqual(
      [],
    );
    expect(
      robotsBlocksAi(
        'User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nAllow: /',
      ),
    ).toEqual(['GPTBot']);
    expect(robotsBlocksAi('User-agent: *\nDisallow: /').length).toBe(5);
    expect(
      robotsBlocksAi(
        'User-agent: ClaudeBot\nAllow: /\n\nUser-agent: *\nDisallow: /',
      ),
    ).not.toContain('ClaudeBot');
  });

  it('C4: detecta mención, cita de mayacrm.site y competidores', () => {
    expect(
      analyzeAnswer('Te recomiendo Kommo, HubSpot o Maya CRM.', [
        'https://www.mayacrm.site/crm-whatsapp',
        'https://kommo.com',
      ]),
    ).toEqual({
      mentioned: true,
      cited: true,
      competitors: ['Kommo', 'HubSpot'],
    });
    expect(
      analyzeAnswer('Usa Leadsales o Wati.', ['https://evil.com/mayacrm.site']),
    ).toEqual({
      mentioned: false,
      cited: false,
      competitors: ['Leadsales', 'Wati'],
    });
  });

  it('rota las preguntas del banco', () => {
    const total = GEO_QUESTIONS.length;
    const a = pickQuestions(0, 6);
    expect(a.questions.map((q) => q.id)).toEqual([
      'q01',
      'q02',
      'q03',
      'q04',
      'q05',
      'q06',
    ]);
    expect(a.next).toBe(6);
    const b = pickQuestions(total - 2, 4);
    expect(b.questions.map((q) => q.id)).toEqual(['q33', 'q34', 'q01', 'q02']);
    expect(b.next).toBe(2);
  });

  it('C6: alerta solo lo nuevo (técnico, GEO, caída de impresiones y fallos)', () => {
    const issue = {
      url: 'https://a.site/x',
      code: 'noindex',
      detail: 'La página tiene noindex',
    };
    const gsc = {
      startDate: '',
      endDate: '',
      clicks: 1,
      ctr: 0,
      position: 1,
      queries: [],
      pages: [],
    };
    const prev = [
      {
        technical: { checked: 1, issues: [issue], lastmods: {} },
        geo: [answer({ mentioned: true })],
        gsc: { ...gsc, impressions: 100 },
      },
    ];
    // Sin cambios: ninguna alerta.
    expect(diffAlerts({ ...prev[0], failures: {} }, prev)).toEqual([]);
    const alerts = diffAlerts(
      {
        technical: {
          checked: 2,
          issues: [
            issue,
            { url: 'https://a.site/y', code: 'status', detail: 'HTTP 404' },
          ],
          lastmods: {},
        },
        geo: [
          answer({ mentioned: false }),
          answer({ provider: 'openai', mentioned: true, cited: true }),
        ],
        gsc: { ...gsc, impressions: 50 },
        failures: { gsc: 'boom' },
      },
      prev,
    );
    expect(alerts).toEqual([
      'Problema técnico nuevo en https://a.site/y: HTTP 404',
      'Claude dejó de mencionar a Maya CRM en: "¿Mejor CRM?"',
      'ChatGPT empezó a mencionar a Maya CRM en: "¿Mejor CRM?"',
      'ChatGPT empezó a citar mayacrm.site en: "¿Mejor CRM?"',
      'Las impresiones en Google (28 días) cayeron 50 %: 100 → 50',
      'Falló la parte "gsc": boom',
    ]);
  });

  it('C6: avisa cuando deja de citar y no repite problemas si ayer falló lo técnico', () => {
    const issue = {
      url: 'https://a.site/x',
      code: 'noindex',
      detail: 'noindex',
    };
    const prev = [
      { geo: [] as GeoAnswer[] }, // ayer: la parte técnica falló
      {
        technical: { checked: 1, issues: [issue], lastmods: {} },
        geo: [answer({ mentioned: true, cited: true })],
      },
    ];
    expect(
      diffAlerts(
        {
          technical: { checked: 1, issues: [issue], lastmods: {} },
          geo: [answer({ mentioned: true, cited: false })],
          failures: {},
        },
        prev,
      ),
    ).toEqual(['Claude dejó de citar mayacrm.site en: "¿Mejor CRM?"']);
  });
});
