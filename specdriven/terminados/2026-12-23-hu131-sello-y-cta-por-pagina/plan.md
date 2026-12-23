# HU131 — Plan

## Estado actual

- `frontend/src/app/pages/public-quote/public-quote.ts`: cotización pública, sin marca de Maya.
- `frontend/src/app/pages/public-event/public-event.ts`: evento público (fondo negro), sin marca.
- `frontend/src/app/pages/content/content-page.ts:111` y `calculator.ts`: botón con texto fijo
  «Hola, quiero ver una demo de Maya CRM».
- UTMs del primer contacto ya se guardan al comprar (`TenantAcquisition`, `meta-tracking.service.ts`).

## Diseño

- `shared/made-with.ts`: `MadeWithComponent` (`source` = `cotizacion` | `evento`, `dark`
  opcional) + función pura `madeWithUrl(siteUrl, source)`.
- `pages/content/wa-link.ts`: `waDemoUrl(number, context?)` arma `https://wa.me/<n>?text=…`
  con `encodeURIComponent`. Sin contexto devuelve el mensaje genérico actual.
- Uso: `content-page.ts` (contexto = `page.h1`), `calculator.ts` (contexto = nombre de la
  calculadora), cotización y evento (sello al final).

## Seguridad y privacidad

El sello no incluye identificadores; solo UTMs fijas. Enlace externo con `noopener`.

## Pruebas

Unitarias Vitest: `made-with.spec.ts`, `wa-link.spec.ts`, caso nuevo en `public-quote.spec.ts`.
Build de frontend con prerender.

## Fases

Una sola fase, desplegable.
