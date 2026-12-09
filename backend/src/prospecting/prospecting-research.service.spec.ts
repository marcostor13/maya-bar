import { Types } from 'mongoose';
import {
  ProspectingResearchService,
  fallbackQueries,
  keepContactLinks,
} from './prospecting-research.service';
import * as sources from './prospecting-sources';
import type { Prospect } from './prospect.schema';
import type { ProspectSearch } from './prospect-search.schema';
import * as osm from './prospecting-osm';

jest.mock('./prospecting-osm', () => {
  const actual = jest.requireActual<typeof osm>('./prospecting-osm');
  return { ...actual, geocode: jest.fn(), overpassSearch: jest.fn() };
});
const osmSrc = osm as jest.Mocked<typeof osm>;

jest.mock('./prospecting-sources', () => {
  const actual = jest.requireActual<typeof sources>('./prospecting-sources');
  return {
    ...actual,
    placesTextSearch: jest.fn(),
    serperPlaces: jest.fn(),
    serperSearch: jest.fn(),
    placeDetails: jest.fn(),
    scrapeWebsite: jest.fn(),
    runPageSpeed: jest.fn(),
    hunterDomainSearch: jest.fn(),
  };
});
const src = sources as jest.Mocked<typeof sources>;

const exec = <T>(value: T) => ({ exec: () => Promise.resolve(value) });

function setup(opts: {
  keys?: Record<string, string>;
  ai?: ((prompt: string) => unknown)[];
  known?: { placeId?: string; domain?: string; name: string }[];
  count?: number;
  previous?: { queries: string[] }[];
}) {
  const aiReplies = [...(opts.ai ?? [])];
  const searchUpdates: Record<string, unknown>[] = [];
  const prospectUpdates: Record<string, unknown>[] = [];
  const inserted: Record<string, unknown>[] = [];
  const prospectIncs: Record<string, number>[] = [];
  const schedules = {
    addCost: jest.fn(() => Promise.resolve()),
    recordSuccess: jest.fn(() => Promise.resolve()),
  };

  const searchModel = {
    updateOne: jest.fn((_f: unknown, u: Record<string, unknown>) => {
      searchUpdates.push(u);
      return exec({});
    }),
    findById: jest.fn(() => ({
      lean: () => exec({ services: 'Webs y agentes de IA' }),
    })),
    find: jest.fn(() => ({
      sort: () => ({
        limit: () => ({ lean: () => exec(opts.previous ?? []) }),
      }),
    })),
  };
  const prospectModel = {
    find: jest.fn(() => ({ lean: () => exec(opts.known ?? []) })),
    insertMany: jest.fn((docs: Record<string, unknown>[]) => {
      inserted.push(...docs);
      return Promise.resolve(docs);
    }),
    countDocuments: jest.fn(() => exec(opts.count ?? inserted.length)),
    updateOne: jest.fn(
      (
        _f: unknown,
        u: { $set?: Record<string, unknown>; $inc?: Record<string, number> },
      ) => {
        if (u.$set) prospectUpdates.push(u.$set);
        if (u.$inc) prospectIncs.push(u.$inc);
        return exec({});
      },
    ),
  };
  const ai = {
    chatMessages: jest.fn(
      (
        messages: { content: string }[],
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        _options?: { onUsage?: (u: Record<string, unknown>) => void },
      ) => {
        const next = aiReplies.shift();
        if (!next) return Promise.reject(new Error('sin respuesta'));
        return Promise.resolve(JSON.stringify(next(messages[1].content)));
      },
    ),
    parseJson: (text: string) => JSON.parse(text) as unknown,
    hasAnyKey: jest.fn(() => true),
  };
  const settings = {
    get: jest.fn(() => Promise.resolve({ deepseekApiKey: 'ds', ...opts.keys })),
  };
  const service = new ProspectingResearchService(
    searchModel as never,
    prospectModel as never,
    ai as never,
    settings as never,
    schedules as never,
  );
  return {
    service,
    searchUpdates,
    prospectUpdates,
    prospectIncs,
    inserted,
    ai,
    schedules,
  };
}

