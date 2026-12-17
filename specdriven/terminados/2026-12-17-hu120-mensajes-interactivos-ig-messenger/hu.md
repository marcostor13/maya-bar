# HU120 — Botones, preguntas frecuentes y menú en Instagram y Messenger

## Historia

**Como** empresa que recibe consultas por Instagram y Messenger,
**quiero** botones de respuesta rápida, preguntas frecuentes de inicio y un menú fijo,
**para** que el cliente elija con un toque y el agente de IA califique más rápido.

## Contexto (estado actual)

- Las opciones del agente de IA se envían como botones solo en WhatsApp (`wa.sendOptions`, `conversations.service.ts:2015`). En Instagram y Messenger se convierten en texto (`ai-agents.service.ts:885,927`).
- Messenger suscribe `messaging_postbacks` pero los ignora.
- No se configuran las preguntas frecuentes de Instagram (ice breakers) ni el "Empezar", el saludo y el menú persistente de Messenger (Messenger Profile).
- La tienda del agente (memoria `agent_store_tools`) envía la foto con pie y un link; no usa tarjetas ni carrusel.

Todo esto entra en `pages_messaging` e `instagram_business_manage_messages`: no pide permisos nuevos.

## Propuesta

1. **Respuestas rápidas:**
   - las opciones del agente y de la Bandeja salen como `quick_replies` (hasta 13, 20 caracteres) en los dos canales;
   - el `payload` vuelve como texto al agente.
2. **Postbacks:** los botones de las plantillas y del menú entran como mensaje del cliente (texto del botón) y llegan al agente.
3. **Tarjetas y carrusel:** la tienda del agente envía productos como plantilla genérica (imagen, título, precio, botón "Comprar" con el link de pago).
4. **Configuración por cuenta, en un modal sencillo:**
   - Instagram: hasta 4 preguntas frecuentes de inicio.
   - Messenger: saludo, botón "Empezar" y menú persistente (hasta 3 opciones: link o mensaje).
   - Vista previa y "Publicar en Meta".
5. Plantillas en la Bandeja: insertar botones desde el compositor para Instagram y Messenger.

## Criterios de aceptación (borrador)

- C1: un agente con opciones envía `quick_replies` en Instagram y Messenger, y el toque del cliente llega como su respuesta.
- C2: un postback de Messenger se archiva y dispara al agente.
- C3: guardar las preguntas frecuentes de una cuenta de Instagram llama a la API de Meta y se refleja en la interfaz; los errores se muestran.
- C4: el saludo, "Empezar" y el menú de Messenger se publican y se pueden quitar.
- C5: un producto de la tienda sale como tarjeta con imagen, precio y botón.
- C6 **[usuario]**: verlo en la app real de Instagram y Messenger.
