# HU154 — Qué anuncio trajo cada compra · Cierre

- **Cerrada:** 2027-01-02
- **Estado:** Terminada con pendientes del usuario
- **Verificación (spec-verifier):** 7 CUMPLE · 4 PARCIAL (C1, C7, C10, C11) · 1 NO VERIFICADO (usuario); una vuelta, hallazgos corregidos después y cubiertos con pruebas propias

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Estado | Evidencia |
|---|---|---|
| C1–C6 | CUMPLE (C1 autoverificado) | `backend/test/ad-origin.e2e-spec.ts`, `backend/src/shared/ad-link.spec.ts` |
| C7, C8 | CUMPLE (C7 autoverificado) | `backend/src/ai-agents/ai-agents.service.spec.ts` |
| C9 | CUMPLE | `backend/src/conversations/whatsapp-webhook.controller.spec.ts` |
| C10, C11 | CUMPLE (autoverificados) | `ad-origin.e2e-spec.ts`, `woo-connection.service.spec.ts` |
| C12 | NO VERIFICADO | Requiere un anuncio y una compra reales |

## Qué corrigió la verificación

- La compra podía avisarse dos veces a Meta (pedido de la tienda y oportunidad ganada) u omitirse si había dos pedidos del mismo monto.
- Un enlace entre comillas, en cursiva o junto a un emoji se rompía.
- Un anuncio antiguo podía pisar al nuevo si dos mensajes se procesaban a la vez.
- Dos tiendas de la misma empresa con el mismo número de pedido se mezclaban.

## Lo que tiene que hacer el usuario

1. Escribir al negocio desde un anuncio real, pedir el enlace de compra y comprobar que termina en `utm_content=` y el número del anuncio.
2. Si la tienda usa el link de varios productos, copiar de nuevo el snippet (Agentes IA, pestaña Tienda): el anterior no pasa `utm_content` a la tienda.
3. Para ver pedidos por anuncio, conectar WooCommerce en Configuración y tener activa la atribución de pedidos de WooCommerce.

## Pendientes, riesgos y notas

- No comprobado contra una tienda real: que su API entregue los metadatos `_wc_order_attribution_*`. Si no llegan, las columnas de tienda no aparecen; el resto funciona.
- Un reembolso parcial no reduce el monto.
- Si el equipo marca ganada otra compra distinta del mismo cliente a menos de 7 días de un pedido de la tienda, esa segunda no se avisa a Meta. Se prefiere omitir a contar dos veces. El reporte no cambia.
- La tienda se lee cada 30 minutos; la primera vez, los últimos 30 días.
