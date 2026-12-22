# HU130 — Contenido automático diario · Plan

## Estado actual

- `backend/src/seo/` (HU103/HU104):
  - `GuideWriter` redacta guías con Claude;
  - `SeoDraftsService` las guarda en `seo_drafts` y las publica con SSR, sitemap, `llms.txt` e IndexNow;
  - cron semanal.
- `backend/src/upload/upload.service.ts`: `uploadBuffer` sube a S3 con URL pública.
- `backend/Dockerfile`: ffmpeg ya instalado en la imagen de producción.
- `backend/src/shared/secret-box.ts`: cifrado AES-GCM de credenciales.
- `backend/src/tenants/tenant.schema.ts`: `acquisition.utmSource/utmCampaign` del primer toque (HU84).

## Diseño

### Datos (módulo nuevo `backend/src/content-autopilot/`)

| Colección | Qué guarda |
|---|---|
| `content_config` (una) | encendido, modo, días, redes del sábado, pilares, redes (hora, cuenta, secreto cifrado, modo TikTok, privacidad, reel, error de credenciales), correo, tope de IA y su contador |
| `content_topics` | tema por día (`day` único, pilar, tema, enfoque, keyword, origen `plan` o `manual`) |
| `content_pieces` | pieza por día (`day` único): estado, guía (`draftId`, `slug`, `title`), textos, assets, puntaje, problemas, publicaciones por red (estado, hora, intentos, url, id, error, métricas) |

### Componentes

| Archivo | Qué hace |
|---|---|
| `content-writer.ts` | Claude `claude-opus-5-5` con salida estructurada: `planWeek`, `derive` y `score` |
| `quality.ts` | Controles puros (R5) |
| `render.ts` | satori + resvg → PNG; ffmpeg → JPEG y MP4 con fundido y audio mudo |
| `publishers.ts` | Facebook (fotos sin publicar + `attached_media`), Instagram (carrusel, reel opcional, espera `FINISHED`), LinkedIn (Posts API con commentary escapado y artículo), TikTok (renueva el token, `FILE_UPLOAD` de un trozo, directo o a la bandeja), YouTube (renueva el token, comprueba el canal, subida reanudable). Métricas por red. `AuthError` separa credenciales de errores pasajeros. |
| `autopilot.service.ts` | Crons (domingo 5:00, 6:00, cada 15 min, 4:00), generación con reclamo atómico, revisión, publicación con reclamo por red, reintentos, métricas, ranking |
| `autopilot.controller.ts` | `/admin/content/*`, solo superadmin, DTO validados |

Cambios en SEO:
- `GuideBrief.topic`;
- `SeoDraftsService.generate({topic, notify})`;
- `existingPaths` y `recentQueries` públicos;
- se exporta `SeoDraftsService`.

### Frontend

`pages/admin/content-autopilot.ts`, con las pestañas Piezas, Calendario, Redes, Resultados y Configuración. Ruta `admin/contenido` y entrada de menú «Contenido automático».

## Seguridad

- Endpoints solo para `SUPERADMIN`.
- Secretos cifrados que nunca vuelven al navegador.
- El JSON de secretos se valida.
- YouTube comprueba el canal antes de subir.
- El texto del correo se escapa.

## Observabilidad

- Logs `[contenido]`.
- Correo:
  - al generar (lista, en revisión o fallida);
  - al fallar una red (credenciales o 3 intentos);
  - al fallar el plan semanal.

## Riesgos

- Las APIs de LinkedIn, TikTok y YouTube necesitan revisiones o auditorías del usuario. Mientras tanto, esas redes quedan «sin conectar» y se publica a mano.
- `LINKEDIN_API_VERSION` puede quedar vieja: es configurable por entorno.
- Si el proceso se cae a mitad de una publicación, esta queda en `publishing`; se reintenta a mano desde el panel.

## Pruebas

| Prueba | Qué cubre |
|---|---|
| `quality.spec.ts`, `publishers.spec.ts` | Pruebas puras y `fetch` simulado |
| `render.spec.ts` | Render real, y ffmpeg si está instalado |
| `autopilot.service.spec.ts` | Mongo en memoria, render simulado |
| `content-autopilot.spec.ts` | Vitest del panel |

## Fases

Una sola entrega: el piloto viene apagado, así que desplegarlo no cambia nada hasta encenderlo.
