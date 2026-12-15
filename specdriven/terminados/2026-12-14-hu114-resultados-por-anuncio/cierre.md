# HU114 — Resultados por anuncio · Cierre

- **Cerrada:** 2026-12-14
- **Estado:** Terminada (sin commit)
- **Verificación (spec-verifier):** 6 CUMPLE · 1 PARCIAL (C7)
- **Commits:** ninguno todavía

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Una fila por anuncio | CUMPLE | `ads-results.service.spec.ts` |
| C2 | Calificados y ventas | CUMPLE | spec (venta, calificado, perdida) |
| C3 | Checkout contado una vez | CUMPLE | spec |
| C4 | Solo eventos enviados a Meta | CUMPLE | spec (evento `failed` no cuenta) |
| C5 | Periodo 7/30/90 | CUMPLE | `normalizeDays`, spec |
| C6 | Tenant y permiso | CUMPLE | `ModuleGuard('dashboard')`, `@Get('ads')` antes de `:id` |
| C7 | Interfaz | PARCIAL | `ads-results.ts` (3 pruebas); moneda fija en PEN |

## Qué se implementó

- `GET /reports/ads?days=7|30|90` (`AdsResultsService`) y tabla "Resultados por anuncio" arriba de Reportes con totales y estados de carga, vacío y error.

## Pruebas

- Backend completo en verde (salvo `rag`, previo); `ads-results.spec.ts` y `reports.spec.ts` 33/33 en la corrida puntual; build OK.

## Pendientes, riesgos y notas

- Atribución sin límite de fechas: una venta anterior al chat del anuncio cuenta; un contacto con dos anuncios cuenta en ambos.
- Una venta del checkout marcada además a mano se cuenta dos veces.
- Moneda fija en PEN; solo último toque de campaña; cambio rápido de periodo puede mostrar la respuesta vieja.
