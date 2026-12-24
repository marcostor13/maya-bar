import {
  buildIndex,
  keyWord,
  oneEditApart,
  searchProducts,
} from './product-search';

const NAMES = [
  'OFF! Extra Duración Repelente de insectos',
  'Off! Family crema repelente – Frasco 196gr',
  'Off! Baby repelente aloe – Frasco 100ml',
  'Floril Office 0.05% Solución Oftálmica – Frasco',
  'Complejo B Capsulas – Caja x300und',
  'Vitalip B (Complejo B) Cap Blanda – Caja x300und',
  'Amoxicilina 250mg Suspensión – Frasco 60ml',
  'Amoxicilina 500mg Capsula – Caja x100un',
  'Dolopak (Paracetamol 500mg) Tab – Caja x100un',
  'Vitamina C 1000mg Tableta – Frasco x100un',
  'Vitamina E 400ui Capsula – Frasco x50un',
  'Omega Brain Gomitas – Frasco x50und',
  ...Array.from(
    { length: 60 },
    (_, i) => `Genérico${i} 600mg Tabletas – Caja x${i + 10}un`,
  ),
];
const index = buildIndex(
  NAMES.map((n, i) => ({ n, stock: i !== 1 })),
  (p) => ({ name: p.n }),
);
const find = (q: string) =>
  searchProducts(index, q, { available: (p) => p.stock });
const first = (q: string) => find(q)[0]?.item.n;

