# HU144 — Dashboard: primero lo que hay que atender · Cierre

- **Cerrada:** 2026-12-28
- **Estado:** Terminada
- **Verificación (spec-verifier):** una vuelta, solo por lectura. «Autoverificado»: el verificador lo dejó incumplido, parcial o sin verificar; se corrigió o se ejecutó después, sin segunda vuelta.
- **Commits:** el mismo que archiva esta historia

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Lo pendiente arriba, con enlaces que filtran | CUMPLE (autoverificado) | `dashboard.spec.ts` · `dashboard-analytics.service.spec.ts` · `leads.service.spec.ts` |
| C2 | Máximo 4 cifras; detalle en pestañas | CUMPLE | `dashboard.spec.ts` |
| C3 | Sin actividad se explica qué hacer | CUMPLE | `dashboard.spec.ts` |
| C4 | Cada gráfico tiene tabla; en móvil la página mide menos de 3 pantallas | CUMPLE (autoverificado) | tablas, por lectura (`listTable`); altura, e2e `a11y` en la pestaña inicial |

## Qué se implementó

- «Qué atender ahora» arriba, con enlaces que filtran.
- Cuatro cifras y el detalle en pestañas.
- Guía inicial para cuentas sin actividad.

## Corregido tras la verificación

- Lo pendiente ya no se filtra por canal: podía decir «Todo al día» sin serlo.
- El enlace de vencidos muestra solo oportunidades abiertas, como la cifra.
- Todos los gráficos tienen tabla.

## Pruebas

Comunes a HU139–HU146, 2026-12-28:

- Unitarias del backend: 2298 de 2298 · del frontend: 1322 de 1323; la restante (`events.spec.ts`, sin relación) agotó una espera y pasa sola
- e2e de API: 406 de 406. En 3 de las 4 partes el comando terminó con error al apagar la Mongo de pruebas, no por una prueba
- e2e de navegador: 35 de 35, en dos tandas
- `npm run build` de ambos: correcto

## Pendientes, riesgos y notas

- El enlace de «chats que esperan a una persona» abre los chats sin responsable, que pueden ser más que los contados.
- Sin probar con un lector de pantalla real ni en un teléfono físico.
