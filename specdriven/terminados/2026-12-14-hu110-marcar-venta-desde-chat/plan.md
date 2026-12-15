# HU110 — Marcar como venta desde el chat · Plan técnico

## Estado actual

- `ConversationsService.sendToPipeline` (`backend/src/conversations/conversations.service.ts`) crea o reutiliza la oportunidad abierta del chat.
- `LeadsService.update` (`backend/src/leads/leads.service.ts`) aplica valor y etapa y llama a `conversions.reportLeadStage`.
- `ConversionsService.reportLeadStage` usa `EVENT_BY_STAGE[lead.stage]`: solo la clave `won` dispara `purchase`.
- Bandeja: panel "Clasificar" con bloque "Seguimiento" (`frontend/src/app/pages/inbox/inbox.ts`).

## Diseño

- **API**: `POST /conversations/:id/sale` `{ value: number>0, currency?: string, title?: string }`, roles CRM.
  Respuesta `{ conversation, lead, created, attribution: { fromAd, metaEnabled } }`.
- **Servicio**: `ConversationsService.markSale` = `sendToPipeline` (sin etapa) + `LeadsService.markWon(leadId, …, value, currency)`
  que busca la etapa con `outcome: 'won'` y llama a `update` (así se registran actividad, automatizaciones y conversión).
- **Conversiones**: `reportLeadStage` recibe `status`; `purchase` cuando `status === 'won'`, `lead` cuando la clave es `qualified`.
  `ConversionsService.metaEnabled(tenantId)`.
- **Interfaz**: botón "Marcar como venta" en el bloque Seguimiento del panel Clasificar (con o sin oportunidad abierta); modal ≤ 5 campos (monto, moneda).

## Seguridad

Tenant y usuario del JWT; `assertRole(CRM_ROLES)`; `getConversation` filtra por tenant; DTO con class-validator.
`LeadsService.update` mantiene las reglas de quién puede trabajar la oportunidad.

## Observabilidad

Actividad "Etapa: … → Ganado" en la ficha; la conversión queda en `conversionevents` con su estado.

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Doble clic crea dos ventas | El botón se deshabilita mientras envía; la conversión se deduplica por oportunidad |
| Embudo sin etapa ganada | 400 "Tu embudo no tiene una etapa de ganado" |

## Estrategia de pruebas

- Unitarias backend: `conversations` (markSale), `conversions` (reportLeadStage por estado), DTO.
- Frontend: `inbox` modal y llamada.

## Fases

1. Backend + prueba. 2. Interfaz + prueba.

## ADRs

- No aplica (sin decisión difícil de revertir).
