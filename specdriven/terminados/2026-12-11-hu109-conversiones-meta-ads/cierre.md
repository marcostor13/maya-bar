# HU109 — Conversiones de WhatsApp a Meta Ads · Cierre

- **Cerrada:** 2026-12-11
- **Estado:** Terminada con pendientes del usuario
- **Verificación (spec-verifier):** 11 CUMPLE · 1 PARCIAL (C5, corregido después: M1) · 1 NO VERIFICADO [usuario] (C13)
- **Commits:** ver `git log` (subida a `main` para producción)

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md` · ADR: `decisiones/0006-conversiones-por-destino.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Chat nuevo desde anuncio → `conversation` | CUMPLE | `conversations.service.ts` (`reportAdChat`), `conversations.email.spec.ts` HU109 C1 |
| C2 | Chat ya atribuido no se repite | CUMPLE | `conversations.email.spec.ts` HU109 C2 + índice único |
| C3 | Payload de mensajería, sin contacto | CUMPLE | `conversions.service.ts` (`deliverMeta`, `metaPayload`), spec "posts a business messaging Purchase" |
| C4 | Equivalencias de eventos; `schedule` no va a Meta | CUMPLE | `META_EVENT_NAME`, spec "maps each conversion" |
| C5 | Solo con cuenta activada; preferida la del chat | CUMPLE (tras corregir M1) | `resolve()` busca el chat del `ctwa_clid`; spec "uses the account of the ad chat…" |
| C6 | Un documento por destino; Ignia sin cambios | CUMPLE | spec "creates one event per destination…" + pruebas de Ignia existentes |
| C7 | 7 días → failed; fallo → reintento | CUMPLE | specs "gives up on events older than 7 days", "keeps the event pending when the network fails" |
| C8 | Error y contador en la cuenta | CUMPLE | specs "records the Meta rejection…", "counts the accepted event…" |
| C9 | Activación con dataset existente/creado; 400 accionable | CUMPLE | `whatsapp-accounts.service.spec.ts` `setMetaConversions` |
| C10 | `MANAGE_ROLES` + tenant del JWT | CUMPLE | `whatsapp-accounts.controller.ts` `PATCH :id/meta-conversions` |
| C11 | Interruptor accesible, estado y toasts | CUMPLE | `whatsapp-settings.spec.ts` HU109 (4 casos) |
| C12 | Índice por destino y migración | CUMPLE | spec "migrates legacy events…" |
| C13 | Permiso, reconexión y evento en Events Manager | NO VERIFICADO [usuario] | `docs/meta-conversiones-whatsapp.md` |

## Qué se implementó

- Cola de conversiones con destino (`ignia` | `meta`), migración del índice al arrancar.
- Envío a la API de conversiones para mensajería de Meta (`POST /{dataset}/events`, v23.0): chat desde anuncio → `LeadSubmitted`, Calificado → `QualifiedLead`, Ganado → `Purchase` con valor.
- Disparo del chat iniciado desde `upsertConversation` sin bloquear la recepción.
- `PATCH /whatsapp-accounts/:id/meta-conversions`: obtiene o crea el dataset de la WABA.
- Interruptor "Enviar conversiones a Meta Ads" en Configuración → WhatsApp con dataset, enviados y último error.

## Lo que tiene que hacer el usuario

- Añadir `whatsapp_business_manage_events` a la configuración de Facebook Login for Business, pedir acceso avanzado, reconectar los números y activar el interruptor: [`docs/meta-conversiones-whatsapp.md`](../../../docs/meta-conversiones-whatsapp.md).

## Pruebas

- `backend npm run build` → OK
- `backend npm test` → 167 suites, 1975 pruebas en verde (+3 tras corregir M1/B3/B6: conversiones 24/24)
- `backend npm run test:e2e` → 51 suites, 338 pruebas en verde (el teardown de mongod en Windows sale con código 1, ajeno)
- `frontend ng test` → 143 archivos, 1160 pruebas en verde (en la corrida del verificador, 1 timeout intermitente en `events.spec.ts` por carga; en verde al repetir)
- `frontend npm run build` → OK

## Pendientes, riesgos y notas

- Hallazgos corregidos tras la verificación: M1 (cuenta correcta para lead/venta), B1 (guía), B3 (destinos independientes), B5 (aria redundante), B6 (prueba de fallo de red).
- B2: si al reconectar cambia la WABA, el dataset guardado queda en la anterior hasta desactivar y activar de nuevo.
- B4 (previo a HU109): `GET /whatsapp-accounts` devuelve `waAccessToken` al frontend.
- Messenger e Instagram fuera de alcance (no se captura su referral).
