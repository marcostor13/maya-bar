# HU150 — Aviso por correo cuando una IA deja de funcionar · Cierre

- **Cerrada:** 2026-12-30
- **Estado:** Terminada con pendientes del usuario
- **Verificación (spec-verifier):** dos vueltas, 9 CUMPLE y 1 NO VERIFICADO (C10, del usuario). El último hallazgo (R8 con el clasificador) se corrigió y probó después («autoverificado»).
- **Commits:** en el PR de la historia

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Correo a Maya y a la empresa con todos los datos | CUMPLE | e2e `ai-alerts` |
| C2 | Tope de gasto y `reasoning_effort` reconocidos | CUMPLE | `ai-failure.spec.ts`, `ai.service.alerts.spec.ts` |
| C3 | Lo pasajero avisa al quinto fallo | CUMPLE | e2e `ai-alerts` |
| C4 | Un correo por incidente y recordatorio | CUMPLE | e2e `ai-alerts` |
| C5 | Clave compartida: un correo con las empresas | CUMPLE | e2e `ai-alerts` |
| C6 | Sin claves en correo, base ni log del aviso | CUMPLE | e2e y `ai-failure.spec.ts` |
| C7 | «Resuelto» una vez, con la duración | CUMPLE | e2e `ai-alerts` |
| C8 | No afecta a la respuesta | CUMPLE | e2e `ai-alerts` |
| C9 | Sin créditos de Maya no avisa | CUMPLE | `ai-failure.spec.ts` |
| C10 | Prueba real en producción | NO VERIFICADO | [usuario] |

## Qué se implementó

- `backend/src/ai/alerts/`: clasificación, incidentes (`ai_incidents`), correos y cron por minuto.
- Conectado a agentes, textos, puntaje, recuperación, adjuntos, embeddings, contenido, guía y GEO.
- El tope de gasto de Claude hace que «Automático» pase a otro proveedor.

## Lo que tiene que hacer el usuario

- Probarlo en una empresa de prueba: `docs/aviso-ia-caida.md`.

## Pruebas

- Unitarias: 2.348 de 2.348 antes del último ajuste; después, 230 de 230 de IA, agentes y recuperación.
- e2e de la historia: 19 de 19. `tsc`, lint y build: correctos.

## Pendientes, riesgos y notas

- El agente de voz no avisa.
- Una IA que se usa poco puede cerrarse por 24 h sin fallos aunque siga rota; vuelve a avisar al siguiente fallo.
- Los logs anteriores a esta historia siguen escribiendo el texto del proveedor sin limpiar.
- Sin prueba propia del aviso: embeddings, contenido, guía y GEO.
