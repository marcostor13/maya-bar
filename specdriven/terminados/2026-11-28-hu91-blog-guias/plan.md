# HU91 — Blog con guías · Plan técnico

## Estado actual

- Contenido como datos: `frontend/src/app/pages/content/content.model.ts`,
  `data/guias.ts` (2 guías), plantilla `content-page.ts`, índice `resources.ts`.
- Sitemap y `llms.txt`: `content/seo-files.ts`, servidos en `frontend/src/server.ts:205`.
- Rutas: `app.routes.ts:118`, prerender `app.routes.server.ts`, lista `PRERENDERED` en `server.ts:227`.

## Diseño

- **Datos:** `ContentPage.published?`; guías nuevas en `data/guias.ts` y
  `data/guias-ventas.ts`; datos de la competencia en `facts.ts` (`COMPETITORS`,
  `COMPETITORS_REVIEWED`).
- **Rutas:** `/blog` (`blog.ts`) prerenderizada; `/blog/rss.xml` en `server.ts`
  con el mismo filtro de dominio que el sitemap.
- **SEO:** `buildRss` en `seo-files.ts`; `/blog` en `STATIC_PAGES`; JSON-LD
  `Blog`; `datePublished` en el artículo; `<link rel="alternate" type="application/rss+xml">`.
- **Interfaz:** tarjetas del blog con la clase `.card`; CTA con un tercer botón
  "Explora la demo".

## Seguridad

Contenido estático, sin entrada de usuario. El RSS escapa XML. Sin datos personales.

## Observabilidad

No aplica: páginas estáticas. La medición es Search Console y Bing (usuario).

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Datos de terceros que cambian (Meta, competidores) | Fecha de revisión visible y fuente enlazada |
| Contenido delgado | Mínimo de secciones, FAQ y relacionadas por prueba |

## Estrategia de pruebas

- Unitarias: `content.spec.ts` (estructura, RSS, sitemap, fechas, reglas de cobro de Meta del 1-oct-2026, demo, JSON-LD).
- Build de producción con prerender: comprobar el HTML de `/blog` y una guía.

## Fases

1. Modelo, guías y blog. 2. RSS, sitemap, enlaces. 3. Verificación.
