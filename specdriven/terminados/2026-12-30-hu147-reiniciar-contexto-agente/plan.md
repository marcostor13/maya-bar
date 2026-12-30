# HU147 — Plan

- **Datos:** `Conversation.agentContextFrom` (fecha, opcional). Sin migración.
- **API:** `PATCH /conversations/:id/reset-context` (roles del CRM y control del
  chat) y `POST /conversations/agent/reset-context` (supervisores, auditado).
- **Historial:** `buildAiHistory` filtra por `createdAt >= agentContextFrom`.
- **Interfaz:** fila en «Atención» del panel y opción en el menú de la bandeja.
- **Riesgo:** reiniciar todos afecta a clientes a mitad de compra; lo advierte
  la confirmación.
- **Fases:** una.