function search(extra: Partial<ProspectSearch> = {}): ProspectSearch {
  return {
    _id: new Types.ObjectId(),
    tenantId: new Types.ObjectId(),
    createdBy: new Types.ObjectId(),
    services: 'Webs y agentes de IA',
    idealCustomer: '',
    location: 'Lima',
    industries: ['clínicas dentales'],
    maxResults: 2,
    ...extra,
  } as unknown as ProspectSearch;
}

beforeEach(() => {
  jest.clearAllMocks();
  // Por defecto el mapa no encuentra la zona.
  osmSrc.geocode.mockResolvedValue([]);
});

describe('fallbackQueries', () => {
  it('usa los sectores o el cliente ideal con la zona', () => {
    expect(
      fallbackQueries({
        industries: ['gimnasios', 'spas'],
        idealCustomer: '',
        location: 'Lima',
      }),
    ).toEqual(['gimnasios en Lima', 'spas en Lima']);
    expect(
      fallbackQueries({
        industries: [],
        idealCustomer: 'Hoteles boutique, con web vieja',
        location: '',
      }),
    ).toEqual(['Hoteles boutique']);
  });
});

describe('keepContactLinks', () => {
  it('conserva el contacto de las personas ya convertidas', () => {
    const res = keepContactLinks(
      [{ name: 'Ana Ruiz', role: 'CEO' }, { name: 'Luis' }],
      [
        { name: 'ana ruiz', customerId: 'c1' },
        { name: 'Eva', customerId: 'c2' },
        { name: 'Sin contacto' },
      ],
    );
    expect(res).toEqual([
      { name: 'Ana Ruiz', role: 'CEO', customerId: 'c1' },
      { name: 'Luis' },
      { name: 'Eva', customerId: 'c2' },
    ]);
  });
});

describe('ProspectingResearchService.runSearch', () => {
  it('busca en Places, descarta las ya conocidas, puntúa y guarda las mejores', async () => {
    src.placesTextSearch.mockResolvedValue([
      {
        placeId: 'a',
        name: 'Alfa',
        website: 'https://alfa.pe',
        source: 'google_places',
      },
      { placeId: 'b', name: 'Beta', source: 'google_places' },
      { placeId: 'c', name: 'Gamma', source: 'google_places' },
      { placeId: 'old', name: 'Vieja', source: 'google_places' },
    ]);
    const { service, inserted, searchUpdates } = setup({
      keys: { googlePlacesApiKey: 'gp' },
      known: [{ placeId: 'old', name: 'Vieja' }],
      ai: [
        () => ({ idealProfile: 'Clínicas', queries: ['dentistas en Lima'] }),
        () => ({
          scores: [
            { i: 0, score: 40 },
            { i: 1, score: 90, reason: 'sin web' },
            { i: 2, score: 70 },
          ],
        }),
      ],
    });

    await service.runSearch(search());

    expect(src.placesTextSearch).toHaveBeenCalledWith(
      'dentistas en Lima',
      'gp',
      undefined,
    );
    expect(inserted.map((p) => [p.name, p.fitScore])).toEqual([
      ['Beta', 90],
      ['Gamma', 70],
    ]);
    expect(inserted[0].fitReason).toBe('sin web');
    const final = searchUpdates.filter((u) => u.$set).at(-1)?.$set as Record<
      string,
      unknown
    >;
    expect(final).toMatchObject({
      status: 'done',
      found: 2,
      sources: ['google_places'],
    });
  });

  it('arma búsquedas propias si la IA no propone ninguna', async () => {
    src.placesTextSearch.mockResolvedValue([
      { placeId: 'a', name: 'Alfa', source: 'google_places' },
    ]);
    const { service } = setup({
      keys: { googlePlacesApiKey: 'gp' },
      ai: [() => ({ queries: [] }), () => ({ scores: [{ i: 0, score: 80 }] })],
    });
    await service.runSearch(search());
    expect(src.placesTextSearch).toHaveBeenCalledWith(
      'clínicas dentales en Lima',
      'gp',
      undefined,
    );
  });

  it('falla con un mensaje claro si todas las fuentes fallan', async () => {
    src.placesTextSearch.mockRejectedValue(
      new Error('Google Places 403: key inválida'),
    );
    const { service } = setup({
      keys: { googlePlacesApiKey: 'gp' },
      ai: [() => ({ queries: ['a', 'b'] })],
    });
    await expect(service.runSearch(search())).rejects.toThrow(
      'Las fuentes de búsqueda fallaron: Google Places 403',
    );
  });

  it('sin fuentes pide empresas a la IA y deja nota neutra si la puntuación falla', async () => {
    const { service, inserted } = setup({
      ai: [
        () => ({ queries: ['x'] }),
        () => ({ companies: [{ name: 'Delta', website: 'delta.pe' }] }),
        // la puntuación no responde: se usa 50
      ],
    });
    await service.runSearch(search());
    expect(src.placesTextSearch).not.toHaveBeenCalled();
    expect(inserted).toEqual([
      expect.objectContaining({
        name: 'Delta',
        website: 'https://delta.pe/',
        domain: 'delta.pe',
        source: 'ai',
        fitScore: 50,
      }),
    ]);
  });
});

