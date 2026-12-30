# HU148 — Plan

- **API:** `POST /conversations/:id/agent-reply`, con el mismo candado que las
  respuestas automáticas para no contestar dos veces.
- **Motor:** `runAgent` devuelve por qué no hubo respuesta; `generateAnswer`
  acepta cuántos turnos leer.
- **Errores:** `agent-failure.ts` traduce el fallo del proveedor.
- **Interfaz:** fila en «Atención» del panel.
- **Riesgo:** más mensajes leídos cuestan más tokens; solo al forzar.
- **Fases:** una.
