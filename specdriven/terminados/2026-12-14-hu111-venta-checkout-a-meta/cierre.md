# HU111 — Las ventas del checkout de Maya CRM llegan a Meta Ads · Cierre

- **Cerrada:** 2026-12-14
- **Estado:** Terminada con pendiente del usuario (variable en Coolify)
- **Verificación (spec-verifier):** 7 CUMPLE (C7 a cargo del usuario); hallazgo medio corregido sin 2.ª vuelta
- **Commits:** ninguno todavía

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Pago del checkout → `purchase` en la empresa de ventas | CUMPLE | `platform-sales.service.ts` (`onPaid`), spec "C1" |
| C2 | Valor = lo cobrado hoy (plan / implementación) | CUMPLE | `purchaseValue`, spec "C2" (4 casos) |
| C3 | Renovaciones y otros tipos no se reportan | CUMPLE | spec "C3" |
| C4 | Sin variable o inválida → no hace nada | CUMPLE | spec "C4" |
| C5 | Un fallo nunca rompe el cobro | CUMPLE | try/catch + spec "C5" |
| C6 | Sin duplicados (`refType: checkout`) | CUMPLE | índice único + `conversions.service.spec.ts` |
| C7 | Variable `PLATFORM_SALES_TENANT_ID` en Coolify | [usuario] | `docs/meta-conversiones-whatsapp.md` §2c, `backend/.env.example` |

## Qué se implementó

- `PlatformSalesService` escucha `CheckoutService.onPaid` y reporta `purchase` en la empresa `PLATFORM_SALES_TENANT_ID`, buscando el chat por el teléfono del comprador.
- `checkout` en `CONVERSION_REF_TYPES` (a Ignia va como `manual`).

## Pruebas

- Backend build, lint y jest completos en verde (salvo `rag.service.spec`, previo). `platform-sales.service.spec.ts` 6/6.

## Pendientes, riesgos y notas

- Corregido: el reporte ya no se espera dentro del aviso de pago (no frena el alta de la cuenta); variable añadida a `.env.example`.
- El teléfono del checkout es opcional: sin él la compra no se atribuye. Decidir si pedirlo obligatorio.
- La implementación pagada aparte (`separate`) no se reporta; `checkout → manual` para Ignia sin prueba.
