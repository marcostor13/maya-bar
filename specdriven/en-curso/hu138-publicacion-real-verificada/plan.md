# HU138 — Publicación real verificada · Plan técnico

## Estado actual

- `publishers.ts` publica en 5 redes; `publishTiktok` devuelve éxito al terminar de subir, antes de que TikTok procese.
- `publishTiktok` devuelve el refresh token nuevo solo si todo sale bien: si falla la subida, se pierde.
- `publishNow` exige pieza `approved`, pero `finishIfDone` la pasa a `done` aunque una red haya fallado: no se puede reintentar.
- El fallo del reel de Instagram se descarta en silencio.

## Diseño

- **Datos** (campos opcionales, sin migración): `ContentPost.verification {state, detail, checkedAt}`, `ContentPost.warning`, `ChannelSettings.check {state, missing[], notes[], at}`.
- **`verify.ts`** (funciones sin estado, como los publicadores): `checkConnection` y `verifyPost`.
  - Meta: `debug_token` (permisos), lectura de la cuenta, `content_publishing_limit`.
  - LinkedIn: `introspectToken` y lectura del post.
  - TikTok: `scope` del token, `creator_info/query` y `publish/status/fetch`.
  - YouTube: `scope` del token, canal propio y `videos?part=status`.
- **API** (superadmin): `POST admin/content/channels/:channel/check`, `POST admin/content/pieces/:id/verify`, `POST admin/content/ai-check`.
- **Proceso**: el cron de 15 min confirma lo pendiente; «Publicar ahora» confirma al terminar.
- **Interfaz**: botones en Redes, Piezas y Configuración; estado de confirmación por red.

## Seguridad

Solo lecturas, URLs fijas de cada red, secretos descifrados en memoria. Los mensajes de error de las redes se recortan y se oculta cualquier cadena larga (tokens).

## Observabilidad

Motivo por red en el panel; correo si una publicación se rechaza o no se confirma en 24 h.

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Reintentar duplica una publicación | Lo ambiguo queda «Sin confirmar» y no se reintenta. Un fallo por corte sí se puede reintentar: el panel pide revisar antes la red |
| Las respuestas reales difieren de las simuladas | C12 con una pieza real; el estado ambiguo no rompe nada |
| Los ids de TikTok exceden la precisión de JavaScript | Se leen del texto de la respuesta |

## Estrategia de pruebas

Unitarias de backend con `fetch` simulado y Mongo en memoria; unitarias de frontend; e2e de API para rutas protegidas.

## Fases

1. Todo en una entrega: datos → funciones → servicio → API → panel → documentación.
