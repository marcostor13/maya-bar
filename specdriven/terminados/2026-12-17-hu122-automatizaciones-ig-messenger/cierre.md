# HU122 — Automatizaciones y seguimiento con Instagram y Messenger · Cierre

Fecha: 2026-12-17 · Verificación: **autoverificada**. El hook de context-mode impide lanzar spec-verifier.

| # | Estado | Evidencia |
|---|---|---|
| C1 | CUMPLE | e2e `automations-dm` C1: «¿Cuál es el PRÉCIO…?» por Instagram → respuesta `system` enviada por el mismo chat y etiqueta `pidio-precio`. Un texto sin la palabra clave no dispara. `away-message.spec`: palabras clave, canal, primera vez y anuncio. |
| C2 | CUMPLE | e2e C2: chat de Messenger con el último mensaje de hace 30 h → paso `reply_dm` `skipped` con «Ventana de 24 h cerrada…», sin mensaje enviado. |
| C3 | CUMPLE | e2e C3: regla «Canal del contacto = messenger» → el contacto creado por el primer mensaje queda asignado al vendedor. |
| C4 | CUMPLE | e2e C4: dos mensajes fuera de horario → una sola respuesta. La reserva atómica de `awaySentAt` evita duplicados. Sin texto no se activa (400). `away-message.spec`: periodos, incluido el que cruza la medianoche. `channel-away-modal.spec`. |

## Cambios
- **Backend:**
  - disparador `dm_received` y paso `reply_dm`;
  - `ConversationsService.afterDm` / `sendAutomated`;
  - `shared/away-message.ts`;
  - `awayMessage` en las cuentas de IG y MS, con `GET/PUT /…-accounts/:id/away` (MANAGE_ROLES, auditados);
  - `Conversation.awaySentAt`;
  - `ensureSocialCustomer` emite `contact_created`.
- **Frontend:**
  - editor de automatizaciones: disparador con canal, palabras clave, primera vez y anuncio; paso «Responder por Instagram o Messenger» con su explicación de la ventana;
  - botón «Fuera de horario» (luna) en cada cuenta de IG y MS, con un modal centrado;
  - Reparto: selector de canal (incluye Instagram y Messenger);
  - Campañas: aviso de la regla de Meta.

### Corrección de paso
`automations.service.validate` no copiaba `minScore`, así que «El puntaje llega a un valor» no se podía guardar. Ahora lo copia.

## Pruebas
- Backend:
  - build y lint en 0;
  - jest de shared, automations, conversations, leads, routing y cuentas: 380 en verde;
  - e2e `automations-dm` (4), `automations`, `routing`, `inbox-ig-ms`, `ads-ig-ms` e `interactive-ig-ms` en verde.
- Frontend:
  - `automations`, `instagram-settings`, `messenger-settings`, `routing-settings` y `campaign-editor`: 37 en verde;
  - `channel-away-modal`: 2 en verde;
  - build OK.

## Pendientes
- El horario de la respuesta fuera de horario es el mismo todos los días, sin distinguir fines de semana.
- Si un agente IA responde a toda hora, la respuesta fuera de horario se suma a la del agente: el modal lo advierte.
- **[usuario]** Probar con cuentas reales.