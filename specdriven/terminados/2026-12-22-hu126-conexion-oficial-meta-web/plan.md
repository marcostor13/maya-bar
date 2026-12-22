# HU126 — Plan

- **Datos:** `frontend/src/app/pages/content/data/integraciones.ts` tiene `META_PERMISSIONS` (fuente única) y 3 páginas de tipo `funcion`. Se registran en `content.data.ts` y `content.slugs.ts`, y entran solas en las rutas, el prerender, el sitemap, `llms-full.txt` y `meta-tracking`.
- **Enlaces:** `content.links.ts` (pie) y los `related` de crm-whatsapp y bandeja-unificada.
- **Glosario:** dos términos nuevos (Tech Provider y WhatsApp Web).
- **Landing:** `landing.ts` (enlace en el hero, `OFFICIAL_FEATURES` y `KNOWS_ABOUT`) y `landing.data.ts` (pregunta frecuente).
- **`frontend/public/llms.txt`:** sección nueva y Messenger.
- **Backend:** `backend/src/seo/geo-questions.ts`, con q31–q34.
- **Pruebas:** `integraciones.spec.ts` (nuevo), `landing.spec.ts` y `seo-analysis.spec.ts`.
