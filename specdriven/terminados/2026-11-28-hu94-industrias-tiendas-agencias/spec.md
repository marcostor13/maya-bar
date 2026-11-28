# HU94 — Tiendas online y agencias · Especificación

Historia: `backlog/hu94-industrias-tiendas-agencias.md` · Fecha: 2026-11-28 · Estado: aprobada

## Objetivo

Búsquedas como "chatbot whatsapp woocommerce" o "crm marca blanca agencias"
tienen intención de compra y poca competencia en español. Maya ya tiene las
funciones (herramientas de tienda del agente, HU72); falta la página.

## Alcance

- Incluye: `industrias/tiendas-online` y `industrias/agencias`, con la
  estructura de contenido, en sitemap, `llms.txt`, `/recursos`, prerender.
- **Fuera de alcance:** precio público del plan agencia (no existe: es a medida),
  integración con Shopify.

## Requisitos (EARS)

- **R1** — El sistema debe publicar las 2 páginas con respuesta primero, pasos,
  tabla, ≥ 4 preguntas y ≥ 3 relacionadas.
- **R2** — Las páginas solo deben afirmar funciones que existen en el código:
  herramientas de tienda (`backend/src/ai-agents/store/store-tools.ts`) y plan
  agencia con marca blanca y dominio (`tenant.schema.ts` `agency`, `whiteLabel`).
- **R3** — Si una función no existe (Shopify, precio del plan agencia), la página
  debe decirlo en vez de insinuarlo.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | Las 2 páginas pasan la prueba de estructura SEO/GEO y están en el sitemap | `content.spec.ts` |
| C2 | R2 | Cada función nombrada tiene su evidencia en el código | revisión del verificador |
| C3 | R3 | La FAQ de Shopify dice que hoy es solo WooCommerce; la de precio dice "a medida" | prueba unitaria |
| C4 | — | El HTML prerenderizado de ambas existe | build |

## Supuestos

- El precio de entrada citado es el del plan Inicia del catálogo.

## Preguntas abiertas

- Ninguna.
