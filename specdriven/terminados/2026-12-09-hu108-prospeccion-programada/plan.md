# HU108 — Prospección programada · Plan técnico

## Estado actual

- `ProspectingWorker` (`backend/src/prospecting/prospecting-worker.service.ts`)
  barre cada 30 s y procesa búsquedas en estado `searching` con candado en
  Mongo. No hay nada que las cree solas.

## Diseño

- **Datos**: colección `prospectschedules` (`prospect-schedule.schema.ts`):
  perfil de búsqueda + `everyValue`, `everyUnit`, `intervalMinutes`, `active`,
  `nextRunAt`, `lastRunAt`, `lastSearchId`, `runs`, `totalFound`,
  `totalCostUsd`, `maxCostUsd`, `consecutiveFailures`, `lastError`. Índice
  `{active, nextRunAt}`. `ProspectSearch.scheduleId`.
- **Servicio** `ProspectingSchedulesService`: CRUD, `runNow`, `runDue`
  (reclamo atómico con `findOneAndUpdate` que adelanta `nextRunAt`; luego fija
  el intervalo real y crea la búsqueda), `addCost`, `recordSuccess`,
  `recordFailure`.
- **Worker**: `runDue()` al inicio de cada pasada; al fallar del todo una
  búsqueda programada, `recordFailure`. `runSearch` llama `addCost` y
  `recordSuccess`.
- **API** (`/prospecting/schedules`): `GET` (roles CRM); `POST`, `PATCH :id`,
  `POST :id/run`, `DELETE :id` (roles de gestión).
- **Interfaz**: pestaña "Programadas" (`prospecting-schedules.ts`) y el mismo
  formulario de búsqueda en modo programación.

## Seguridad

- Gasta dinero sola: solo gestión la crea; máximo 10 por empresa; intervalo
  mínimo 1 hora; tope de gasto opcional y pausa a las 3 fallas seguidas.
- Todo filtrado por `tenantId` del JWT; ids validados.

## Observabilidad

- `lastError` visible en la tarjeta (tope alcanzado, fallas). Errores al lanzar
  van al log con el id de la programación.

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Dos instancias lanzan la misma ejecución | reclamo atómico en Mongo |
| Programación que falla siempre y gasta | pausa a la tercera falla seguida; tope de gasto |
| Ejecuciones que se pisan | no se lanza si la anterior sigue `searching` |
| Proceso muere tras reclamar | el reclamo solo adelanta 5 min: otra pasada la retoma |

## Estrategia de pruebas

- Unitarias: `prospecting-schedules.service.spec.ts`, casos nuevos en
  `prospecting-worker.service.spec.ts` y `prospecting.controller.spec.ts`.
- Frontend: `prospecting-schedules.spec.ts`, `prospecting-api.service.spec.ts`.
- Manual: crear una programación en producción y ver su primera ejecución.

## Fases

1. Esquema y servicio. 2. Worker y API. 3. Interfaz.

## ADRs

- No aplica: reutiliza el worker con candado en Mongo que ya existe.
