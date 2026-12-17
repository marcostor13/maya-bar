# HU115 — Webhooks seguros y sin pérdidas para Instagram y Messenger

## Historia

**Como** empresa que atiende Instagram y Messenger en Maya,
**quiero** que solo entren mensajes que de verdad envió Meta y que no se pierda ninguno,
**para** que nadie pueda inyectar chats falsos ni hacer hablar a mi agente de IA, y para no perder clientes.

## Contexto (estado actual)

- `/ig/webhook` no verifica `X-Hub-Signature-256` (`conversations/instagram-webhook.controller.ts`).
- `/messenger/webhook` solo verifica la firma de `leadgen` (`messenger-webhook.controller.ts:123-140`).
- Los dos procesan solo `entry[0].messaging[0]`: si Meta agrupa varios eventos, el resto se pierde.
- Messenger trata cualquier eco como respuesta humana. No mira `app_id`, así que la respuesta de otro bot apaga al agente.
- `findByPageId` (`messenger-accounts.service.ts:61`) no filtra las cuentas activas ni resuelve una Página conectada en dos empresas.
- La versión de Graph está fija en `v21.0` (`shared/meta-graph.client.ts:42`); conversiones ya usa `v23.0`.

## Propuesta

1. Guard común de firma: HMAC-SHA256 del cuerpo crudo.
   - Instagram con `INSTAGRAM_APP_SECRET`; Messenger con `FACEBOOK_APP_SECRET`.
   - Comparación en tiempo constante.
   - Sin firma o firma inválida → 401 y un log sin el cuerpo.
   - Si falta el secreto en el servidor, rechazar y registrar un error de configuración. Nunca aceptar sin verificar.
2. Recorrer todos los `entry[]` y todos los `messaging[]` (y `changes[]` si llega), cada uno aislado con try/catch.
3. Idempotencia por `mid`: un reintento de Meta no duplica el mensaje ni vuelve a disparar al agente.
4. Ecos:
   - Messenger: si `app_id` es el de Maya, es la respuesta del propio sistema (ya archivada). Si no, es otra app o una persona.
   - Instagram: ver HU119.
5. Ruteo por cuenta: elegir solo cuentas `active`. Si hay más de una empresa, aplicar la regla de unicidad de HU118.
6. `META_GRAPH_VERSION` única, por defecto `v23.0`, para Instagram, Messenger y WhatsApp.
7. Limitar la frecuencia de peticiones en los endpoints del webhook.

## Criterios de aceptación (borrador)

- C1: un POST sin firma o con firma inválida a `/ig/webhook` o `/messenger/webhook` responde 401 y no crea nada.
- C2: un POST firmado con 3 mensajes (2 entries) crea 3 mensajes.
- C3: el mismo `mid` dos veces crea 1 mensaje y el agente responde una sola vez.
- C4: un eco con el `app_id` de Maya no apaga al agente; uno de otra app sí, y queda archivado como `fromMe`.
- C5: una Página inactiva no recibe mensajes; si la Página está activa en dos empresas, no se adivina (ver HU118).
- C6: e2e con payloads reales anonimizados de Instagram y Messenger.
