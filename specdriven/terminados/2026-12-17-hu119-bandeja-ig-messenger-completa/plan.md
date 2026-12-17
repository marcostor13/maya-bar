# HU119: plan

## Backend

1. **Ventana de 24 h**
   - `windowStatus`: la ventana también aplica a `instagram` y `messenger`.
   - `windowClosedMessage(channel)`: aviso de ventana cerrada para cada canal.
   - `sendManual` y `sendFromAgent` ya consultan `windowStatus`.
2. **`InstagramService`**
   - `post` devuelve el `message_id`; `sendMessage` devuelve el último id.
   - `setTyping` y `markSeen` mediante `sender_action`.
   - Suscripción a `messages,messaging_seen,message_reactions,messaging_postbacks,messaging_referral`.
3. **`MessengerService`**
   - Suscripción a `message_deliveries` y `message_reactions`.
4. **Controladores de webhook (IG y Messenger)**
   - Ecos de IG: el contacto es `recipient`. Se usa `app_id` si viene y, si no, `isDuplicateEcho` por `mid` o por texto.
   - Eventos `read`, `delivery` y `reaction`.
   - `reply_to.story`, `reply_to.mid` y los adjuntos `story_mention`, `share` e `ig_reel` se guardan como `context`.
5. **`ConversationsService`**
   - `markOutboundRead(channel, accountId, contact, {mid | watermark})`.
   - `markDelivered(mids)` y `applyReaction(...)`.
   - En `ingest`:
     - guarda `context` y `replyToId`;
     - crea el contacto automático (`LeadsService.ensureSocialCustomer`).
   - `toAiContent` agrega el contexto.
   - Typing en IG.
   - `markRead` de IG.
   - `friendlySendError` en `deliver` para IG y Messenger.
6. **Esquema `Message`**
   - `context {kind, url}` y `reaction`.

## Frontend

7. **Modelo e interfaz de la Bandeja**
   - Tipos de mensaje con `context` y `reaction`.
   - En la burbuja: miniatura o tarjeta de contexto y emoji de la reacción.
   - Aviso de ventana para cada canal (ya existe para WhatsApp: revisar el texto).
