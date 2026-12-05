# HU104 · Plan

- Backend (`backend/src/seo/`):
  - `SeoDraft` en `seo.schemas.ts` (`seo_drafts`; `slug` único `guias/…`, `status`, `page` con la forma de `ContentPage`, `aiModel`).
  - `guide-writer.ts`: Claude `claude-opus-5-5`, effort medium, salida estructurada (JSON schema), fallbacks del servidor; rechaza `refusal` y `max_tokens`.
  - `seo-drafts.service.ts`: cron lunes 8:00, `generate` (sitemap + catálogo + GSC), `normalizePage`, `publishProblems`, publicar (IndexNow), descartar/recuperar, `published`/`publishedBySlug`.
  - `seo-drafts.controller.ts`: `admin/seo/drafts` (superadmin) y `public/seo/guides` (público).
- Frontend:
  - `pages/admin/seo-drafts.ts` (lista + editor en `app-form-page`), pestaña en `/admin/seo`.
  - Ruta `guias/:slug` con `guideResolver` (HttpBackend, sin interceptores) y `RenderMode.Server`; `ContentPageComponent` usa `data.page` si existe.
  - `server.ts`: guías publicadas con caché de 5 min en sitemap, RSS y `llms`; `/guias/:slug` sin `noindex` solo si está publicada.
- Pruebas: e2e HU104 en `test/seo.e2e-spec.ts` (redactor simulado); unitarias en `seo-admin.spec.ts`.