describe('ProspectingResearchService.runResearch', () => {
  function prospect(extra: Partial<Prospect> = {}): Prospect {
    return {
      _id: new Types.ObjectId(),
      tenantId: new Types.ObjectId(),
      searchId: new Types.ObjectId(),
      name: 'Alfa',
      research: {
        state: 'running',
        people: [{ name: 'Ana Ruiz', customerId: 'c1' }],
      },
      material: { state: 'idle' },
      ...extra,
    } as unknown as Prospect;
  }

  it('omite las fuentes sin key, investiga la web y combina personas', async () => {
    src.scrapeWebsite.mockResolvedValue({
      reachable: true,
      finalUrl: 'https://alfa.pe/',
      pagesVisited: ['https://alfa.pe/'],
      technologies: ['WordPress'],
      emails: ['hola@alfa.pe'],
      phones: ['+51999'],
      social: [{ network: 'instagram', url: 'https://instagram.com/alfa' }],
      excerpt: 'texto',
    } as unknown as sources.WebsiteReport);
    src.runPageSpeed.mockResolvedValue({
      strategy: 'mobile',
      performance: 40,
      metrics: {},
      opportunities: [],
    });
    const { service, prospectUpdates } = setup({
      ai: [
        () => ({
          summary: 'Clínica',
          fitScore: 81.6,
          industry: 'Salud',
          people: [
            { name: 'ana ruiz', role: 'CEO' },
            { name: 'Luis Paz', role: 'Gerente' },
          ],
        }),
      ],
    });

    await service.runResearch(prospect({ website: 'https://alfa.pe' }));

    const final = prospectUpdates.at(-1) as Record<string, unknown>;
    const steps = final['research.steps'] as { key: string; status: string }[];
    expect(Object.fromEntries(steps.map((s) => [s.key, s.status]))).toEqual({
      place: 'skipped',
      search: 'skipped',
      people_search: 'skipped',
      website: 'ok',
      pagespeed: 'ok',
      hunter: 'skipped',
      ai: 'ok',
    });
    expect(final['research.state']).toBe('done');
    expect(final['research.people']).toEqual([
      {
        name: 'ana ruiz',
        role: 'CEO',
        linkedin: undefined,
        email: undefined,
        source: 'ia',
        notes: undefined,
        customerId: 'c1',
      },
      {
        name: 'Luis Paz',
        role: 'Gerente',
        linkedin: undefined,
        email: undefined,
        source: 'ia',
        notes: undefined,
      },
    ]);
    expect(final).toMatchObject({
      email: 'hola@alfa.pe',
      phone: '+51999',
      industry: 'Salud',
      fitScore: 82,
    });
    expect(
      (final['research.ai'] as Record<string, unknown>).people,
    ).toBeUndefined();
  });

  it('C5 (HU107): guarda el costo de la investigación y los canales hallados', async () => {
    src.scrapeWebsite.mockResolvedValue({
      reachable: true,
      pagesVisited: ['https://alfa.pe/', 'https://alfa.pe/contacto'],
      technologies: [],
      emails: ['hola@alfa.pe'],
      phones: ['+51987654321'],
      social: [{ network: 'instagram', url: 'https://instagram.com/alfa' }],
      excerpt: 'texto',
    } as unknown as sources.WebsiteReport);
    src.serperSearch.mockResolvedValue([]);
    const { service, prospectUpdates, prospectIncs } = setup({
      keys: { serperApiKey: 'sp' },
      ai: [() => ({ summary: 'ok' })],
    });
    await service.runResearch(prospect({ website: 'https://alfa.pe' }));
    const done = prospectUpdates.find((u) => u['research.state'] === 'done');
    // Se acumula con $inc: reinvestigar suma, no pisa.
    const cost = prospectIncs.at(-1) as Record<string, number>;
    expect(cost['research.cost.webPages']).toBe(2);
    expect(cost['research.cost.serperCalls']).toBe(
      src.serperSearch.mock.calls.length,
    );
    expect(cost['research.cost.serperCalls']).toBeGreaterThan(0);
    expect(done).toMatchObject({
      whatsapp: '+51987654321',
      instagram: 'https://www.instagram.com/alfa',
      channels: ['email', 'whatsapp', 'instagram', 'phone'],
    });
  });

  it('trata una página de Facebook como red y no como web propia', async () => {
    const { service, prospectUpdates } = setup({
      ai: [() => ({ summary: 'x' })],
    });
    await service.runResearch(
      prospect({ website: 'https://facebook.com/alfa' }),
    );
    expect(src.scrapeWebsite).not.toHaveBeenCalled();
    const final = prospectUpdates.at(-1) as Record<string, unknown>;
    expect(final['research.social']).toEqual([
      { network: 'facebook', url: 'https://facebook.com/alfa' },
    ]);
  });

  it('falla si la IA no devuelve la síntesis, para que el worker reintente', async () => {
    const { service } = setup({ ai: [] });
    await expect(service.runResearch(prospect())).rejects.toThrow(
      'sin respuesta',
    );
  });
});

