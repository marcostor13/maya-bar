import { CostTracker, SOURCE_USD, emptyCost } from './prospecting-cost';

describe('CostTracker (HU107)', () => {
  it('suma IA y fuentes; OpenStreetMap y las webs valen 0', () => {
    const cost = new CostTracker();
    cost.ai({
      provider: 'deepseek',
      model: 'deepseek-chat',
      inputTokens: 1_000_000,
      outputTokens: 0,
    });
    cost.ai({
      provider: 'deepseek',
      model: 'deepseek-chat',
      inputTokens: 0,
      outputTokens: 1_000_000,
    });
    cost.source('placesSearch', 3);
    cost.source('placeDetails');
    cost.source('serper', 2);
    cost.source('osm');
    cost.source('web', 5);
    cost.source('hunter');

    const snap = cost.snapshot();
    expect(snap.aiCalls).toBe(2);
    expect(snap.aiInputTokens).toBe(1_000_000);
    expect(snap.aiOutputTokens).toBe(1_000_000);
    expect(snap.aiUsd).toBeCloseTo(0.7, 6);
    expect(snap.placesCalls).toBe(4);
    expect(snap.placesUsd).toBeCloseTo(
      SOURCE_USD.placesSearch * 3 + SOURCE_USD.placeDetails,
      6,
    );
    expect(snap.serperUsd).toBeCloseTo(0.002, 6);
    expect(snap.osmCalls).toBe(1);
    expect(snap.webPages).toBe(5);
    expect(snap.hunterCalls).toBe(1);
    expect(snap.totalUsd).toBeCloseTo(
      snap.aiUsd + snap.placesUsd + snap.serperUsd,
      6,
    );
  });

  it('sin llamadas el costo es cero', () => {
    expect(new CostTracker().snapshot()).toEqual(emptyCost());
  });

  it('arma el $inc bajo el campo indicado', () => {
    const cost = new CostTracker();
    cost.source('serper');
    const inc = cost.inc('research.cost');
    expect(inc['research.cost.serperCalls']).toBe(1);
    expect(inc['research.cost.totalUsd']).toBeCloseTo(0.001, 6);
  });
});
