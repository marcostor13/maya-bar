# HU133 — El agente encuentra los productos de la tienda · Cierre

- **Cerrada:** 2026-12-24
- **Estado:** Terminada
- **Verificación (spec-verifier):** 10 CUMPLE

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Estado | Evidencia |
|---|---|---|
| C1–C4, C10 | CUMPLE | `backend/src/store/product-search.ts`, `store-catalog.service.ts` y sus specs |
| C5, C6 | CUMPLE | `backend/src/ai-agents/store/store-tools.ts`, `chat-links.ts`, `ai-agents.service.spec.ts` |
| C7, C9 | CUMPLE | `store-catalog.service.spec.ts` (Mongo en memoria) |
| C8 | CUMPLE | `woo-store.service.spec.ts` |

## Qué se implementó

- Copia del catálogo público de cada tienda, renovada cada 6 h; precio y stock se confirman en la tienda.
- Búsqueda por palabras con tipo de coincidencia (exacta, parcial, aproximada, relacionada).
- Reconocimiento de enlaces pegados y enlaces directos, sin acortador.
- Máximo dos consultas a la vez por tienda. Si la tienda devuelve menos de la mitad del catálogo, no se borra la copia.

## Límites conocidos

- Si la copia no da nada, la búsqueda en vivo devuelve lo que responda WooCommerce, sin tipo de coincidencia.
