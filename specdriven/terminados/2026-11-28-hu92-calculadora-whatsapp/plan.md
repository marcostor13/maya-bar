# HU92 — Calculadora · Plan técnico

## Estado actual

Tarifas en `backend/src/dashboard/message-pricing.ts:11` (`WA_RATES`,
`WA_RATES_EFFECTIVE`). El frontend solo tiene Perú copiado a mano en
`content/facts.ts` (`WA_PERU`). Catálogo generado: `frontend/scripts/sync-catalog.mjs`.

## Diseño

- **Datos:** `sync-catalog.mjs` añade `waRates: { effective, rates }` al
  catálogo; `WA_PERU` pasa a leerse de ahí.
- **Lógica pura:** `content/wa-cost.ts` — `waEstimate(rates, counts)` y `toCount()`.
- **Interfaz:** `content/calculator.ts` dentro de `app-content-shell`; signals
  para país y cantidades; tabla estática de LatAm + España.
- **SEO:** ruta prerenderizada, `PRERENDERED` en `server.ts`, `STATIC_PAGES` del
  sitemap, línea en `llms.txt`, JSON-LD `WebApplication` + `FAQPage`.

## Seguridad

Sin backend ni datos personales: todo se calcula en el navegador.

## Observabilidad

No aplica.

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Tarifas viejas | Fuente única del backend + `catalog:check` en el build; fecha visible |

## Estrategia de pruebas

Unitarias de `wa-cost.ts`, componente (cálculo, accesibilidad, enlaces), sitemap/llms; build con prerender.

## Fases

1. Datos y lógica. 2. Página. 3. Enlaces y SEO. 4. Verificación.