describe('ProspectingResearchService.runMaterial', () => {
  const prospect = () =>
    ({
      _id: new Types.ObjectId(),
      tenantId: new Types.ObjectId(),
      searchId: new Types.ObjectId(),
      name: 'Alfa',
      research: { state: 'done', ai: { summary: 'Clínica' } },
      material: { state: 'running', instructions: 'Tono cercano' },
    }) as unknown as Prospect;

  it('pide diagnóstico, plan y mensajes por separado y guarda los tres', async () => {
    const prompts: string[] = [];
    const reply = (value: unknown) => (prompt: string) => {
      prompts.push(prompt);
      return value;
    };
    const { service, prospectUpdates, ai } = setup({
      ai: [
        reply({ diagnosis: { score: 40, headline: 'Web lenta' } }),
        reply({ plan: { vision: 'Más reservas' } }),
        reply({ outreach: { emailSubject: 'Su web' } }),
      ],
    });

    await service.runMaterial(prospect());

    expect(ai.chatMessages).toHaveBeenCalledTimes(3);
    expect(prompts[0]).toContain('"diagnosis"');
    expect(prompts[0]).not.toContain('"outreach"');
    expect(prompts[0]).toContain('INDICACIONES DEL VENDEDOR: Tono cercano');
    // el plan y los mensajes parten del diagnóstico ya hecho
    expect(prompts[1]).toContain('Web lenta');
    expect(prompts[2]).toContain('Web lenta');
    expect(prospectUpdates.at(-1)).toMatchObject({
      'material.state': 'done',
      'material.diagnosis': { score: 40, headline: 'Web lenta' },
      'material.plan': { vision: 'Más reservas' },
      'material.outreach': { emailSubject: 'Su web' },
    });
  });

  it('si una parte falla no guarda nada, para que el worker reintente', async () => {
    const { service, prospectUpdates, prospectIncs } = setup({
      ai: [() => ({ diagnosis: { score: 40 } }), () => ({ plan: {} })],
    });
    await expect(service.runMaterial(prospect())).rejects.toThrow(
      'sin respuesta',
    );
    expect(prospectUpdates).toHaveLength(0);
    // Lo gastado en el intento fallido sí queda anotado (HU107).
    expect(prospectIncs).toHaveLength(1);
    expect(prospectIncs[0]).toHaveProperty(['material.cost.totalUsd']);
  });
});

