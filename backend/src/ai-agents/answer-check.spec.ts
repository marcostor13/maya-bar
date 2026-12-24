import { dropUnsupported, isClean, unsupported } from './answer-check';

const TOOL = JSON.stringify({
  productos: [
    {
      nombre: 'Losartan 50mg x100',
      precio: 'S/ 20.00',
      link: 'https://farma.pe/product/losartan-50/',
    },
    {
      nombre: 'Atorvastatina',
      precio: 'S/ 21.50',
      link: 'https://farma.pe/product/atorva/',
    },
    { nombre: 'Biológico', precio: 'S/ 8,999.90', link: 'https://farma.pe/b/' },
    { nombre: 'Oferta', precio: 'S/ 40.00', precio_regular: 'S/ 50.00' },
  ],
});
const PROMPT =
  'Envíos: www.farma.pe/envios. Citas en `https://x.pe/cita`. Reclamos “https://x.pe/libro”. ' +
  'WhatsApp 999 888 777. Busca en https://x.pe/?s={producto}. Clínica: clinica.pe. ' +
  'Envío gratis desde 99. Delivery S/ 5.00.';
const check = (
  reply: string,
  o: { facts?: string[]; customer?: string[]; prices?: boolean } = {},
) =>
  unsupported(
    reply,
    {
      business: PROMPT,
      facts: o.facts ?? [TOOL],
      customer: o.customer ?? [],
    },
    { prices: o.prices ?? true },
  );

describe('control de precios y enlaces (HU137)', () => {
  it.each([
    'Losartan: S/ 20.00\nhttps://farma.pe/product/losartan-50/',
    'Losartan: S/20',
    'Cuesta 20 soles.',
    'Ambos: S/ 20.00 y S/ 21.50. Total: S/ 41.50',
    'Son 3 cajas a S/ 20.00: S/ 60.00',
    '2 de S/ 20.00 y 1 de S/ 21.50: S/ 61.50',
    'Losartan x3: S/ 60.00\nAtorvastatina: S/ 21.50\nTotal: S/ 81.50',
    '10 de S/ 20.00 y 1 de S/ 21.50: S/ 221.50',
    'S/ 40.00 (antes S/ 50.00). Ahorra S/ 10.00',
    'Lleva S/ 40.00; le faltan S/ 59.00 para el envío gratis',
    'Sale a S/ 0.20 por tableta (caja S/ 20.00)',
    'Envío gratis desde S/ 99',
    'Le sale a S/ 0.20 la tableta',
    'Le sale a S/ 0.20 x cápsula',
    'Biológico: S/ 8999.90',
    'Mire https://www.farma.pe/product/losartan-50.',
    'https://www.farma.pe/envios',
    'https://x.pe/cita y https://x.pe/libro',
    'https://clinica.pe',
    'https://wa.me/51999888777',
    'https://x.pe/?s=losartan%2050',
    'El envío tarda 24 a 48 horas; escriba al 921 303 052',
  ])('acepta: %s', (reply) =>
    expect(check(reply)).toEqual({ prices: [], links: [] }),
  );

  it.each([
    ['Losartan: S/ 19.00', 'S/ 19.00'],
    ['S/ 20.00 más S/ 21.50. Total: S/ 47.30', 'S/ 47.30'],
    // Un múltiplo del delivery no es un precio de producto.
    ['Losartan: S/ 35.00', 'S/ 35.00'],
  ])('marca el importe de: %s', (reply, bad) =>
    expect(check(reply).prices).toEqual([bad]),
  );

  it('lo que diga el cliente no respalda un precio', () => {
    const customer = ['vi que cuesta S/ 12.00'];
    expect(check('Sí, cuesta S/ 12.00', { customer }).prices).toHaveLength(1);
  });

  it.each([
    'https://farma.pe/product/losartan-100/',
    'https://otra.com/x',
    'https://wa.me/51911111111',
  ])('marca un enlace inventado: %s', (l) =>
    expect(check(`Mire ${l}.`).links).toEqual([l]),
  );

  it('marca un enlace inventado aunque vaya sin https', () =>
    expect(check('Mire www.farma.pe/product/inventado').links).toHaveLength(1));

  it('un número de las instrucciones que no es dinero no respalda un precio', () => {
    const r = unsupported(
      'Cuesta S/ 48',
      { business: 'Entrega en 24 a 48 horas', facts: [], customer: [] },
      { prices: true },
    );
    expect(r.prices).toEqual(['S/ 48']);
  });

  it('con muchos precios a la vista, un cálculo tiene que decir que lo es', () => {
    const list = [11, 17, 23, 31, 43].map((n) => `P${n}: S/ ${n}.00`);
    const facts = [list.join(' ')];
    const text = list.join('\n');
    expect(check(`${text}\nOtro: S/ 28.00`, { facts }).prices).toEqual([
      'S/ 28.00',
    ]);
    expect(check(`${text}\nTotal: S/ 28.00`, { facts }).prices).toEqual([]);
  });

  it('acepta un descuento solo si consta en las fuentes', () => {
    expect(isClean(check('Con el cupón: S/ 18.00'))).toBe(false);
    expect(
      isClean(
        check('Con el cupón: S/ 18.00', { facts: [TOOL, 'Cupón: 10% menos'] }),
      ),
    ).toBe(true);
  });

  it('sin tienda no mira precios, pero sí enlaces', () => {
    const r = check('S/ 999 en https://otra.com/x', { prices: false });
    expect(r).toEqual({ prices: [], links: ['https://otra.com/x'] });
  });

  it('quita solo las líneas malas y conserva las marcas', () => {
    const reply =
      'Hola\n\nLosartan S/ 1\n\nOtro S/ 199.00\nLe paso con un asesor por S/ 1 {{HANDOFF:reclamo}}';
    expect(dropUnsupported(reply, { prices: ['S/ 1'], links: [] })).toBe(
      'Hola\n\nOtro S/ 199.00\n{{HANDOFF:reclamo}}',
    );
  });

  it('un enlace inventado no arrastra al real que empieza igual', () => {
    const real = 'Mire https://farma.pe/product/losartan-50/';
    const bad = { prices: [], links: ['https://farma.pe/product/losartan'] };
    expect(
      dropUnsupported(`${real}\nhttps://farma.pe/product/losartan`, bad),
    ).toBe(real);
  });

  it('borra un precio falso que el cliente dijo y el agente confirma', () => {
    const bad = { prices: ['S/ 12.00'], links: [] };
    const said = ['vi que cuesta S/ 12.00'];
    expect(dropUnsupported('Sí, cuesta S/ 12.00', bad, said)).toBe('');
  });

  it('no borra el importe del cliente si es para negarlo', () => {
    const reply = 'No, no cuesta S/ 12.00: cuesta S/ 20.00';
    expect(
      dropUnsupported(reply, { prices: ['S/ 12.00'], links: [] }, [
        'vi que cuesta 12 soles',
      ]),
    ).toBe(reply);
  });
});
