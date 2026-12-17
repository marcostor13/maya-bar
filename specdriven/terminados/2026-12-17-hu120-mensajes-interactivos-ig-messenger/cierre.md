# HU120 — Botones, preguntas frecuentes y menú en Instagram y Messenger · Cierre

Fecha: 2026-12-17 · Verificación: **autoverificada**. El modo automático no permite lanzar spec-verifier por el hook de context-mode.

## Criterios

| # | Estado | Evidencia |
|---|---|---|
| C1 | CUMPLE | `meta-interactive.spec`: hasta 13 botones, título de 20 caracteres y el `payload` completo. `ai-agents.service.spec` (HU120): en IG y Messenger las opciones son nativas y el prompt lleva la regla de botones. e2e `interactive-ig-ms` C1: con `quick_reply.payload` se guarda la opción completa. |
| C2 | CUMPLE | e2e C2: los postbacks de Messenger y de IG entran como mensaje del cliente, con el título del botón. Siguen el mismo camino de ingesta que despierta al agente. |
| C3 | CUMPLE | e2e C3: publica en `/me/messenger_profile` con `platform=instagram`, quita duplicados y espacios, rechaza 5 preguntas (400), muestra el error de Meta en español y borra con una lista vacía. `ig-ice-breakers.spec`. |
| C4 | CUMPLE | e2e C4: publica `get_started`, `greeting` y `persistent_menu`; rechaza enlaces que no son https; al quitar todo hace DELETE de los 3 campos. `ig-ice-breakers.spec` (formulario de Messenger). |
| C5 | CUMPLE | `meta-interactive.spec`: plantilla genérica con imagen, precio y botón "Ver producto". El agente agrega `card` a la foto de producto en IG y Messenger. `deliver` → `sendMetaDm` → `sendCard`. En la Bandeja se ve el nombre, el precio y el enlace. |
| C6 | [usuario] | Verlo en las apps reales. |

## Cambios

- **`shared/meta-interactive.ts`:** constructores de la Send API y del perfil.
- **`shared/meta-interactive.dto.ts`:** validación de 4 × 80 caracteres, saludo de 160 y un menú de 3 opciones × 30 caracteres.
- **`InstagramService` y `MessengerService`:**
  - `sendOptions` y `sendCard`;
  - `setIceBreakers` en Instagram y `setProfile` en Messenger.
- **`ConversationsService.sendMetaDm`:** envío común de IG y Messenger (tarjeta, botones o normal).
- **`Message.card`.**
- **Agente:**
  - botones nativos en IG y Messenger (`META_DM_OPTIONS_HINT`);
  - tarjeta de producto con precio y enlace.
- **Webhooks:** `quick_reply.payload` y `postback` (IG y Messenger).
- **Cuentas:**
  - `iceBreakers` y `messengerProfile`;
  - `GET/PUT /instagram-accounts/:id/ice-breakers` y `GET/PUT /messenger-accounts/:id/profile` (MANAGE_ROLES, auditadas).
- **Frontend:**
  - modal "Preguntas frecuentes" con vista previa;
  - pantalla completa "Saludo y menú" con vista previa del chat (más de 5 campos → `app-form-page`);
  - botones en cada tarjeta de cuenta;
  - tarjeta de producto en la burbuja.

## Pruebas

- Backend:
  - build 0 y lint 0;
  - jest de shared, ai-agents, conversations, instagram, messenger y cuentas: 500 en verde. Fallan 4 de `RagService`, porque esas pruebas necesitan `--experimental-vm-modules`, que `npm test` sí pasa. No tienen relación con esta historia;
  - e2e `interactive-ig-ms` (4) y `inbox-ig-ms` (4).
- Frontend:
  - build OK;
  - `ig-ice-breakers.spec`, junto con los specs de configuración: 14 en verde.

## Pendientes

- Botones escritos a mano desde el compositor de la Bandeja: no existen ni en WhatsApp. Queda para una historia propia.
- El enlace de la tarjeta de producto no lleva el UTM ni el acortado que sí tienen los enlaces de la tienda en el texto.
- **[usuario] C6:** probar en las apps. Las preguntas frecuentes y el menú se configuran en Configuración → Canales → cada cuenta.
