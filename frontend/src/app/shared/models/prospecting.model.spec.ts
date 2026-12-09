import { RunCost, channelLabel, costBreakdown, everyLabel, formatUsd } from './prospecting.model';

const cost = (extra: Partial<RunCost> = {}): RunCost => ({
  totalUsd: 0, aiUsd: 0, aiCalls: 0, aiInputTokens: 0, aiOutputTokens: 0,
  placesUsd: 0, placesCalls: 0, serperUsd: 0, serperCalls: 0, osmCalls: 0, hunterCalls: 0, webPages: 0,
  ...extra,
});

describe('modelo de prospección — costo y programación (HU107, HU108)', () => {
  it('formatUsd muestra dos decimales y no esconde importes muy pequeños', () => {
    expect(formatUsd(1.5)).toBe('US$ 1.50');
    expect(formatUsd(0)).toBe('US$ 0');
    expect(formatUsd(undefined)).toBe('US$ 0');
    expect(formatUsd(0.0004)).toBe('US$ 0.0004');
  });

  it('costBreakdown lista solo lo que se usó, con su importe y sus llamadas', () => {
    expect(costBreakdown(null)).toEqual([]);
    expect(costBreakdown(cost())).toEqual([]);
    const lines = costBreakdown(cost({
      aiUsd: 0.012, aiCalls: 2, aiInputTokens: 1000, aiOutputTokens: 500,
      placesUsd: 0.04, placesCalls: 1, osmCalls: 3, webPages: 1,
    }));
    expect(lines).toHaveLength(4);
    expect(lines[0]).toContain('IA: US$ 0.01');
    expect(lines[0]).toContain('2 llamadas');
    expect(lines[1]).toBe('Google Places: US$ 0.04 (1 llamada)');
    expect(lines[2]).toBe('OpenStreetMap: gratis (3 llamadas)');
    expect(lines[3]).toBe('Webs leídas: gratis (1 página)');
  });

  it('everyLabel y channelLabel hablan en español', () => {
    expect(everyLabel(1, 'days')).toBe('Cada día');
    expect(everyLabel(2, 'days')).toBe('Cada 2 días');
    expect(channelLabel('email')).toBe('Correo');
  });
});
