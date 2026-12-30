# HU147 — Reiniciar el contexto del agente IA · Cierre

- **Cerrada:** 2026-12-30
- **Estado:** Terminada
- **Verificación (spec-verifier):** 4 CUMPLE · 1 PARCIAL. El parcial (C4) se corrigió y se probó después, sin segunda vuelta («autoverificado»).
- **Commits:** PR 6

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | El agente solo lee lo posterior al reinicio | CUMPLE | e2e `inbox-reset-context` |
| C2 | Los mensajes siguen en la bandeja, con nota interna | CUMPLE | e2e `inbox-reset-context` |
| C3 | Otra empresa 404; chat de otra persona 409 | CUMPLE | e2e `inbox-reset-context` |
| C4 | Reiniciar todos: solo supervisores y solo su empresa | CUMPLE (autoverificado) | e2e con MARKETING y con un rol propio: 403 |
| C5 | Confirmación, avisos y fecha del reinicio | CUMPLE | `conversation-panel.spec.ts` |

## Qué se implementó

- Botón por chat en «Atención» y opción para todos en el menú de la bandeja.
- `PATCH /conversations/:id/reset-context` y `POST /conversations/agent/reset-context`.
- Campo opcional `agentContextFrom`; sin migración.

## Corregido tras la verificación

- Un rol propio con acceso a la bandeja podía reiniciar todos los chats por API.
- La opción del menú ahora dice que afecta a todos los chats.

## Pruebas

2026-12-30:

- e2e de API de la historia: 3 de 3; papelera: 9 de 9
- Unitarias del backend: 2296 de 2300 en paralelo; las 4 restantes (lectura de PDF) fallaron por lanzar `jest` sin la opción de `npm test` y pasan con ella
- Unitarias del frontend: 1329 de 1330; la restante (`pricing.spec.ts`, sin relación) agotó una espera y pasa sola
- `npm run build` de ambos: correcto

## Pendientes, riesgos y notas

- La opción «todos» no tiene prueba de interfaz.
- Otras sesiones abiertas no ven la fecha tras reiniciar todos hasta recargar.
- `agent/catch-up` (anterior a esta historia) sigue abierto a roles propios con acceso a la bandeja.
