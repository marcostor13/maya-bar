import {
  geocode,
  overpassQuery,
  areaBox,
  overpassSearch,
  parseOsmElements,
  validOsmTags,
} from './prospecting-osm';

const area = { lat: -12.12, lng: -77.03, radiusKm: 3 };

describe('OpenStreetMap (HU106)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('solo acepta etiquetas clave=valor con formato seguro', () => {
    expect(
      validOsmTags([
        'amenity=dentist',
        ' Shop=Clothes ',
        'amenity=dentist',
        'name="x"];node(1);out;//',
        'office',
        42,
      ]),
    ).toEqual(['amenity=dentist', 'shop=clothes']);
  });

  it('arma la consulta con la caja de la zona y solo las etiquetas válidas', () => {
    const q = overpassQuery(['amenity=dentist', 'x"];out;=1'], area, 60);
    const [s, w, n, e] = areaBox(area);
    expect(q).toContain(`[bbox:${s},${w},${n},${e}]`);
    expect(q).toContain('(nw["amenity"="dentist"];)');
    // El círculo y el filtro de nombre saturan los servidores públicos.
    expect(q).not.toContain('around');
    expect(q).not.toContain('out;=1');
    expect(q).toContain('out center tags 60;');
  });

  it('la caja rodea el círculo y el radio nunca pasa de 50 km', () => {
    const [s, w, n, e] = areaBox(area);
    expect(n - s).toBeCloseTo((2 * 3) / 111.32, 3);
    expect(s).toBeLessThan(area.lat);
    expect(w).toBeLessThan(area.lng);
    expect(e).toBeGreaterThan(area.lng);
    const big = areaBox({ ...area, radiusKm: 900 });
    expect(big[2] - big[0]).toBeCloseTo((2 * 50) / 111.32, 3);
  });

  it('descarta lo que cae fuera del círculo, prioriza con contacto y cercanía y respeta el límite', async () => {
    const el = (id: number, lat: number, name?: string) => ({
      type: 'node',
      id,
      lat,
      lon: area.lng,
      tags: name ? { name } : {},
    });
    jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          elements: [
            el(1, area.lat + 0.02, 'Lejos pero dentro'),
            el(2, area.lat + 0.2, 'Fuera del círculo'),
            el(3, area.lat + 0.001, 'Al lado'),
            el(4, area.lat + 0.002),
            el(5, area.lat + 0.01, 'Medio'),
            {
              ...el(6, area.lat + 0.015, 'Con teléfono'),
              tags: { name: 'Con teléfono', phone: '+51 987 654 321' },
            },
          ],
        }),
      ),
    );
    const out = await overpassSearch(['shop=bakery'], area, 2);
    // Primero quien trae datos de contacto; después, por cercanía.
    expect(out.map((c) => c.name)).toEqual(['Con teléfono', 'Al lado']);
  });

  it('un 200 con aviso de tiempo agotado y sin datos pasa al siguiente servidor', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            elements: [],
            remark: 'runtime error: Query timed out',
          }),
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            elements: [{ type: 'node', id: 9, tags: { name: 'Horno' } }],
          }),
        ),
      );
    const out = await overpassSearch(['shop=bakery'], area);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(out[0].name).toBe('Horno');
  });

  it('convierte los elementos en candidatos con sus datos de contacto', () => {
    const [c, ...rest] = parseOsmElements([
      {
        type: 'node',
        id: 7,
        tags: {
          name: 'Clínica Sonríe',
          amenity: 'dentist',
          'contact:email': 'Hola@Sonrie.pe',
          'contact:instagram': '@sonrie.pe',
          'contact:whatsapp': '+51 987 654 321',
          phone: '+51 1 4445566;+51 1 4445567',
          website: 'https://sonrie.pe',
          'addr:street': 'Av. Larco',
          'addr:housenumber': '123',
          'addr:city': 'Lima',
        },
      },
      { type: 'node', id: 8, tags: { amenity: 'dentist' } },
    ]);
    expect(rest).toHaveLength(0);
    expect(c).toMatchObject({
      placeId: 'osm:node/7',
      name: 'Clínica Sonríe',
      email: 'hola@sonrie.pe',
      instagram: 'https://www.instagram.com/sonrie.pe',
      whatsapp: '+51987654321',
      phone: '+51 1 4445566',
      website: 'https://sonrie.pe',
      address: 'Av. Larco 123, Lima',
      category: 'dentist',
      mapsUrl: 'https://www.openstreetmap.org/node/7',
      source: 'osm',
    });
  });

  it('prueba el siguiente servidor de Overpass si uno falla', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(new Response('<html>busy</html>', { status: 504 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            elements: [{ type: 'way', id: 1, tags: { name: 'Panadería' } }],
          }),
        ),
      );
    const out = await overpassSearch(['shop=bakery'], area);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(out[0].name).toBe('Panadería');
  });

  it('falla con mensaje claro si ningún servidor responde', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(new Response('error', { status: 502 }));
    await expect(overpassSearch(['shop=bakery'], area)).rejects.toThrow(
      /OpenStreetMap no respondió/,
    );
  });

  it('sin etiquetas válidas no consulta', async () => {
    const fetchMock = jest.spyOn(global, 'fetch');
    await expect(overpassSearch(['malo'], area)).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('geocodifica con Nominatim y calcula el radio del lugar', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            display_name: 'Miraflores, Lima, Perú',
            lat: '-12.12',
            lon: '-77.03',
            boundingbox: ['-12.14', '-12.10', '-77.06', '-77.00'],
          },
          { display_name: 'sin coordenadas' },
        ]),
      ),
    );
    const out = await geocode('Miraflores');
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      label: 'Miraflores, Lima, Perú',
      lat: -12.12,
      lng: -77.03,
    });
    expect(out[0].radiusKm).toBeGreaterThan(2);
    expect(out[0].radiusKm).toBeLessThan(4);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('nominatim.openstreetmap.org/search');
    expect((init.headers as Record<string, string>)['User-Agent']).toContain(
      'MayaCRM',
    );
  });
});
