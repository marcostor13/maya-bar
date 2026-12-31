# HU148 — Forzar la respuesta del agente · Cierre

- **Cerrada:** 2026-12-30
- **Estado:** Terminada
- **Verificación (spec-verifier):** 5 CUMPLE · 1 PARCIAL. El parcial (C2) se corrigió y se probó después, sin segunda vuelta («autoverificado»).
- **Commits:** PR 7

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Contesta lo pendiente leyendo toda la conversación | CUMPLE | e2e `inbox-force-reply` |
| C2 | No cambia quién atiende, aunque derive o falten créditos | CUMPLE (autoverificado) | e2e `inbox-force-reply` |
| C3 | Dice el motivo del fallo y responde una sola vez | CUMPLE | e2e y `agent-failure.spec.ts` |
| C4 | Cerrado, bloqueado, fuera de 24 h o respondiéndose: 409 | CUMPLE | e2e `inbox-force-reply` |
| C5 | Respeta la empresa y a quien atiende | CUMPLE | e2e `inbox-force-reply` |
| C6 | Confirmación, estado de espera y avisos | CUMPLE | `conversation-panel.spec.ts` |

## Qué se implementó

- Botón «Responder ahora con el agente» y `POST /conversations/:id/agent-reply`.
- Lee hasta 200 mensajes, o desde el último reinicio de contexto.

## Pruebas

- e2e de la historia: 6 de 6 · CI del PR 7 (backend, frontend y e2e de navegador): correcto

## Pendientes, riesgos y notas

- Sin probar con una IA y un canal reales.
- Si la IA tarda más de 90 s, un segundo clic podría duplicar la respuesta; el límite ya existía.
- Un límite de velocidad cuyo texto mencione «quota» se explica como falta de saldo.
