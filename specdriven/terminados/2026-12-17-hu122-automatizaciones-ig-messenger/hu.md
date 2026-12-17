# HU122 — Automatizaciones y seguimiento con Instagram y Messenger

## Historia

**Como** empresa que recibe muchos mensajes directos,
**quiero** que las automatizaciones, el reparto y el seguimiento funcionen igual con Instagram y Messenger que con WhatsApp,
**para** no atender estos canales a mano.

## Contexto (estado actual)

- Campañas y automatizaciones no soportan Instagram ni Messenger (no hay referencias en `campaigns/` ni en `automations/`).
- `docs/instagram-dm-campaigns.md` es un plan sin implementar.
- Meta prohíbe los mensajes promocionales masivos fuera de la ventana de 24 h. Sin un permiso de mensajes de marketing, una "campaña de DM" solo puede responder a quien escribió en las últimas 24 h.

## Propuesta

1. Disparadores de automatización:
   - "Mensaje nuevo por Instagram / Messenger";
   - "Primera vez que escribe";
   - "Palabra clave" (por ejemplo, "precio" → respuesta y etiqueta);
   - "Vino de un anuncio" (HU121).
2. Acciones:
   - "Enviar mensaje por el mismo canal", solo dentro de la ventana (se salta y se registra si está cerrada);
   - "Asignar";
   - "Etiquetar";
   - "Crear oportunidad".
3. Reparto automático (HU59) y Seguimiento con el canal de origen como condición.
4. "Respuesta fuera de horario" por cuenta de Instagram o Messenger.
5. Campañas: **fuera de alcance** los envíos masivos por mensaje directo. Se explica en la interfaz por qué (regla de Meta) y se ofrece WhatsApp con plantilla.

## Criterios de aceptación (borrador)

- C1: una automatización con el disparador "Mensaje nuevo por Instagram" y la palabra clave "precio" responde y etiqueta.
- C2: una acción de envío con la ventana cerrada no se ejecuta y queda en la bitácora con el motivo.
- C3: una regla de reparto por canal asigna los chats de Messenger al equipo indicado.
- C4: la respuesta fuera de horario se envía una sola vez por conversación y por periodo.
