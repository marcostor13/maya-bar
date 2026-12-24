# HU133 — El agente encuentra los productos de la tienda

## Historia

**Como** empresa con tienda WooCommerce y agente de IA,
**quiero** que el agente encuentre un producto aunque el cliente lo escriba distinto o pegue su enlace,
**para** no perder ventas diciendo que no existe algo que sí vendo.

## Contexto

Reporte de un cliente (2026-12-23): el agente niega productos que están en su web y manda un enlace de Maya.
La búsqueda pública de WooCommerce solo encuentra la frase exacta (`OFF! Extra…` sí, `OFF Extra…` no, `repelentes` no)
y la tienda supera los 4 s con varias consultas a la vez. Los enlaces salían con el acortador de Maya.