describe('búsqueda de productos por palabras (HU133)', () => {
  it.each([
    'OFF! Extra Duración Repelente de insectos',
    'OFF Extra Duración Repelente de insectos',
    'off extra duracion',
    'repelente insectos',
    'repelente para insectos off',
  ])('C1: «%s» encuentra el repelente', (q) => {
    expect(first(q)).toBe(NAMES[0]);
  });

  it.each(['repelentes', 'OFF repelente', 'repelente con deet', 'off spray'])(
    'C1: «%s» devuelve los repelentes, primero los que hay',
    (q) => {
      const r = find(q).map((x) => x.item.n);
      expect(r.slice(0, 3).sort()).toEqual(NAMES.slice(0, 3).sort());
      expect(r[2]).toBe(NAMES[1]); // el agotado, al final
    },
  );

  it.each(['Biltricide 600 mg tabletas', 'Pitaceal', '600', 'mg', ''])(
    'C4: «%s» no devuelve productos ajenos',
    (q) => expect(find(q)).toEqual([]),
  );

  it('la concentración ordena: amoxicilina 500 antes que 250', () => {
    expect(first('amoxicilina 500')).toBe(NAMES[7]);
    expect(first('amoxicilina 250 mg')).toBe(NAMES[6]);
    expect(first('amoxi 500mg')).toBe(NAMES[7]);
  });

  it('no confunde la dosis con las unidades de la caja', () => {
    const ix = buildIndex(
      [
        'Dobesium 100mcg (Levotiroxina) – Caja 50und(B)',
        'Dobesium 50mcg (Levotiroxina) – Caja 50un(B)',
        'Dobesium 50mcg (Levotiroxina) – Caja x100un',
      ],
      (n) => ({ name: n }),
    );
    const r = (q: string) =>
      searchProducts(ix, q).map((x) => [
        x.match,
        ix.items.findIndex((i) => i.item === x.item),
      ]);
    const [a, b, c] = r('levotiroxina 50');
    expect([a, b].sort()).toEqual([
      ['exacta', 1],
      ['exacta', 2],
    ]);
    expect(c).toEqual(['parcial', 0]);
    expect(r('levotiroxina 50 mcg x 100')[0]).toEqual(['exacta', 2]);
    expect(r('levotiroxina 100 mcg 50 unidades')[0]).toEqual(['exacta', 0]);
  });

  it('distingue vitamina C de vitamina E', () => {
    expect(first('vitamina c')).toBe(NAMES[9]);
    expect(first('vitamina e')).toBe(NAMES[10]);
  });

  it('C1: con un catálogo grande sigue hallando un tipo común con un detalle que nadie tiene', () => {
    const big = buildIndex(
      Array.from({ length: 2238 }, (_, i) =>
        i < 80 ? `Repelente marca${i}` : `Genérico${i} 600mg Tabletas`,
      ),
      (n) => ({ name: n }),
    );
    expect(searchProducts(big, 'repelente con deet')).toHaveLength(8);
    for (const q of [
      'repelente para mosquitos niños',
      'tienes repelentes contra mosquitos',
      'busco repelente bebe',
      'tienes repelente deet',
    ])
      expect(searchProducts(big, q)).toHaveLength(8);
    for (const q of [
      'Biltricide 600 mg tabletas',
      'busco Biltricide Bayer tabletas',
    ])
      expect(searchProducts(big, q)).toEqual([]);
  });

  it('«vitamina a» no da por exacta otra vitamina, ni un principio de palabra', () => {
    expect(find('vitamina a').every((r) => r.match !== 'exacta')).toBe(true);
    expect(find('dolo')[0].match).toBe('parcial');
  });

  it('dice si la coincidencia es exacta, parcial o aproximada', () => {
    expect(find('complejo b')[0].match).toBe('exacta');
    expect(find('gomitas pitahaya')[0].match).toBe('parcial');
    expect(find('amoxisilina 500')[0]).toMatchObject({
      match: 'aproximada',
      item: { n: NAMES[7] },
    });
  });

  describe('marca, categoría y ficha', () => {
    const list = [
      { name: 'Preservativo Piel Clasico', detail: 'Condones de látex' },
      { name: 'Organizador de pastilla semanal' },
      { name: 'Dormidina 25mg', detail: 'Ayuda a dormir. Tabletas' },
      { name: 'Acido Folico 0.5mg', detail: 'Vitamina' },
      { name: 'Repriman 500mg', detail: 'Alivia los cólicos menstruales' },
      { name: 'Aspirina 100mg', tags: 'Bayer Analgésicos' },
      { name: 'Clasico jabón', detail: 'No contiene Aspirina' },
      ...Array.from({ length: 40 }, (_, i) => ({
        name: `Genérico${i} 600mg`,
        detail: 'Tabletas de uso oral',
      })),
    ];
    const ix = buildIndex(list, (p) => p);
    const names = (q: string) =>
      searchProducts(ix, q).map((r) => `${r.match}: ${r.item.name}`);

    it.each([
      ['condones', 'relacionada: Preservativo Piel Clasico'],
      ['pastillas para dormir', 'relacionada: Dormidina 25mg'],
      ['cólicos menstruales', 'relacionada: Repriman 500mg'],
      ['bayer', 'relacionada: Aspirina 100mg'],
    ])('«%s» sale de los datos del producto y se avisa', (q, expected) =>
      expect(names(q)).toEqual([expected]),
    );

    it('el nombre manda sobre la ficha', () =>
      expect(names('aspirina')).toEqual([
        'exacta: Aspirina 100mg',
        'relacionada: Clasico jabón',
      ]));

    it('una marca no basta si el producto pedido no existe', () =>
      expect(names('Biltricide Bayer tabletas')).toEqual([]));
  });

  it('oneEditApart admite una letra de diferencia, no dos', () => {
    expect(oneEditApart('dolopak', 'dolopack')).toBe(true);
    expect(oneEditApart('dolopak', 'dolpoak')).toBe(true);
    expect(oneEditApart('dolopak', 'dolopax')).toBe(true);
    expect(oneEditApart('prednisona', 'prednisolona')).toBe(false);
  });

  it('keyWord elige la palabra más distintiva', () => {
    expect(keyWord('hola tienen repelente off 100ml')).toBe('repelente');
    expect(keyWord('500 mg')).toBeUndefined();
  });
});
