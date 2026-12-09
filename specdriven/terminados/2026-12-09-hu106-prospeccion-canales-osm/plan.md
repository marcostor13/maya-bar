# HU106 — Prospección por canal, con OpenStreetMap y zona en el mapa · Plan técnico

## Estado actual

- `backend/src/prospecting/prospecting-research.service.ts` (`runSearch`): solo
  Google Places o Serper; sin ninguna, la IA inventa candidatos. No guarda
  canales. `prospecting-sources.ts` ya extrae correos, teléfonos y redes de una
  web (`scrapeWebsite`), pero solo en la investigación.
- Frontend: formulario en `frontend/src/app/pages/prospecting/prospecting.ts`
  con zona como texto libre.

## Diseño

- **Datos**: `ProspectSearch` + `channels[]`, `instructions`, `source`
  (`auto|google_places|osm`), `geo {lat,lng,radiusKm,label}`. `Prospect` +
  `whatsapp`, `instagram`, `channels[]` (índice). Campos nuevos con valor por
  defecto: no hay migración.
- **Fuentes** (`prospecting-osm.ts`): `geocode` (Nominatim), `overpassSearch`
  (3 espejos de Overpass, consulta `nwr(around:…)[k=v][name]`),
  `validOsmTags`, `parseOsmElements`. `placesTextSearch` acepta `locationBias`.
- **Canales** (`prospecting-channels.ts`): `detectChannels`, `matchesChannels`,
  `whatsappFromPhone` (móvil PE), `whatsappFromLink`, `instagramUrl`.
- **Búsqueda**: fuente = pedida o mejor disponible; la IA devuelve `queries` y
  `osmTags`; tras puntuar se lee la web de cada candidata por lotes de 6 y se
  guardan las que tengan un canal pedido.
- **API**: `GET /prospecting/geocode?q=`; `channel` en `GET /prospects`;
  DTO de búsqueda con los campos nuevos.
- **Interfaz**: `prospect-zone-picker.ts` (texto → lugares → radio → vista
  previa OSM en iframe), casillas de canales, fuente, indicaciones; chips de
  canal en tablas y filtros.

## Seguridad

- Etiquetas OSM de la IA pasan por `validOsmTags` (regex) antes de la consulta:
  sin inyección en Overpass QL.
- La lectura de webs ya usa `assertPublicUrl` (anti-SSRF) de `scrapeWebsite`.
- `geocode` exige JWT + módulo `leads`; longitud mínima 3 y máxima 200.
- URL del iframe construida solo con números propios.

## Observabilidad

- `progress` de la búsqueda nombra cada paso; fallos de OSM en modo automático
  van al log y la búsqueda sigue con la IA; pedido a propósito, fallan con
  mensaje ("OpenStreetMap no respondió", "No se encontró la zona…").

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Overpass público saturado | 3 espejos y tiempo máximo; en `auto` cae a la IA |
| Leer muchas webs alarga la búsqueda | lotes de 6, tope de 150 candidatos, latido del candado del worker |
| WhatsApp inferido que no existe | se rotula "probable"; solo móviles PE o enlace wa.me |

## Estrategia de pruebas

- Unitarias: `prospecting-osm.spec.ts`, `prospecting-channels.spec.ts`,
  casos nuevos en `prospecting-research.service.spec.ts`,
  `prospecting.service.spec.ts`, `prospecting.controller.spec.ts`.
- Frontend: `prospect-zone-picker.spec.ts`, `prospecting-api.service.spec.ts`.
- Manual: búsqueda real con OSM en producción.

## Fases

1. Backend (fuentes, canales, búsqueda, API). 2. Interfaz.

## ADRs

- No aplica: OSM se añade como fuente opcional, reversible.
