import {
  PLAN_IDS,
  PLANS,
  PLAN_MOVES,
  PLAN_RANK,
  RETIRED_PLAN_IDS,
  SOLD_PLAN_IDS,
  priceFor,
  publicCatalog,
  withIgv,
  isPlanId,
} from './plans.catalog';

describe('plans.catalog (HU40)', () => {
  it('trimestral = mensual×3×0,95 redondeado y anual = mensual×10 (C3)', () => {
    for (const id of PLAN_IDS) {
      for (const c of ['PEN', 'USD'] as const) {
        const m = PLANS[id].monthly?.[c];
        if (m == null) {
          expect(priceFor(id, 'monthly', c)).toBeNull();
          continue;
        }
        expect(priceFor(id, 'monthly', c)).toBe(m);
        expect(priceFor(id, 'quarterly', c)).toBe(Math.round(m * 3 * 0.95));
        expect(priceFor(id, 'annual', c)).toBe(m * 10);
      }
    }
    expect(priceFor('crece', 'quarterly', 'PEN')).toBe(710);
    expect(priceFor('inicia', 'annual', 'PEN')).toBe(990);
  });

  it('HU153: precios en venta', () => {
    expect(PLANS.recepcion.monthly).toEqual({ PEN: 449, USD: 139 });
    expect(PLANS.clinica.monthly).toEqual({ PEN: 799, USD: 249 });
  });

  it('HU153: subir lleva a un plan en venta que no quita funciones', () => {
    for (const from of PLAN_IDS)
      for (const to of PLAN_MOVES[from]) {
        if (PLAN_RANK[to] < PLAN_RANK[from]) continue;
        expect(SOLD_PLAN_IDS).toContain(to);
        expect(PLANS[to].features).toEqual(
          expect.arrayContaining(PLANS[from].features),
        );
      }
    // Quien compró un plan nuevo no puede pasar a uno retirado.
    for (const from of SOLD_PLAN_IDS)
      for (const to of RETIRED_PLAN_IDS)
        expect(PLAN_MOVES[from]).not.toContain(to);
  });

  it('HU153: los planes retirados conservan su precio', () => {
    expect(PLANS.inicia.monthly).toEqual({ PEN: 99, USD: 29 });
    expect(PLANS.crece.monthly).toEqual({ PEN: 249, USD: 79 });
    expect(PLANS.escala.monthly).toEqual({ PEN: 549, USD: 169 });
    expect(PLANS.empresa.monthly).toBeNull();
  });

  it('catálogo público: 3 planes, 2 monedas, 3 periodos y límites (C1)', () => {
    const cat = publicCatalog();
    expect(cat.plans.map((p) => p.id)).toEqual([
      'recepcion',
      'clinica',
      'empresa',
    ]);
    const recepcion = cat.plans[0];
    expect(Object.keys(recepcion.prices.PEN!)).toEqual([
      'monthly',
      'quarterly',
      'annual',
    ]);
    expect(recepcion.prices.USD!.annual).toBe(1390);
    expect(recepcion.limits.users).toBe(5);
    expect(cat.plans[2].prices.PEN).toBeNull();
    expect(cat.plans[2].custom).toBe(true);
  });

  it('los planes superiores incluyen las funciones de los inferiores', () => {
    for (const f of PLANS.crece.features)
      expect(PLANS.escala.features).toContain(f);
  });

  it('IGV y validación de id', () => {
    expect(withIgv(249)).toBe(293.82);
    expect(isPlanId('crece')).toBe(true);
    expect(isPlanId('pro')).toBe(false);
  });
});
