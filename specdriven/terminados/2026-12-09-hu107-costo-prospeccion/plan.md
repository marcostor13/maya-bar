# HU107 — Costo de cada búsqueda e informe de prospección · Plan técnico

## Estado actual

- `AiService.metered` (`backend/src/ai/ai.service.ts`) anota tokens en el libro
  de créditos (`usage_ledger`) por empresa y mes, no por búsqueda, y con key
  propia guarda costo 0. Las fuentes (Places, Serper) no se cuentan.

## Diseño

- **`prospecting-cost.ts`**: `CostTracker` (`ai()`, `source()`, `snapshot()`,
  `inc(field)`), tarifas `SOURCE_USD` y tipo `RunCost`. El costo de IA usa
  `estimateCostUsd` (`billing/ai-cost.ts`) con los tokens reales.
- **IA**: `AiOptions.onUsage` nuevo; `metered` lo llama tras la respuesta,
  haya o no medidor de créditos.
- **Datos**: `ProspectSearch.cost`, `research.cost`, `material.cost`
  (`RunCost`). La búsqueda acumula con `$inc` en un `finally` (también si
  falla o se relanza); investigación y material guardan la foto al terminar.
- **Interfaz**: `formatUsd` y `costBreakdown` en el modelo; tarjeta, detalle de
  la búsqueda y ficha del prospecto.

## Seguridad

- El costo viaja en los mismos documentos, ya filtrados por `tenantId`.
- Sin secretos: solo contadores.

## Observabilidad

- Si no se puede guardar el costo se registra un aviso y la búsqueda no falla.

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Tarifas desactualizadas | constantes en un solo archivo, rotuladas "estimado" |
| Proveedor que no informa tokens | costo de IA 0 en esa llamada; se cuenta la llamada |

## Estrategia de pruebas

- Unitarias: `prospecting-cost.spec.ts`, `ai.service.spec.ts` (onUsage),
  `prospecting-research.service.spec.ts` (acumula, guarda al fallar,
  investigación).
- Manual: ver el costo de una búsqueda real.

## Fases

1. Contador y aviso de tokens. 2. Guardado. 3. Interfaz.

## ADRs

- No aplica.
