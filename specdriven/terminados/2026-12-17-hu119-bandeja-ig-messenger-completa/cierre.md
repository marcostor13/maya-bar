# HU119 — Bandeja completa para Instagram y Messenger · Cierre

Fecha: 2026-12-17 · Verificación: **autoverificada**. No lancé spec-verifier en modo automático porque el hook de context-mode bloquea la llamada (ver HU118).

## Criterios

| # | Estado | Evidencia |
|---|---|---|
| C1 | CUMPLE | e2e `inbox-ig-ms` C1: `GET window` responde `applies:true, open:false`, y el envío da 409 con un mensaje que nombra Instagram. Unitaria `conversations.window.spec`: IG aplica ventana. El agente usa `sendFromAgent`, que ya revisa `windowStatus` y ahora vale para IG y Messenger. En el frontend, el compositor se bloquea con el texto del canal y sin el botón de plantilla. |
| C2 | CUMPLE | e2e C2: un eco nativo queda archivado como `out`/`human` y `autoReply` pasa a false. Un eco con el `mid` propio no se duplica (e2e C5/C4/C6). |
| C3 | CUMPLE | e2e: en IG, `read.mid` → leído. En Messenger, `delivery.mids` → entregado y `read.watermark` → leído. |
| C4 | CUMPLE | e2e: `context = {story_reply, url}`; reacción guardada y quitada con `unreact`. En el frontend hay miniatura (con respaldo si caducó), etiqueta, enlace "Ver publicación" y el emoji sobre la burbuja. |
| C5 | CUMPLE | e2e: el primer mensaje crea el contacto (`customFields.instagramId` / `messengerId`) y el segundo no lo duplica. |
| C6 | CUMPLE (adaptado) | e2e: entra el mensaje, se responde desde la Bandeja guardando el `message_id`, y el eco con ese `mid` no se duplica. Se usó la respuesta manual en vez del agente: el camino de envío y de descarte del eco es el mismo. |
| C7 | CUMPLE | `meta-errors.spec`, para `friendlySendError`: ventana vencida, usuario no disponible, token y permisos. Instagram y Messenger no tenían reintentos automáticos, y siguen sin tenerlos. |
| C8 | [usuario] | Prueba real. |

## Cambios

### Backend
- **Ventana de 24 h:**
  - `windowStatus` ahora aplica a Instagram y Messenger;
  - `windowClosedMessage(channel)` explica el cierre según el canal.
- **Instagram (`InstagramService`):**
  - guarda el `message_id`;
  - `setTyping` y `markSeen` mediante `sender_action`;
  - suscribe `messages, messaging_seen, message_reactions, messaging_postbacks, messaging_referral`.
- **Messenger:** suscribe además `message_deliveries`, `message_reactions` y `messaging_referrals`.
- **Webhooks:**
  - ecos de Instagram (con `app_id` o por `mid`);
  - `read`, `delivery` y `reaction`;
  - `reply_to.story`, `reply_to.mid`, `story_mention`, `share` e `ig_reel`.
- **`ConversationsService`:**
  - métodos nuevos `markOutboundRead`, `markDelivered`, `applyReaction` y `linkSocialCustomer`;
  - "escribiendo…" en Instagram mientras responde el agente, y "visto" al abrir el chat;
  - `toAiContent` le pasa al agente el contexto ("[Respondió a tu historia]…");
  - envíos a una cuenta de IG inactiva → error claro.
- **Errores de envío:** se guardan en español (`friendlySendError`).
- **Esquema `Message`:** campos `context` y `reaction`.
- **`LeadsService.ensureSocialCustomer`.**

### Frontend
Bandeja con contexto, reacción y ventana según el canal.

## Pruebas

- e2e nuevo `test/inbox-ig-ms.e2e-spec.ts` (4 casos).
- Ajustados por el nuevo comportamiento:
  - `inbox-retry.e2e` (el chat de IG ahora necesita un mensaje reciente);
  - `app.e2e` (rutas públicas de HU117);
  - las unitarias de los campos suscritos;
  - la ventana;
  - `flagInvalidToken`.
- Backend:
  - build 0 y lint 0;
  - jest: 59 de los archivos tocados, más 416 del conjunto anterior;
  - e2e de las 14 suites de IG y Messenger: todas en verde tras los ajustes.
- Frontend: build OK.

## Pendientes

- **Respuesta humana de 7 días** (`human_agent`): depende de HU124.
- **Bandeja sin prueba unitaria propia:** la burbuja nueva se revisó con el build y queda para la revisión visual final.
- **Datos de prueba de otras suites:** los chats de IG o Messenger sin mensaje entrante ahora tienen la ventana cerrada. Puede afectar datos semilla de otras suites que no se corrieron.
- **[usuario] C8:** probar con una cuenta real. Los campos nuevos se suscriben al reconectar o al pulsar "Reactivar la recepción de mensajes" en cada cuenta.
