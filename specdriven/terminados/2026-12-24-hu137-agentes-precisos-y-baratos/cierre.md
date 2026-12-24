# HU137 — Agentes más precisos y baratos · Cierre

- **Cerrada:** 2026-12-24
- **Estado:** Terminada
- **Verificación (spec-verifier):** 6 CUMPLE · 4 PARCIAL (2.ª vuelta) · C11 autoverificado; los parciales se corrigieron después, sin 3.ª vuelta

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Estado | Evidencia |
|---|---|---|
| C1–C4, C10 | CUMPLE | `backend/src/ai-agents/triage.ts`, `ai-agents.service.ts` y su spec |
| C5, C6 | CUMPLE con límites | `backend/src/ai-agents/answer-check.ts`, `answer-check.spec.ts` |
| C7 | CUMPLE | `ai-agents.service.spec.ts`; en voz, sin prueba propia |
| C8 | CUMPLE | `http-ai.provider.spec.ts`, `ai-cost.spec.ts` |
| C9 | CUMPLE | `store-catalog.service.spec.ts` |
| C11 | CUMPLE (autoverificado) | 22 casos con Haiku 5.5 y Sonnet 5.6: ningún precio o enlace sin respaldo |

## Qué se implementó

- Un modelo rápido clasifica cada mensaje; los productos nombrados se buscan antes de contestar.
- Lo sencillo lo responde Haiku 5.5; lo delicado o sin coincidencia exacta, el modelo del agente.
- Control de precios (con tienda) y enlaces (todos): una corrección y, si persiste, se quita la línea.
- Fecha, hora e inicio de conversación los pone el sistema, en chat y en voz.
- Caché de 1 h de la parte fija del prompt, con sus tokens y su costo registrados.
- Cambios recientes de la tienda cada 15 minutos.
- Interruptor «Ahorro inteligente» por agente.

## Límites conocidos

- El control puede marcar un total correcto sin desglose («3 y 2: S/ 103»): cuesta una llamada más y se pide mostrar los precios.
- Un enlace inventado escrito sin `https://` ni `www.` no se detecta, ni una afirmación falsa sin precio ni enlace.
- Una empresa sin créditos sigue gastando la clasificación, cuyo costo es mínimo.
