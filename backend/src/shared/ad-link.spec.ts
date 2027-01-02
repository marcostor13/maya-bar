import { activeAdId, adLinksInText, domainOf, withAdParams } from './ad-link';

const AD = '120210000000000001';
const o = { adId: AD, channel: 'whatsapp', hosts: ['mitienda.com'] };
const tail = `utm_campaign=anuncios-meta&utm_content=${AD}`;

describe('anuncio en los enlaces (HU154)', () => {
  it('completa el enlace del agente y conserva «:» y «,» de fc_pedido', () => {
    const url =
      'https://mitienda.com/?fc_pedido=12:1,13:2&utm_source=agente_ia&utm_medium=whatsapp';
    expect(withAdParams(url, o)).toBe(`${url}&${tail}`);
  });

  it('un enlace sin medición recibe los cuatro parámetros', () => {
    expect(withAdParams('https://www.mitienda.com/producto/x/', o)).toBe(
      `https://www.mitienda.com/producto/x/?utm_source=agente_ia&utm_medium=whatsapp&${tail}`,
    );
    expect(withAdParams('https://mitienda.com#pagar', o)).toBe(
      `https://mitienda.com/?utm_source=agente_ia&utm_medium=whatsapp&${tail}#pagar`,
    );
  });

  it('aplicarlo dos veces no repite parámetros y cambia el anuncio viejo', () => {
    const once = withAdParams('https://mitienda.com/a', { ...o, adId: '111' });
    const twice = withAdParams(once, o);
    expect(twice.match(/utm_content/g)).toHaveLength(1);
    expect(twice).toContain(`utm_content=${AD}`);
    // Ya sin anuncio vigente, el del enlace copiado del historial se quita.
    expect(withAdParams(once, { ...o, adId: undefined })).toBe(
      'https://mitienda.com/a?utm_source=agente_ia&utm_medium=whatsapp',
    );
  });

  it.each([
    'https://otra.com/x',
    'https://mitienda.com.evil.pe/x',
    'https://evil.pe/?r=https://mitienda.com/',
    'https://mitienda.com/?utm_source=newsletter&utm_campaign=navidad',
    'https://mitienda.com/?utm_source=agente_ia&utm_campaign=verano',
    'https://mitienda.com/foto.jpg',
  ])('no toca %s', (url) => expect(withAdParams(url, o)).toBe(url));

  it('sin anuncio todo queda idéntico', () => {
    const url = 'https://mitienda.com/?fc_pedido=1:1&utm_source=agente_ia';
    expect(withAdParams(url, { ...o, adId: undefined })).toBe(url);
  });

  it('en un texto respeta la puntuación y los nombres sueltos', () => {
    expect(
      adLinksInText(
        'Somos mitienda.com. Paga en https://mitienda.com/pagar. O escribe a hola@mitienda.com',
        o,
      ),
    ).toBe(
      `Somos mitienda.com. Paga en https://mitienda.com/pagar?utm_source=agente_ia&utm_medium=whatsapp&${tail}. O escribe a hola@mitienda.com`,
    );
  });

  it.each([
    ['«', '»'],
    ['“', '”'],
    ['"', '"'],
    ['`', '`'],
    ['*', '*'],
    ['_', '_'],
    ['~', '~'],
    ['(', ')'],
    ['', '—ya'],
    ['', '👈'],
    ['', '…'],
    ['_mira ', '._'],
  ])('el enlace entre %s y %s no se rompe', (a, b) => {
    const url = 'https://mitienda.com/categoría/pagar';
    expect(adLinksInText(`Entra a ${a}${url}${b} hoy`, o)).toBe(
      `Entra a ${a}${withAdParams(url, o)}${b} hoy`,
    );
  });

  it('en Markdown solo cambia la dirección', () => {
    expect(
      adLinksInText('[Paga en mitienda.com](https://mitienda.com/a)', o),
    ).toBe(
      `[Paga en mitienda.com](${withAdParams('https://mitienda.com/a', o)})`,
    );
  });

  it('dominios: limpia lo válido y rechaza el resto', () => {
    expect(domainOf('https://www.Reservas.com/x')).toBe('reservas.com');
    expect(domainOf('sub.mi-web.com.pe')).toBe('sub.mi-web.com.pe');
    for (const bad of ['', 'localhost', 'no es web', '127.0.0.1'])
      expect(domainOf(bad)).toBeUndefined();
  });
});

describe('anuncio vigente del chat (HU154)', () => {
  const now = new Date('2027-01-31T00:00:00Z');
  const ref = (adId: string, at: string, sourceType = 'ad') => ({
    adId,
    sourceType,
    at: new Date(at),
  });

  it('manda el último; un chat anterior usa el primero', () => {
    const first = ref('111', '2027-01-10');
    expect(
      activeAdId(
        { adReferral: first, lastAdReferral: ref('222', '2027-01-20') },
        now,
      ),
    ).toBe('222');
    expect(activeAdId({ adReferral: first }, now)).toBe('111');
  });

  it('vence a los 30 días y solo vale un anuncio', () => {
    const at = (d: string) => activeAdId({ lastAdReferral: ref('1', d) }, now);
    expect(at('2027-01-01T00:00:00Z')).toBe('1');
    expect(at('2026-12-31T23:59:59Z')).toBeUndefined();
    expect(
      activeAdId({ adReferral: ref('1', '2027-01-20', 'post') }, now),
    ).toBeUndefined();
    expect(activeAdId({}, now)).toBeUndefined();
  });
});
