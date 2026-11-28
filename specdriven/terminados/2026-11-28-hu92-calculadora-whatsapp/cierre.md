# HU92 — Calculadora del costo de WhatsApp · Cierre

- **Cerrada:** 2026-11-28
- **Estado:** Terminada
- **Verificación (spec-verifier):** 7 CUMPLE
- **Commits:** sin commit

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Tarifas desde el backend | CUMPLE | `scripts/sync-catalog.mjs` (`waRates`), `wa-cost.ts`, `catalog:check` |
| C2 | Cálculo con 1.000 de servicio gratis | CUMPLE | `calculator.spec.ts` (US$ 100,30; Colombia US$ 13,30) |
| C3 | Cantidades inválidas = 0 | CUMPLE | `toCount` y su prueba |
| C4 | HTML prerenderizado con tabla, FAQ y JSON-LD | CUMPLE | dist |
| C5 | Demo y WhatsApp | CUMPLE | `calculator.ts` |
| C6 | Accesibilidad | CUMPLE | `label for`, `aria-live` |
| C7 | Sitemap, llms y enlaces | CUMPLE | `seo-files.ts`, blog, recursos, landing, pie |

## Qué se implementó

`/herramientas/calculadora-costo-whatsapp`: 9 mercados (LatAm, España, Norteamérica), cálculo por categoría, FAQ y JSON-LD `WebApplication`. `WA_PERU` de las guías ahora también sale del catálogo.

## Pruebas

Ver HU91 (misma corrida): 1082/1082; build OK.

## Pendientes, riesgos y notas

- Cambios del verificador aplicados: índice de autenticación en la FAQ, `toCount("2.5")`, URL vigente de precios de Meta.
