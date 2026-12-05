# HU104 — Guía semanal en borrador con aprobación · Cierre

- **Cerrada:** 2026-12-04
- **Estado:** Terminada
- **Verificación (spec-verifier):** 8 CUMPLE; hallazgos medios corregidos después (ver notas)
- **Commits:** sin commit

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Un borrador por semana | CUMPLE | `seo-drafts.service.ts` `weekly()`; e2e |
| C2 | Brief con catálogo, sitemap y Search Console | CUMPLE | `generate()`, `productFacts()`; e2e |
| C3 | 429 al repetir, 403 si no es superadmin | CUMPLE | `seo-drafts.controller.ts`; e2e |
| C4 | No publica con [VERIFICAR] ni fuera de reglas | CUMPLE | `publishProblems`; `seo-drafts.spec.ts`; e2e |
| C5 | Publicada → API pública e IndexNow | CUMPLE | e2e |
| C6 | SSR: no publicada con noindex; sitemap intacto | CUMPLE | `frontend/src/server.ts`; prueba del servidor compilado |
| C7 | Descartada → 404 público | CUMPLE | e2e |
| C8 | Editor con aviso, confirmación y toasts | CUMPLE | `seo-drafts.ts`; `seo-admin.spec.ts` |

## Qué se implementó

- `SeoDraft` (`seo_drafts`), `GuideWriter` (Claude `claude-opus-5-5`, salida estructurada, effort medium, fallbacks), `SeoDraftsService` (cron lunes 8:00 Lima, manual cada 10 min, publicar/despublicar/recuperar, aviso por correo también si falla).
- Endpoints `admin/seo/drafts` (superadmin) y `public/seo/guides` (solo publicadas).
- Pestaña "Guías en borrador" en `/admin/seo` con editor en `app-form-page`.
- Ruta `/guias/:slug` pintada en el servidor (`guideResolver`, `RenderMode.Server`); guías publicadas en sitemap, RSS, `llms.txt` y `llms-full.txt` con caché de 5 min.

## Lo que tiene que hacer el usuario

- Cada lunes, revisar la guía en `/admin/seo → Guías en borrador`, corregir los [VERIFICAR] y publicar o descartar.

## Pruebas

- `backend npx jest src/seo` → 10/10; `npm run test:e2e -- seo.e2e` → 4/4
- `frontend ng test` → 1108/1108; `npm run build` OK
- Servidor compilado (verificador, con backend simulado): guía publicada sin noindex y en sitemap/RSS/llms; no publicada con noindex.

## Pendientes, riesgos y notas

- Corregido tras el verificador: despublicar desde la interfaz, no publicar si el sitemap no se puede leer, reintento inmediato tras un fallo al redactar, contadores alineados con las reglas (70 / 50–170), unitarias de las reglas.
- No verificado que el SSR pinte el contenido: el resolver usa `environment.apiUrl` (API pública) y `server.ts` usa `BACKEND_URL`; en producción apuntan al mismo backend. Comprobarlo con la primera guía publicada.
- Las guías dinámicas no aparecen en `/blog` ni `/recursos` (prerenderizadas) ni como "relacionadas" de otras guías dinámicas.
- Una guía inexistente responde 200 vacía con noindex (no 404).
- Hasta 5 minutos de desfase entre publicar/despublicar y el sitemap o el noindex.
