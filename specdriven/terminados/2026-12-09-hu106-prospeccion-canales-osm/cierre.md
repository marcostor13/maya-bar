# HU106 — Prospección por canal, con OpenStreetMap y zona en el mapa · Cierre

- **Cerrada:** 2026-12-09
- **Estado:** Terminada
- **Verificación (spec-verifier):** 1 vuelta: 7 CUMPLE y 2 PARCIAL (C7, C9), con 5 hallazgos medios.
  - Corregidos después, sin 2.ª vuelta: los 5 medios y los bajos 7 y 11 (detalle abajo).
  - C9 pasó a tener prueba de componente (`prospecting.spec.ts`); C7 y C5 se comprobaron en producción (ver "Pruebas").

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Solo entran etiquetas OSM válidas | CUMPLE | `prospecting-osm.ts` (`validOsmTags`); `prospecting-osm.spec.ts` |
| C2 | Elemento OSM a candidato con contacto | CUMPLE | `parseOsmElements`; `prospecting-osm.spec.ts` |
| C3 | Detección de canales | CUMPLE | `prospecting-channels.ts`; `prospecting-channels.spec.ts` |
| C4 | Con `channels: ['email']` solo se guarda con correo | CUMPLE | `prospecting-research.service.spec.ts` |
| C5 | Sin keys y con zona usa Overpass y guarda `source: 'osm'` | CUMPLE | unitaria + Overpass real con el código compilado (60 negocios en Miraflores a 3 km, 120 en Lima a 20 km). La búsqueda completa en producción no se pudo terminar: la IA de la cuenta no tiene saldo |
| C6 | Indicaciones en el prompt | CUMPLE | `prospecting-research.service.spec.ts` |
| C7 | `GET /prospecting/geocode` devuelve lugares | CUMPLE | unitarias + llamada real en producción |
| C8 | Filtro por canal | CUMPLE | `prospecting.service.spec.ts`; el valor se valida contra la lista de canales |
| C9 | Formulario con canales, fuente, zona con radio e indicaciones | CUMPLE | `prospecting.spec.ts`, `prospect-zone-picker.spec.ts` |

## Qué se implementó

- **Fuente OpenStreetMap** (`backend/src/prospecting/prospecting-osm.ts`): geocodificación con Nominatim y búsqueda con Overpass (3 espejos, User-Agent propio, radio hasta 50 km). Las etiquetas que propone la IA pasan por una expresión regular antes de entrar en la consulta.
- **Canales** (`prospecting-channels.ts`): correo, WhatsApp, Instagram y teléfono. WhatsApp sale de un enlace `wa.me`, de OSM o de un móvil peruano; sin prefijo +51 solo se infiere si la zona está en Perú.
- **Búsqueda**: fuente pedida o la mejor disponible (Places → Serper → OSM), zona con sesgo en Places, lectura de la web de cada candidata en lotes de 6 y filtro por los canales pedidos. Las indicaciones del usuario van al plan y a la puntuación.
- **API**: `GET /prospecting/geocode?q=`, filtro `channel` en `GET /prospecting/prospects`.
- **Interfaz**: selector de zona (`prospect-zone-picker.ts`), casillas de canales, fuente e indicaciones; chips y filtro de canal; WhatsApp (rotulado "probable") e Instagram en la ficha.

## Correcciones tras la verificación

- **Consulta a Overpass (hallada al probar contra el servicio real, tras el primer despliegue):** el círculo (`around`) con filtro de nombre agotaba el tiempo en todos los servidores públicos. Ahora se consulta por caja, el círculo y el nombre se filtran en nuestro lado, hay 5 servidores de respaldo y un 200 con aviso de tiempo agotado pasa al siguiente. Se priorizan los negocios con datos de contacto.
- Elegir OpenStreetMap o Google Places a propósito ya no cae en silencio a otra fuente ni a empresas propuestas por la IA: la búsqueda falla con el motivo.
- WhatsApp inferido: rótulo "probable" en la ficha y sin falsos positivos fuera de Perú.
- Editar el teléfono a mano recalcula y guarda el WhatsApp probable.
- `?q=` y `?channel=` repetidos ya no provocan un 500.
- `docs/prospeccion.md` actualizado.

## Pendientes técnicos (no bloquean)

- `GET /prospecting/geocode` no tiene límite de frecuencia ni caché; Nominatim público pide 1 consulta por segundo.
- Serper no usa el radio elegido; solo el texto de la zona.
- La zona se elige por texto, lista y radio: el mapa es una vista previa, no se puede mover el punto (declarado fuera de alcance en la spec).
- "Contacto directo" es solo teléfono, no dirección.
- Sin e2e de API ni de navegador para geocode, canales u OSM.
- Falta ver una búsqueda con OpenStreetMap completa en producción cuando la cuenta tenga saldo de IA.

## Pruebas

Ver el cierre de HU108 (las tres historias se verificaron juntas).
