# ADR 0008 — Los pedidos de la tienda se consultan al momento, no se copian

Fecha: 2026-12-23 · Estado: aceptada · Historia: HU134

## Contexto

Con la conexión a WooCommerce se pueden copiar los pedidos a Maya o consultarlos cuando alguien los pide.
Hay tiendas de farmacia: el detalle de un pedido revela datos de salud.

## Decisión

Maya guarda solo la conexión (claves de lectura cifradas) y consulta los pedidos cuando un usuario abre el bloque del contacto o un cliente pregunta por su pedido.
El catálogo público sí se copia, porque sin copia no se puede buscar por palabras.

## Consecuencias

- No hay datos de compras que proteger, sincronizar ni borrar en Maya.
- Si la tienda está caída, los pedidos no se ven.
- Segmentar campañas por compras o medir ventas de la tienda exigirá otra decisión.
