# HU143 — Seguimiento usable en móvil y con teclado · Cierre

- **Cerrada:** 2026-12-28
- **Estado:** Terminada
- **Verificación (spec-verifier):** una vuelta, solo por lectura. «Autoverificado»: el verificador lo dejó incumplido, parcial o sin verificar; se corrigió o se ejecutó después, sin segunda vuelta.
- **Commits:** el mismo que archiva esta historia

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | «Mover» en cada tarjeta y en la lista; el cambio se anuncia | CUMPLE | `leads.spec.ts` |
| C2 | En móvil, una etapa a la vez con selector | CUMPLE | `leads.spec.ts` |
| C3 | A 1440 × 900 el embudo empieza por encima de los 450 px | CUMPLE (autoverificado) | e2e `a11y` «lo importante se ve al entrar» |
| C4 | La oportunidad se abre al lado con acceso al chat; axe en 0 | CUMPLE (autoverificado) | e2e `a11y` (oportunidad y tablero); «Abrir chat», por lectura |

## Qué se implementó

- «Mover» en cada tarjeta, sin arrastrar.
- En móvil, una etapa a la vez.
- Cifras en una tira; la oportunidad se abre al lado.
- El filtro por puntaje funciona (antes no filtraba).

## Corregido tras la verificación

- Contactar al cliente es lo primero de la ficha.

## Pruebas

Comunes a HU139–HU146, 2026-12-28:

- Unitarias del backend: 2298 de 2298 · del frontend: 1322 de 1323; la restante (`events.spec.ts`, sin relación) agotó una espera y pasa sola
- e2e de API: 406 de 406. En 3 de las 4 partes el comando terminó con error al apagar la Mongo de pruebas, no por una prueba
- e2e de navegador: 35 de 35, en dos tandas
- `npm run build` de ambos: correcto

## Pendientes, riesgos y notas

- Sin probar con un lector de pantalla real ni en un teléfono físico.
