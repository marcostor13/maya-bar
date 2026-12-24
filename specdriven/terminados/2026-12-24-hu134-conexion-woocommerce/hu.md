# HU134 — Conectar WooCommerce desde Configuración

## Historia

**Como** dueño de una tienda WooCommerce (WordPress),
**quiero** conectarla desde Configuración aprobándolo en mi propio WordPress,
**para** que mi equipo vea los pedidos de cada contacto y el agente responda por el estado de un pedido.

## Contexto

WooCommerce ofrece una autorización oficial (`/wc-auth/v1/authorize`) que crea una clave de solo lectura sin copiarla a mano.
WordPress sin WooCommerce no expone productos ni pedidos: no aporta datos al CRM.
