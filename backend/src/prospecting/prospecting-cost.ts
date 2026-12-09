import { estimateCostUsd } from '../billing/ai-cost';

/**
 * Tarifas estimadas en US$ por llamada (HU107). Son las públicas de cada
 * proveedor para los campos que pedimos; revisarlas cuando cambien.
 * OpenStreetMap, PageSpeed y la lectura de webs no cuestan.
 */
export const SOURCE_USD = {
  /** Places Text Search (New), SKU Enterprise + Atmosphere. */
  placesSearch: 0.04,
  /** Place Details (New) con reseñas. */
  placeDetails: 0.025,
  serper: 0.001,
  /** Hunter va por plan mensual: se cuenta, no se valora. */
  hunter: 0,
  osm: 0,
  web: 0,
} as const;

export type SourceKind = keyof typeof SOURCE_USD;

/** Lo que costó una búsqueda, una investigación o un material. */
export interface RunCost {
  aiCalls: number;
  aiInputTokens: number;
  aiOutputTokens: number;
  aiUsd: number;
  placesCalls: number;
  placesUsd: number;
  serperCalls: number;
  serperUsd: number;
  hunterCalls: number;
  osmCalls: number;
  webPages: number;
  totalUsd: number;
}

export interface AiCallUsage {
  provider?: string;
  model?: string;
  inputTokens: number;
  outputTokens: number;
}

const round = (n: number) => Math.round(n * 1_000_000) / 1_000_000;

export const emptyCost = (): RunCost => ({
  aiCalls: 0,
  aiInputTokens: 0,
  aiOutputTokens: 0,
  aiUsd: 0,
  placesCalls: 0,
  placesUsd: 0,
  serperCalls: 0,
  serperUsd: 0,
  hunterCalls: 0,
  osmCalls: 0,
  webPages: 0,
  totalUsd: 0,
});

/** Contador de una ejecución: se le avisa de cada llamada y resume el costo. */
export class CostTracker {
  private cost = emptyCost();

  ai(u: AiCallUsage): void {
    this.cost.aiCalls += 1;
    this.cost.aiInputTokens += u.inputTokens;
    this.cost.aiOutputTokens += u.outputTokens;
    this.cost.aiUsd += estimateCostUsd(
      u.model,
      u.provider,
      u.inputTokens,
      u.outputTokens,
    );
  }

  source(kind: SourceKind, calls = 1): void {
    const usd = SOURCE_USD[kind] * calls;
    if (kind === 'placesSearch' || kind === 'placeDetails') {
      this.cost.placesCalls += calls;
      this.cost.placesUsd += usd;
    } else if (kind === 'serper') {
      this.cost.serperCalls += calls;
      this.cost.serperUsd += usd;
    } else if (kind === 'hunter') this.cost.hunterCalls += calls;
    else if (kind === 'osm') this.cost.osmCalls += calls;
    else this.cost.webPages += calls;
  }

  snapshot(): RunCost {
    const c = this.cost;
    return {
      ...c,
      aiUsd: round(c.aiUsd),
      placesUsd: round(c.placesUsd),
      serperUsd: round(c.serperUsd),
      totalUsd: round(c.aiUsd + c.placesUsd + c.serperUsd),
    };
  }

  /** `$inc` de Mongo para acumular el costo bajo un campo (`cost`, `research.cost`). */
  inc(field: string): Record<string, number> {
    return Object.fromEntries(
      Object.entries(this.snapshot()).map(([k, v]) => [`${field}.${k}`, v]),
    );
  }
}
