# HU112 — Ventas sin monto · Cierre

- **Cerrada:** 2026-12-14
- **Estado:** Terminada (sin commit)
- **Verificación (spec-verifier):** 4 CUMPLE · 1 PARCIAL (C4, corregido después)
- **Commits:** ninguno todavía

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Ganada con valor 0 → no se reporta compra | CUMPLE | `conversions.service.spec.ts` "HU112 C1" |
| C2 | Ganada que recibe monto → se reporta | CUMPLE | `leads.service.spec.ts` "HU112 C2" |
| C3 | Ya tenía valor → no se repite | CUMPLE | "HU112 C3" + índice único |
| C4 | Mover a ganado sin monto pide el monto | CUMPLE (tras corregir) | `leads.ts` `moveTo`/`confirmWon`; el formulario Editar ahora exige monto > 0 en etapa ganada |
| C5 | Marca "Sin monto" | CUMPLE | `leads.spec.ts` "C5" |

## Qué se implementó

- `reportLeadStage` no reporta compras ≤ 0; `reportWonValue` las reporta cuando llega el monto.
- Seguimiento: mover a ganado sin monto abre el diálogo de monto; Editar bloquea guardar ganada sin monto (toast); badge "Sin monto".

## Pruebas

- Backend completo en verde (salvo `rag`, previo); `leads.spec.ts` 14/14 y build del frontend OK.

## Pendientes, riesgos y notas

- Las ganadas antiguas ya reportadas con S/ 0 no se reenvían (fuera de alcance).
- Clic en el fondo del diálogo cancela aunque esté enviando; JSDoc de `markWon` mal ubicado (menor).