describe('ProspectingResearchService.runSearch — canales, OpenStreetMap y costo (HU106, HU107)', () => {
  const site = (extra: Partial<sources.WebsiteReport>) =>
    ({
      pagesVisited: ['https://x.pe/', 'https://x.pe/contacto'],
      emails: [],
      phones: [],
      social: [],
      ...extra,
    }) as unknown as sources.WebsiteReport;

  it('C4: con canal "email" solo guarda empresas con correo', async () => {
    src.placesTextSearch.mockResolvedValue([
      {
        placeId: 'a',
        name: 'Alfa',
        website: 'https://alfa.pe',
        source: 'google_places',
      },
      {
        placeId: 'b',
        name: 'Beta',
        phone: '+51 987 654 321',
        source: 'google_places',
      },
      {
        placeId: 'c',
        name: 'Gamma',
        website: 'https://gamma.pe',
        source: 'google_places',
      },
    ]);
    src.scrapeWebsite.mockImplementation((url: string) =>
      Promise.resolve(
        url.includes('alfa')
          ? site({
              emails: ['ventas@alfa.pe'],
              social: [
                { network: 'instagram', url: 'https://instagram.com/alfa.pe' },
                { network: 'whatsapp', url: 'https://wa.me/51911222333' },
              ],
            })
          : site({}),
      ),
    );
    const { service, inserted, searchUpdates } = setup({
      keys: { googlePlacesApiKey: 'gp' },
      ai: [
        () => ({ queries: ['dentistas en Lima'] }),
        () => ({
          scores: [
            { i: 0, score: 60 },
            { i: 1, score: 90 },
            { i: 2, score: 80 },
          ],
        }),
      ],
    });

    await service.runSearch(search({ channels: ['email'], maxResults: 5 }));

    expect(inserted.map((p) => p.name)).toEqual(['Alfa']);
    expect(inserted[0]).toMatchObject({
      email: 'ventas@alfa.pe',
      whatsapp: '+51911222333',
      instagram: 'https://www.instagram.com/alfa.pe',
      channels: ['email', 'whatsapp', 'instagram'],
    });
    expect(searchUpdates.filter((u) => u.$set).at(-1)?.$set).toMatchObject({
      status: 'done',
    });
  });

  it('sin canales pedidos guarda todas con lo que encuentre', async () => {
    src.placesTextSearch.mockResolvedValue([
      {
        placeId: 'b',
        name: 'Beta',
        phone: '+51 987 654 321',
        source: 'google_places',
      },
      { placeId: 'c', name: 'Gamma', source: 'google_places' },
    ]);
    const { service, inserted } = setup({
      keys: { googlePlacesApiKey: 'gp' },
      ai: [() => ({ queries: ['x en Lima'] }), () => ({ scores: [] })],
    });
    await service.runSearch(search({ channels: [], maxResults: 5 }));
    expect(inserted.map((p) => [p.name, p.channels])).toEqual([
      ['Beta', ['whatsapp', 'phone']],
      ['Gamma', []],
    ]);
  });

  it('C5: sin keys de Places ni Serper busca en OpenStreetMap dentro de la zona', async () => {
    osmSrc.overpassSearch.mockResolvedValue([
      {
        placeId: 'osm:node/1',
        name: 'Dental Sur',
        email: 'hola@dentalsur.pe',
        source: 'osm',
      },
    ]);
    const geo = { lat: -12.1, lng: -77.0, radiusKm: 4, label: 'Miraflores' };
    const { service, inserted, searchUpdates } = setup({
      ai: [
        () => ({
          queries: ['dentistas en Lima'],
          osmTags: ['amenity=dentist', 'malo;out', 'healthcare=clinic'],
        }),
        () => ({ scores: [{ i: 0, score: 75 }] }),
      ],
    });

    await service.runSearch(search({ geo, maxResults: 3 }));

    expect(osmSrc.overpassSearch).toHaveBeenCalledWith(
      ['amenity=dentist', 'healthcare=clinic'],
      geo,
      60,
    );
    expect(osmSrc.geocode).not.toHaveBeenCalled();
    expect(src.placesTextSearch).not.toHaveBeenCalled();
    expect(inserted[0]).toMatchObject({
      name: 'Dental Sur',
      source: 'osm',
      placeId: 'osm:node/1',
      channels: ['email'],
    });
    expect(searchUpdates.filter((u) => u.$set).at(-1)?.$set).toMatchObject({
      sources: ['osm'],
    });
  });

  it('con fuente OSM y sin zona en el mapa geocodifica el texto; si no existe falla claro', async () => {
    osmSrc.geocode.mockResolvedValueOnce([
      { label: 'Cusco, Perú', lat: -13.5, lng: -71.9, radiusKm: 6 },
    ]);
    osmSrc.overpassSearch.mockResolvedValue([]);
    const ok = setup({
      keys: { googlePlacesApiKey: 'gp' },
      ai: [() => ({ osmTags: ['shop=bakery'] }), () => ({ companies: [] })],
    });
    // Sin negocios en el mapa falla claro: no se inventan con la IA.
    await expect(
      ok.service.runSearch(
        search({ source: 'osm', location: 'Cusco' } as never),
      ),
    ).rejects.toThrow(/OpenStreetMap no tiene negocios/);
    expect(ok.ai.chatMessages).toHaveBeenCalledTimes(1);
    expect(osmSrc.geocode).toHaveBeenCalledWith('Cusco', 1);
    expect(osmSrc.overpassSearch).toHaveBeenCalledWith(
      ['shop=bakery'],
      { lat: -13.5, lng: -71.9, radiusKm: 6, label: 'Cusco, Perú' },
      60,
    );
    expect(src.placesTextSearch).not.toHaveBeenCalled();

    osmSrc.geocode.mockResolvedValueOnce([]);
    const bad = setup({ ai: [() => ({ osmTags: ['shop=bakery'] })] });
    await expect(
      bad.service.runSearch(
        search({ source: 'osm', location: 'Xyz' } as never),
      ),
    ).rejects.toThrow(/No se encontró la zona «Xyz»/);
  });

  it('con zona en el mapa sesga Google Places hacia el círculo', async () => {
    src.placesTextSearch.mockResolvedValue([]);
    const geo = { lat: -12.1, lng: -77.0, radiusKm: 4 };
    const { service } = setup({
      keys: { googlePlacesApiKey: 'gp' },
      ai: [() => ({ queries: ['x en Lima'] }), () => ({ companies: [] })],
    });
    await service.runSearch(search({ geo }));
    expect(src.placesTextSearch).toHaveBeenCalledWith('x en Lima', 'gp', geo);
  });

  it('C6: las indicaciones del usuario llegan a la IA al planear y al puntuar', async () => {
    src.placesTextSearch.mockResolvedValue([
      { placeId: 'a', name: 'Alfa', source: 'google_places' },
    ]);
    const prompts: string[] = [];
    const { service } = setup({
      keys: { googlePlacesApiKey: 'gp' },
      ai: [
        (p) => (prompts.push(p), { queries: ['x en Lima'] }),
        (p) => (prompts.push(p), { scores: [] }),
      ],
    });
    await service.runSearch(
      search({
        instructions: 'Solo negocios con más de 3 sedes',
        channels: ['instagram'],
      }),
    );
    expect(prompts[0]).toContain('Solo negocios con más de 3 sedes');
    expect(prompts[0]).toContain('Instagram');
    expect(prompts[1]).toContain('Solo negocios con más de 3 sedes');
  });

  it('C3 (HU107): al terminar acumula el costo de IA, Places y webs leídas', async () => {
    src.placesTextSearch.mockResolvedValue([
      {
        placeId: 'a',
        name: 'Alfa',
        website: 'https://alfa.pe',
        source: 'google_places',
      },
    ]);
    src.scrapeWebsite.mockResolvedValue(site({}));
    const { service, searchUpdates, ai } = setup({
      keys: { googlePlacesApiKey: 'gp' },
      ai: [
        () => ({ queries: ['q1 en Lima', 'q2 en Lima'] }),
        () => ({ scores: [] }),
      ],
    });
    // La IA avisa de sus tokens por onUsage, como hace AiService.
    ai.chatMessages.mockImplementation(
      (_m: unknown, o?: { onUsage?: (u: Record<string, unknown>) => void }) => {
        o?.onUsage?.({
          provider: 'deepseek',
          model: 'deepseek-chat',
          inputTokens: 1000,
          outputTokens: 500,
        });
        return Promise.resolve(
          JSON.stringify({ queries: ['q1 en Lima'], scores: [] }),
        );
      },
    );

    await service.runSearch(search());

    const inc = searchUpdates.at(-1)?.$inc as Record<string, number>;
    expect(inc['cost.aiCalls']).toBe(2);
    expect(inc['cost.aiInputTokens']).toBe(2000);
    expect(inc['cost.placesCalls']).toBe(1);
    expect(inc['cost.placesUsd']).toBeCloseTo(0.04, 6);
    expect(inc['cost.webPages']).toBe(2);
    expect(inc['cost.totalUsd']).toBeCloseTo(
      inc['cost.aiUsd'] + inc['cost.placesUsd'],
      6,
    );
    expect(inc['cost.aiUsd']).toBeGreaterThan(0);
  });

  it('C4 (HU107): si la búsqueda falla el costo igual se guarda, sin cobrar llamadas rechazadas', async () => {
    src.placesTextSearch.mockRejectedValue(new Error('cuota agotada'));
    const { service, searchUpdates } = setup({
      keys: { googlePlacesApiKey: 'gp' },
      ai: [() => ({ queries: ['q1 en Lima', 'q2 en Lima'] })],
    });
    await expect(service.runSearch(search())).rejects.toThrow(
      /fuentes de búsqueda fallaron/,
    );
    const inc = searchUpdates.at(-1)?.$inc as Record<string, number>;
    expect(inc).toHaveProperty(['cost.totalUsd']);
    expect(inc['cost.placesCalls']).toBe(0);
    expect(inc['cost.placesUsd']).toBe(0);
  });

  it('pedir Google Places sin su API key falla claro', async () => {
    const { service } = setup({ ai: [] });
    await expect(
      service.runSearch(search({ source: 'google_places' } as never)),
    ).rejects.toThrow(/Falta la API key de Google Places/);
    expect(src.placesTextSearch).not.toHaveBeenCalled();
  });

  it('una búsqueda programada evita las consultas anteriores y avisa a su programación', async () => {
    const scheduleId = new Types.ObjectId();
    src.placesTextSearch.mockResolvedValue([
      { placeId: 'a', name: 'Alfa', source: 'google_places' },
    ]);
    const prompts: string[] = [];
    const { service, schedules } = setup({
      keys: { googlePlacesApiKey: 'gp' },
      previous: [{ queries: ['clínicas dentales en Lima'] }],
      ai: [
        (p) => {
          prompts.push(p);
          return { queries: ['spas en Lima'] };
        },
        () => ({ scores: [{ i: 0, fit: 80, reason: 'encaja' }] }),
      ],
    });
    await service.runSearch(search({ scheduleId }));
    expect(prompts[0]).toContain('BÚSQUEDAS YA HECHAS');
    expect(prompts[0]).toContain('clínicas dentales en Lima');
    expect(schedules.recordSuccess).toHaveBeenCalledWith(scheduleId, 1);
    expect(schedules.addCost).toHaveBeenCalledWith(
      scheduleId,
      expect.any(Number),
    );
  });
});
