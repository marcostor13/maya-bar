# HU141 — Clientes: lista y ficha · Cierre

- **Cerrada:** 2026-12-28
- **Estado:** Terminada
- **Verificación (spec-verifier):** una vuelta, solo por lectura. «Autoverificado»: el verificador lo dejó incumplido, parcial o sin verificar; se corrigió o se ejecutó después, sin segunda vuelta.
- **Commits:** el mismo que archiva esta historia

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Una búsqueda, «Filtros» y píldoras de lo aplicado | CUMPLE | `customers.spec.ts` |
| C2 | A 390 × 844 se ve al menos un cliente sin desplazarse | CUMPLE (autoverificado) | e2e `a11y` «lo importante se ve al entrar» |
| C3 | Ficha al lado en escritorio y a pantalla completa en móvil; el enlace directo y «Abrir chat» funcionan | CUMPLE | `form-page.spec.ts`, `customers.spec.ts` · e2e de API `inbox-search` |
| C4 | La ficha del chat y la de Clientes comparten las piezas de seguimiento y de tienda, y la del chat enlaza a la completa | CUMPLE | lectura: comparten las piezas de seguimiento y tienda |
| C5 | axe en 0 en la lista, la ficha y el alta, a 1440 y 390 px | CUMPLE (autoverificado) | e2e `a11y` |

## Qué se implementó

- Una búsqueda, un panel de filtros y píldoras de lo aplicado.
- Ficha al lado de la lista desde 1200 px; pantalla completa por debajo.
- «Abrir chat» desde la ficha.

## Pruebas

Comunes a HU139–HU146, 2026-12-28:

- Unitarias del backend: 2298 de 2298 · del frontend: 1322 de 1323; la restante (`events.spec.ts`, sin relación) agotó una espera y pasa sola
- e2e de API: 406 de 406. En 3 de las 4 partes el comando terminó con error al apagar la Mongo de pruebas, no por una prueba
- e2e de navegador: 35 de 35, en dos tandas
- `npm run build` de ambos: correcto

## Pendientes, riesgos y notas

- La historia pedía «la misma pieza» para la ficha del chat y la de Clientes; la spec lo redujo a compartir dos piezas y enlazar a la completa.
- `CLAUDE.md` dice que las fichas van «siempre a pantalla completa, nunca panel lateral»; el plan aprobado pide la ficha al lado. Se siguió el plan. Falta que el usuario decida si actualiza esa línea.
- Sin probar con un lector de pantalla real ni en un teléfono físico.
