# HU97 — Plan
- `chat-links.ts`: `WHATSAPP_FORMAT_HINT`, tablas → líneas, viñetas, `parseOptionsToken`, `optionsAsText`.
- `ai-agents.service.ts`: fecha de hoy (`todayLabel`), reglas de WhatsApp en canal whatsapp/prueba, opciones en la respuesta.
- `message.schema.ts`: `options?: string[]`.
- `conversations.service.ts`: guarda opciones, `deliver` usa `wa.sendOptions`, historial con la marca.
- `whatsapp.service.ts`: `sendOptions` (botones / lista / texto largo aparte).
- `inbox.ts`: chips de opciones bajo el mensaje.
- Datos: prompt nuevo de Katherin vía Mongo con registro en `agentpromptversions` (source manual).
