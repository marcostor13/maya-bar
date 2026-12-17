# HU120 — Plan

1. `InstagramService` / `MessengerService`: `sendOptions` (quick_replies), `sendCard` (plantilla genérica), `setIceBreakers` / `setMessengerProfile` (messenger_profile POST/DELETE).
2. `deliver`: opciones y tarjeta en IG/MS; `Message.card`.
3. Agente: `nativeOptions` en IG/MS; foto de tienda con `card {title, subtitle, url}`.
4. Webhooks: `quick_reply.payload` y `postback` → texto del cliente.
5. Cuentas: campos `iceBreakers` (IG) y `messengerProfile` (MS); endpoints GET/PUT; DTOs validados.
6. Frontend: modales "Preguntas frecuentes" (IG) y "Saludo y menú" (MS) en cada tarjeta; tarjeta de producto en la burbuja.
