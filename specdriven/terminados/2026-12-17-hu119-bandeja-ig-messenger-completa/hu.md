# HU119 — Bandeja completa para Instagram y Messenger

## Historia

**Como** vendedor que atiende por Instagram y Messenger,
**quiero** ver lo mismo que en la app de Meta (respuestas a historias, reacciones, leído, lo que contesté desde el celular) y saber cuánto tiempo me queda para responder,
**para** no contestar a ciegas ni perder la ventana de 24 h.

## Contexto (estado actual)

- La ventana de 24 h solo existe para WhatsApp Cloud API (`conversations.service.ts:1683`). En Instagram y Messenger se envía siempre `RESPONSE`; fuera de la ventana Meta lo rechaza y el reintento es el de WhatsApp.
- Instagram:
  - descarta los ecos (lo respondido desde la app de Instagram no aparece y no detiene al agente);
  - no guarda el `externalId` de lo enviado;
  - no marca como visto;
  - no comprueba si la cuenta está activa al enviar.
- Ninguno de los dos maneja reacciones, `message_reads` / `messaging_seen`, `reply_to.story` (llega como texto plano), postbacks ni mensajes con referencia.
- No se crea el contacto del CRM con el primer mensaje: solo al pulsar "Guardar contacto".

## Propuesta

1. **Ventana de 24 h** para Instagram y Messenger:
   - contador en la cabecera del chat;
   - al vencer se bloquea el envío con la explicación;
   - el agente de IA no intenta responder fuera de la ventana.
   - Si se aprueba HU124 (`human_agent`), opción "Respuesta humana (hasta 7 días)".
2. **Ecos en Instagram:** archivar `is_echo` como `fromMe`; si no son de la app de Maya, apartar al agente (igual que en Messenger, con la regla de `app_id` de HU115).
3. **Estados:** guardar `externalId` (Instagram devuelve `message_id`) y marcar entregado o leído con `message_reads` / `messaging_seen`. Doble check en la burbuja.
4. **Contexto:**
   - respuesta a una historia → mostrar la miniatura y "Respondió a tu historia";
   - mención en una historia → tarjeta "Te mencionó";
   - reels y publicaciones compartidas como tarjeta con enlace;
   - reacciones como emoji sobre la burbuja.
5. "Visto" e "escribiendo…" también en Instagram (sender actions).
6. **Contacto automático:** con el primer mensaje se crea o vincula el contacto (`instagramId` / `messengerId`, nombre y foto) sin duplicar. Luego se puede unir con un contacto que tenga teléfono.
7. Errores de envío traducidos (ventana vencida, usuario bloqueó, cuenta desconectada) y sin reintentos inútiles.

## Criterios de aceptación (borrador)

- C1: con el último mensaje del cliente hace más de 24 h, el envío se bloquea en la interfaz y en el backend (400 con un mensaje claro).
- C2: un eco de Instagram enviado desde la app nativa se archiva y aparta al agente.
- C3: `messaging_seen` / `message_reads` cambian el estado de los mensajes enviados.
- C4: una respuesta a una historia muestra la miniatura; una reacción se ve en la burbuja.
- C5: el primer mensaje crea un contacto; un segundo mensaje no lo duplica.
- C6: e2e: entra un mensaje de Instagram → responde el agente → llega el eco → no se duplica.
