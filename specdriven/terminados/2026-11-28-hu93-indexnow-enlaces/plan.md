# HU93 — IndexNow y enlaces · Plan técnico

## Estado actual

Sitemap dinámico en `frontend/src/server.ts:210`; archivos estáticos desde
`frontend/public/` (express.static). La landing enlaza `/recursos` y las
funciones (`landing.ts:617`), no las guías.

## Diseño

- `frontend/public/<clave>.txt` (32 hex). Constante `INDEXNOW_KEY` en el script.
- `scripts/indexnow.mjs`: `fetch` del sitemap → extrae `<loc>` → valida host →
  POST JSON a `https://api.indexnow.org/indexnow`. `--dry-run` y URL por argumento.
- Landing: `content/content.latest.ts` con las 3 guías recientes (slug + título),
  verificada por prueba contra `blogPosts(CONTENT_PAGES)`.

## Seguridad

La clave solo prueba la propiedad del host ante IndexNow; no da acceso a nada.
El script rechaza URL de otros hosts.

## Observabilidad

El script imprime el código HTTP de IndexNow (200/202 ok; 403 clave no encontrada; 422 URL no válidas).

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| La lista de la landing queda vieja | Prueba que la compara con las 3 más recientes |

## Estrategia de pruebas

Unitaria de la landing; ejecución local del script en `--dry-run` y con URL ajena; build.

## Fases

1. Clave y script. 2. Landing. 3. Verificación y documento.
