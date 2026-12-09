# HU107 — Costo de cada búsqueda e informe de prospección · Cierre

- **Cerrada:** 2026-12-09
- **Estado:** Terminada
- **Verificación (spec-verifier):** 1 vuelta: 5 CUMPLE y 1 PARCIAL (C6), con 5 hallazgos altos y 5 medios.
  - Corregidos después, sin 2.ª vuelta: A1–A5, M1 (en la búsqueda) y M2.

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | El resumen suma tarifas y OSM vale 0 | CUMPLE | `prospecting-cost.spec.ts` |
| C2 | `onUsage` entrega proveedor, modelo y tokens | CUMPLE | `ai.service.spec.ts` |
| C3 | La búsqueda guarda `cost` con `$inc` | CUMPLE | `prospecting-research.service.spec.ts` |
| C4 | Si la búsqueda falla, el costo se guarda | CUMPLE | `prospecting-research.service.spec.ts` |
| C5 | `research.cost` queda guardado | CUMPLE | `prospecting-research.service.spec.ts` (ahora con `$inc`, también si falla) |
| C6 | Tarjeta y detalle muestran "Costo estimado" con desglose | CUMPLE | `prospecting.spec.ts`, `prospecting.model.spec.ts`. En producción solo se vio el costo guardado (en cero) de una búsqueda fallida por falta de saldo de IA |

## Qué se implementó

- `backend/src/prospecting/prospecting-cost.ts`: `CostTracker`, tarifas `SOURCE_USD` y tipo `RunCost`. El costo de IA sale de los tokens reales.
- `AiOptions.onUsage` en `backend/src/ai/ai.service.ts` (solo `chatMessages`).
- El costo de la búsqueda, de la investigación y del material se acumula con `$inc` en un `finally`: queda guardado aunque fallen y suma si se repiten. El de la búsqueda también se suma a su programación.
- Interfaz: "Costo estimado" visible en la tarjeta (desglose al pasar el cursor), desglose completo en el detalle de la búsqueda y en la ficha del prospecto (investigación y material).

## Correcciones tras la verificación

- Tarjeta con el texto "Costo estimado" visible, no solo en un `title`.
- Costo de informes fallidos o repetidos: antes se perdía o se pisaba.
- Desglose por IA, Google Places y Serper en la ficha.
- En la búsqueda, las llamadas rechazadas por Places o Serper ya no se cuentan.
- Si falla el guardado del costo de la búsqueda, la programación igual suma el suyo; el aviso del log lleva el id.

## Pendientes técnicos (no bloquean)

- En la investigación, las llamadas a Place Details, Serper y Hunter se cuentan antes de saber si respondieron (puede sobreestimar).
- `AiService.chat()` no llama a `onUsage`; prospección no usa esa vía.
- Un modelo de IA sin tarifa conocida se valora con una tarifa de respaldo.
- El `$inc` sobre `cost` no tiene prueba contra Mongo real más allá de la búsqueda hecha en producción.

## Pruebas

Ver el cierre de HU108 (las tres historias se verificaron juntas).
