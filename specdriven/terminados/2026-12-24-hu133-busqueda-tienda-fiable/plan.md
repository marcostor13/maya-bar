# HU133 — El agente encuentra los productos de la tienda · Plan técnico

## Estado actual

`ai-agents/store/woo-store.service.ts` busca la frase literal (`?search=`), con 4 s de límite. `ai-agents.service.ts` acorta los enlaces.

## Diseño

- **Datos:** `store_products` (`{base, productId}` único) y `store_catalogs` (`base` único: estado, última lectura, error, bloqueo). Se comparten por tienda: solo guardan datos públicos.
- **Servicio:** `store/store-catalog.service.ts` (lectura por páginas, índice en memoria, búsqueda por palabras con peso según rareza, confirmación por ids) y `store/product-search.ts` (funciones puras).
- **Herramientas:** `StoreToolSession` busca en el catálogo y precarga los productos cuyos enlaces vienen en el mensaje.
- **Integración:** API pública de la tienda, 8 s por intento, un reintento y dos consultas simultáneas por tienda.

## Seguridad

`normalizeStoreUrl` + `assertPublicHost` antes de leer. Sin credenciales ni datos personales.

## Observabilidad

Log de cada lectura (productos y duración) y de cada fallo; el error queda en `store_catalogs`.

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Precio viejo | Siempre se confirma en vivo; si no se puede, se marca |
| Cargar la tienda del cliente | Lectura secuencial con pausa, cada 6 h, dos consultas como máximo |
| Confundir medicamentos parecidos | Tolerancia de una letra, solo con palabras inexistentes, y marcada como aproximada |

## Estrategia de pruebas

Unitarias de búsqueda y herramientas; Mongo en memoria para la lectura del catálogo; comprobación contra la tienda real.

## Fases

1. Todo en una entrega: sin copia, el agente sigue funcionando con la búsqueda en vivo.
