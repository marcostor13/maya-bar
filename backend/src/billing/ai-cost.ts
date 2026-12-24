/**
 * Costo estimado en US$ de una llamada a la IA (HU43), para medir el margen
 * por empresa. Tarifas públicas aproximadas por millón de tokens
 * [entrada, salida]; revisarlas cuando los proveedores cambien precios.
 * Se busca por prefijo del modelo, del más específico al más general.
 */
const RATES: [prefix: string, input: number, output: number][] = [
  ['claude-haiku-5', 0.1, 0.5],
  ['claude-haiku', 1, 5],
  ['claude-sonnet-5', 2, 10],
  ['claude-sonnet', 3, 15],
  ['claude-opus-5-6', 4, 20],
  ['claude-opus', 5, 25],
  // gpt-5.x: el prefijo más específico primero ('gpt-5.4-mini' antes de 'gpt-5').
  ['gpt-5.4-mini', 0.75, 4.5],
  ['gpt-5.4', 2.5, 15],
  ['gpt-5.5', 5, 30],
  ['gpt-5-mini', 0.25, 2],
  ['gpt-5', 1.25, 10],
  ['gpt-4.1-mini', 0.4, 1.6],
  ['gpt-4o-mini', 0.15, 0.6],
  ['deepseek', 0.28, 0.42],
  ['gemini-2.5-flash-lite', 0.1, 0.4],
  ['gemini-2.5-flash', 0.3, 2.5],
  ['gemini-2.5-pro', 1.25, 10],
  ['gemini-2.0-flash', 0.1, 0.4],
];

/** Si el modelo no se reconoce se usa la tarifa del proveedor por defecto. */
const PROVIDER_FALLBACK: Record<string, [number, number]> = {
  claude: [3, 15],
  openai: [0.25, 2],
  deepseek: [0.28, 0.42],
  gemini: [0.3, 2.5],
};

export function estimateCostUsd(
  model: string | undefined,
  provider: string | undefined,
  inputTokens = 0,
  outputTokens = 0,
  cache: { read?: number; write?: number; write1h?: number } = {},
): number {
  const { read = 0, write = 0, write1h = 0 } = cache;
  if (!inputTokens && !outputTokens && !read && !write) return 0;
  const m = (model ?? '').toLowerCase();
  const hit = RATES.find(([prefix]) => m.startsWith(prefix));
  const [inRate, outRate] = hit
    ? [hit[1], hit[2]]
    : (PROVIDER_FALLBACK[provider ?? ''] ?? [1, 5]);
  // Leer de la caché cuesta una fracción de la entrada; escribirla, algo más.
  const readRate = /^claude-(sonnet|opus)-5-[56]/.test(m) ? 0.05 : 0.1;
  const input =
    inputTokens + read * readRate + (write - write1h) * 1.25 + write1h * 2;
  const usd = (input * inRate + outputTokens * outRate) / 1_000_000;
  return Math.round(usd * 1_000_000) / 1_000_000;
}
