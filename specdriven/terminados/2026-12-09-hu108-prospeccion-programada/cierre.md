# HU108 — Prospección programada · Cierre

- **Cerrada:** 2026-12-09
- **Estado:** Terminada
- **Verificación (spec-verifier):** 1 vuelta: 9 CUMPLE y 1 PARCIAL (C9), con 2 hallazgos altos y 5 medios.
  - Corregidos después, sin 2.ª vuelta: A1, A2, M1–M5 y tres bajos (detalle abajo).

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Intervalo fuera de 1 h–12 semanas se rechaza | CUMPLE | `prospecting-schedules.service.spec.ts`, `prospecting.controller.spec.ts` |
| C2 | Una vencida crea su búsqueda con `scheduleId` y mueve `nextRunAt` | CUMPLE | `prospecting-schedules.service.spec.ts`, `prospecting-worker.service.spec.ts` |
| C3 | Con una búsqueda en curso no lanza otra | CUMPLE | unitaria + índice único parcial en `prospect-search.schema.ts` |
| C4 | Tope alcanzado pausa con motivo | CUMPLE | unitaria; ahora también al sumar el costo y en "Ejecutar ahora" |
| C5 | Tercera falla seguida pausa | CUMPLE | unitarias de servicio y worker |
| C6 | Al terminar suben encontrados y costo y se reinician las fallas | CUMPLE | unitarias de servicio y de `runSearch` |
| C7 | Sin rol de gestión 403; con el máximo 400 | CUMPLE | `prospecting.controller.spec.ts`, `prospecting-schedules.service.spec.ts` |
| C8 | "Ejecutar ahora" crea la búsqueda | CUMPLE | unitarias |
| C9 | Pestaña "Programadas": lista, crea, pausa, ejecuta y borra | CUMPLE | `prospecting-schedules.spec.ts`, `prospecting.spec.ts`; en producción se comprobó la pestaña, el formulario y la API |
| C10 | Una empresa ya guardada no se duplica | CUMPLE | `prospecting-research.service.spec.ts` |

## Qué se implementó

- Colección `prospectschedules` y `ProspectSearch.scheduleId`.
- `ProspectingSchedulesService`: CRUD por empresa, intervalo de 1 hora a 12 semanas, máximo 10 por empresa, lanzamiento de vencidas con reclamo atómico, "Ejecutar ahora" y contadores de ejecuciones, encontrados, costo, fallas y ejecuciones vacías.
- El worker lanza las vencidas en cada pasada de 30 s.
- Se pausa sola, con el motivo a la vista, por: tope de gasto, 3 fallas seguidas o 3 ejecuciones seguidas sin empresas nuevas.
- API `/prospecting/schedules`: `GET` para roles CRM; crear, editar, ejecutar y eliminar solo para administrador y gerente.
- Interfaz: pestaña "Programadas" y el formulario de búsqueda en modo programación. Quien no es de gestión las ve sin botones de acción.
- Guía: [`docs/prospeccion-programada.md`](../../../docs/prospeccion-programada.md).

## Correcciones tras la verificación

- "Ejecutar ahora" respeta el tope de gasto, y dos lanzamientos simultáneos no crean dos búsquedas (índice único parcial).
- Ejecuciones repetidas: cada una le pide a la IA consultas distintas a las de las tres anteriores, y la programación se pausa tras 3 ejecuciones sin empresas nuevas.
- El tope se comprueba al sumar el costo, no solo en el siguiente vencimiento.
- No poder lanzar una ejecución cuenta como falla y queda en `lastError`.
- Las programaciones de una empresa suspendida no se ejecutan.
- Servicios en blanco responden 400; cambiar solo el nombre ya no mueve el calendario.

## Pendientes técnicos (no bloquean)

- El máximo de 10 se comprueba con contar y crear, sin atomicidad.
- No se comprueba que la empresa conserve el módulo `leads` al lanzar (sí que esté activa).
- Si una ejecución se salta porque la anterior sigue buscando, no queda aviso en la tarjeta.
- Sin prueba con dos instancias reales ni e2e.

## Pruebas (HU106, HU107 y HU108 juntas)

- `backend npm run build` → OK.
- `backend npm test` → 167/167 suites, 1946/1946 pruebas. `src/prospecting` → 98/98 tras el último ajuste.
- `frontend npm run build` → OK.
- `frontend npx ng test frontend --watch=false` → 143/143 archivos, 1156/1156 pruebas.
- Lint de `backend/src/prospecting` y `src/ai/ai.service*` → sin incidencias.
- e2e de API y de navegador: no se corrieron en local; el CI las pasó al desplegar (ninguna cubre prospección).
- El typecheck del CI (`tsc --noEmit -p tsconfig.json`, incluye las pruebas) falló en el primer push por tipos de dos specs y abortó ese despliegue; corregido en el siguiente. No está en la verificación mecánica local de `config.md`.
- Producción: `GET /prospecting/geocode` y `/prospecting/schedules` responden; pestaña "Programadas" y formulario visibles. Una búsqueda real con OpenStreetMap falló por "Insufficient Balance" del proveedor de IA de la cuenta.
