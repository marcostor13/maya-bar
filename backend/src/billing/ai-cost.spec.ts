import { estimateCostUsd } from './ai-cost';

describe('estimateCostUsd (HU137)', () => {
  it('usa la tarifa de cada generación de Claude', () => {
    const m = 1_000_000;
    expect(estimateCostUsd('claude-haiku-5-5', 'claude', m, m)).toBe(0.6);
    expect(estimateCostUsd('claude-haiku-4-5', 'claude', m, m)).toBe(6);
    expect(estimateCostUsd('claude-sonnet-5-6', 'claude', m, m)).toBe(12);
    expect(estimateCostUsd('claude-sonnet-4-6', 'claude', m, m)).toBe(18);
  });

  it('suma lo leído y escrito en la caché', () => {
    const cache = { read: 1_000_000, write: 1_000_000, write1h: 1_000_000 };
    // 2 × 0,05 leído + 2 × 2 escrito por 1 hora.
    expect(estimateCostUsd('claude-sonnet-5-6', 'claude', 0, 0, cache)).toBe(
      4.1,
    );
  });
});
