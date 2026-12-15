# HU110 — Marcar como venta desde el chat · Cierre

- **Cerrada:** 2026-12-14
- **Estado:** Terminada (sin commit; pendiente de subir a producción)
- **Verificación (spec-verifier):** 5 CUMPLE · 2 PARCIAL (C6, C7); hallazgos altos corregidos sin 2.ª vuelta
- **Commits:** ninguno todavía

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Chat sin oportunidad → se crea y queda ganada con el monto | CUMPLE | `conversations.contact.spec.ts` HU110 C1 |
| C2 | Chat con oportunidad abierta → se gana esa misma | CUMPLE | `conversations.contact.spec.ts` HU110 C2 |
| C3 | Etapa ganada con otra clave → `purchase` | CUMPLE | `conversions.service.spec.ts` HU110 (`eventForStage` usa `status`) |
| C4 | Respuesta con `fromAd` y `metaEnabled` | CUMPLE | `conversations.contact.spec.ts` HU110 C4 |
| C5 | Monto 0 o ausente → 400 | CUMPLE | `conversation.dto.spec.ts` C5 |
| C6 | Rol sin CRM → 403 | PARCIAL | `conversations.controller.ts` `POST :id/sale` con `assertRole(CRM_ROLES)`; sin prueba del endpoint |
| C7 | Modal, monto, toast y aviso de Meta | PARCIAL | `sale-dialog.spec.ts` (6 casos); sin prueba a nivel de `inbox.ts` |

## Qué se implementó

- `POST /conversations/:id/sale` (`MarkSaleDto`): comprueba primero que exista etapa de ganado, pasa el chat a Seguimiento si hace falta y gana la oportunidad con monto y moneda (`LeadsService.markWon`).
- `Purchase` a Meta cuando la oportunidad queda con estado ganado, aunque la etapa tenga otra clave.
- Botón "Marcar como venta" en la Bandeja con `SaleDialogComponent` (moneda de la oportunidad, Esc ignorado mientras guarda) y toast que dice si la venta irá a Meta Ads.

## Pruebas

- `backend npm run build` → OK · `npx eslint src` → OK
- `backend npx jest` → 169/170 suites, 2013/2017 pruebas (solo `rag.service.spec`, 4 fallos previos por import dinámico en Node 24)
- `frontend ng test` → 143/145 archivos; 2 timeouts de 5 s en `events.spec` y `landing.spec` por falta de memoria, en verde al repetirlos
- `frontend npm run build` → OK (aviso de presupuesto de estilos de `inbox.ts`, previo)

## Pendientes, riesgos y notas

- Corregidos tras la verificación: venta no atómica sin etapa de ganado, moneda fija en PEN, Esc durante el envío.
- Sin corregir: prueba del endpoint para C6 y de la Bandeja para C7; `fromAd` solo mira `ctwaClid`/campaña de anuncio (más estrecho que el resolutor de conversiones); sin trampa de foco en el modal; el botón no se oculta a roles sin CRM (el backend responde 403); dos pestañas pueden marcar la venta dos veces.
