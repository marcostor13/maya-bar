# HU115 — Webhooks seguros y sin pérdidas · Especificación

Historia: `backlog/hu115-webhooks-seguros-ig-messenger.md` · Fecha: 2026-12-16 · Estado: aprobada

## Objetivo

Que en la Bandeja solo entren mensajes de Instagram y Messenger firmados por Meta, que no se pierda ninguno de un lote y que un reintento de Meta no duplique ni vuelva a disparar al agente.

## Alcance

- Incluye: firma en `/ig/webhook` y `/messenger/webhook`; todos los `entry[]`/`messaging[]`; idempotencia por `mid`; ecos propios por `app_id`; ruteo solo a cuentas activas; versión de Graph configurable.
- **Fuera de alcance:** ecos de Instagram archivados (HU119), unicidad de una cuenta entre empresas con confirmación (HU118), rate limit (el throttler global ya aplica).

## Requisitos (EARS)

- **R1** — Cuando llega un POST a un webhook de Instagram o Messenger, el sistema debe verificar `X-Hub-Signature-256` (HMAC-SHA256 del cuerpo crudo) con el secreto de la app y, si no es válida o falta, responder 401 sin procesar nada.
  - Instagram acepta la firma con `INSTAGRAM_APP_SECRET` o `FACEBOOK_APP_SECRET`; Messenger, con `FACEBOOK_APP_SECRET`.
- **R2** — Si el servidor no tiene ningún secreto configurado para ese webhook, el sistema debe rechazar el POST (401) y registrar un error de configuración.
- **R3** — El sistema debe procesar cada evento de cada `entry` del lote, aislando los fallos entre eventos.
- **R4** — Si llega un mensaje entrante cuyo `mid` ya existe en la conversación, el sistema no debe guardarlo de nuevo ni avisar ni despertar al agente.
- **R5** — Cuando un eco de Messenger trae el `app_id` de la app de Maya, el sistema debe ignorarlo (ya se archivó al enviarlo). Si el eco es de otra app, se archiva como enviado por una persona y el agente se aparta.
- **R6** — El sistema debe rutear un evento solo a una cuenta activa con ese id, la más reciente si hay varias.
- **R7** — La versión de Graph debe salir de `META_GRAPH_VERSION`, con `v23.0` por defecto.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Verificación |
|---|---|---|---|
| C1 | R1 | Cuerpo sin firma o firmado con otro secreto → 401 y nada guardado | e2e |
| C2 | R1 | Firma válida de Instagram con `INSTAGRAM_APP_SECRET` → 200 y mensaje guardado | e2e |
| C3 | R2 | Sin secretos en el entorno → 401 | unitaria |
| C4 | R3 | 2 entries con 3 mensajes en total → 3 mensajes | e2e |
| C5 | R4 | El mismo `mid` dos veces → 1 mensaje y el agente no se dispara dos veces | e2e |
| C6 | R5 | Eco con el `app_id` de Maya → ignorado; eco de otra app → archivado `out` y `autoReply` apagado | unitaria |
| C7 | R6 | Página inactiva más otra activa con el mismo `pageId` → va a la activa | unitaria |
| C8 | R7 | El cliente usa `META_GRAPH_VERSION` o `v23.0` | unitaria |

## Supuestos

- Meta firma los webhooks de Instagram Login con el secreto de la app de Instagram. Se aceptan los dos secretos para no cortar el tráfico si fuera el de Facebook.
- El 401 hace que Meta reintente: correcto para cargas falsas, que nunca validarán.
