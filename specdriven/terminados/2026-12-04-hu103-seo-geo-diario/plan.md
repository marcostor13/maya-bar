# HU103 · Plan técnico

## Diseño

**Módulo `backend/src/seo/`:**
- `seo.schemas.ts`: `SeoRun`, con un documento por día y `date` único, y `SeoConfig`, un único documento.
- `geo-questions.ts`: banco de 30 preguntas y lista de competidores.
- `seo-technical.ts`:
  - `analyzePage(url, status, html)`, una función pura;
  - `robotsBlocksAi(robots)`;
  - `parseSitemap(xml)`.
- `geo-analysis.ts`: `analyzeAnswer(text, urls)`, una función pura que devuelve mención, cita y competidores.
- `geo.client.ts`: Claude con el SDK oficial y OpenAI con el SDK `openai`. Se simulan en los e2e.
- `gsc.client.ts`: token JWT de la cuenta de servicio con `node:crypto` (RS256) y `searchAnalytics.query` por `fetch`.
- `seo.service.ts`:
  - `@Cron('0 7 * * *', { timeZone: 'America/Lima' })`;
  - `run(trigger)`: reclama el día con un upsert y `$setOnInsert`, y si otro proceso ya lo tiene, sale;
  - partes en serie, cada una con try/catch y su error guardado en la corrida;
  - `diffAlerts(prev, cur)`, una función pura;
  - envía el correo.
- `seo.controller.ts`:
  - `GET /admin/seo/runs?limit=30`;
  - `GET /admin/seo/runs/latest`;
  - `POST /admin/seo/run` (corrida manual con `force`, que reemplaza la del día);
  - `GET` y `PUT /admin/seo/config`;
  - todo solo para SUPERADMIN.

**Frontend:** `pages/admin/seo-admin.ts`, en la ruta `admin/seo` y en el menú del superadmin.

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Costo de la IA | Rotación de N preguntas por día (configurable) y `max_uses` 3 |
| Sitio caído en el momento del chequeo | Se registra como problema y se alerta |
| Doble ejecución con varias réplicas | Se reclama el día de forma atómica |

## Pruebas

- **Unitarias:** analizador técnico, GEO y alertas.
- **e2e** `test/seo.e2e-spec.ts`: `fetch` global simulado (sitemap y páginas), cliente GEO simulado y GSC simulado.
- **Frontend:** `seo-admin.spec.ts`.
