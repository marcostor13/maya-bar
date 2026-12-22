# Contenido automático diario: blog y redes de Maya CRM

Fecha: 2026-12-22. Objetivo: cada día, sin intervención, Maya genera una pieza de contenido, la publica en el blog y la adapta y publica en LinkedIn, Facebook, Instagram, TikTok y YouTube. Después mide qué funcionó y lo usa para planificar.

## 1. Qué ya existe y se reutiliza

| Pieza | Dónde | Uso en el plan |
|---|---|---|
| Cron diario con reclamo del día (sin corridas dobles) | `backend/src/seo/seo.service.ts` (`@Cron`, timezone Lima) | El mismo patrón para el piloto automático |
| Guías generadas con IA y publicadas con SSR, sitemap, RSS, `llms.txt` e IndexNow | `backend/src/seo/seo-drafts.*` y `guide-writer` (Claude `claude-opus-5-5`) | El blog diario es una guía publicada automáticamente en vez de un borrador semanal |
| Datos verificados del producto (precios, límites, tarifas de Meta) | `frontend/src/app/pages/content/facts.ts` y el catálogo generado | Fuente única para que la IA no invente precios |
| Carruseles con la marca y verticales con ffmpeg | `docs/redes/2026-12-09-campana/` (`generar-shorts.mjs`) | Base de las plantillas de imagen y video |
| ffmpeg en la imagen del backend | `backend/Dockerfile` | Render de video en el servidor |
| Links cortos con seguimiento | `backend/src/links` | Cada publicación lleva su link para medir clics → leads |
| Credenciales cifradas en Mongo | Patrón de `gscCredentials` | Tokens de cada red |
| IA en «auto» con Claude primero y respaldo | `backend/src/ai/ai.service.ts` | Generación de textos |

## 2. Lo que bloquea publicar solo en cada red (hay que resolverlo primero)

Publicar en las cuentas propias de Maya es distinto de publicar en cuentas de clientes. Para las propias, casi siempre basta el **acceso estándar** de cada API. Lo que traba es la **revisión o auditoría** para que el contenido salga en público.

| Red | API | Qué hace falta | Mientras tanto |
|---|---|---|---|
| Facebook (Página Maya CRM) | Graph API `/{page}/feed` y `/photos` | `pages_manage_posts` + `pages_read_engagement` en la app. Con acceso estándar alcanza, porque la Página es nuestra y el usuario tiene rol en la app. Token de Página de larga duración. | — |
| Instagram `@mayacrmperu` | Content Publishing API (imagen, carrusel, reel) | `instagram_business_content_publish`, acceso estándar (cuenta propia) | — |
| LinkedIn (página Maya CRM) | Posts API con `w_organization_social` | App en LinkedIn Developers + **aprobación de Community Management API** (revisión de LinkedIn, días a semanas) | Publicar como perfil personal con `w_member_social` (autoservicio) o dejar el post listo para pegar |
| TikTok `@mayacrmperu` | Content Posting API | App en TikTok for Developers + **auditoría**. Sin ella, todo lo publicado queda privado (`SELF_ONLY`). | Subir como borrador a la bandeja de TikTok y publicarlo a mano con un toque |
| YouTube `@mayacrm` (Shorts) | Data API v3 `videos.insert` en el proyecto `maya-agent` | OAuth del canal correcto (no el personal), **auditoría de la API** (sin ella los videos quedan privados y bloqueados) y canal verificado por teléfono | Subir privado y pasarlo a público a mano |
| Blog `mayacrm.site/guias` | Propia | Nada | — |

**Alternativa a las auditorías:** un agregador que ya las tiene (Ayrshare, Zernio u otro similar). Cuesta unos US$ 30 a 100 al mes y publica en todas las redes desde ya. Recomendación: Meta, Instagram y el blog directo (gratis y ya posible), y el agregador solo para LinkedIn, TikTok y YouTube mientras salen las auditorías, o de forma permanente si el costo compensa el tiempo.

## 3. Cómo funciona cada día

```
05:00  Planificador   elige el tema del día del calendario semanal
06:00  Generador      artículo del blog + derivados por red + imágenes + video
06:30  Control        verificación de datos, reglas de marca, duplicados, puntaje
07:00  Aviso          WhatsApp al admin con vista previa y enlace a /admin/contenido
12:00  Publicador     blog → Facebook/Instagram → LinkedIn → TikTok/YouTube (horarios por red)
+24 h  Métricas       alcance, interacción, clics del link corto, leads atribuidos
Dom.   Planificador   arma la semana siguiente con lo que funcionó
```

### 3.1 Planificador (semanal, domingo)

- **Pilares de contenido**, rotando: consejos de venta por WhatsApp, casos por industria (academias, clínicas, inmobiliarias, tiendas), función de Maya del día, costos y reglas de Meta, comparativas, novedades del producto (sale de los commits y de los cierres de `specdriven/terminados`).
- **Señales:** consultas de Search Console con impresiones y pocos clics, preguntas GEO donde no nos citan, publicaciones con mejores resultados de la semana anterior y temas ya cubiertos (para no repetir).
- **Salida:** 7 temas en `content_calendar`, editables en el panel.

### 3.2 Generador (diario)

Una pieza principal y sus derivados, todo con el mismo mensaje.

| Formato | Contenido | Cómo se genera |
|---|---|---|
| Artículo de blog | 900 a 1.400 palabras, respuesta directa arriba, preguntas frecuentes y JSON-LD; enlaza 3 páginas internas | Claude (`guide-writer` ampliado) |
| LinkedIn | 1.200 a 1.800 caracteres, tono profesional, link al artículo | Claude |
| Facebook | 400 a 800 caracteres + carrusel o imagen | Claude |
| Instagram | Carrusel de 5 a 7 láminas + texto con hashtags (máximo 2.200 caracteres) | Claude para el texto; **plantillas HTML de la marca → PNG** para las láminas |
| Reel / TikTok / Short | Vertical de 20 a 40 s: láminas animadas + subtítulos + voz | ffmpeg (ya en el backend) + voz por TTS (opcional) |

Las imágenes salen de plantillas propias (colores, tipografía y logo de Maya) y no de un generador de imágenes. Así se leen bien, son consistentes y no inventan texto. Un generador de imágenes queda solo para fotos de fondo, si se quiere.

### 3.3 Control de calidad (antes de publicar)

Si falla cualquier control, la pieza queda en borrador y se avisa. No se publica.

1. **Datos:** precios, límites y tarifas se comparan con el catálogo generado. Un número que no coincide bloquea la publicación.
2. **Reglas de marca de Meta:** frases prohibidas («Meta Partner», «socio oficial», «certificado por Meta») y funciones no aprobadas (comentarios, Lead Ads). La lista sale de `docs/plan-permisos-meta-web.md`.
3. **Límites de cada red:** caracteres, número de hashtags, duración del video y tamaño de imagen.
4. **Duplicados:** similitud con lo publicado en los últimos 90 días.
5. **Puntaje:** una segunda llamada a la IA evalúa claridad, gancho y llamado a la acción de 1 a 10. Por debajo de 7, se regenera una vez; si vuelve a fallar, queda en borrador.

### 3.4 Aprobación: dos modos en `/admin/contenido`

- **Con revisión** (recomendado las primeras 2 semanas): se publica a las 12:00 solo si el admin aprobó. Si no aprobó, queda en borrador.
- **Automático:** se publica a las 12:00 salvo que el admin la rechace antes. El aviso por WhatsApp a las 07:00 da 5 horas para frenar.

### 3.5 Publicador

- **Un adaptador por red** (`blog`, `facebook`, `instagram`, `linkedin`, `tiktok`, `youtube` y `aggregator`) con la misma interfaz: `publish(pieza) → { url, externalId }`.
- **Horarios por red,** configurables: LinkedIn a las 08:30, Facebook e Instagram a las 12:00, TikTok y YouTube a las 19:00. Por defecto son horas de Lima de lunes a viernes; el sábado solo blog e Instagram y el domingo nada.
- **Reintentos:** 3 con espera creciente. Un token vencido avisa al admin y no reintenta.
- **Registro:** por cada red se guarda estado, URL, id externo y error. Una red caída no frena a las demás.
- **Orden:** primero el blog, para que los demás enlacen a una URL que ya existe. Cada red lleva un link corto propio para saber de dónde vino el clic.

### 3.6 Métricas y aprendizaje

- **Cada día, de las publicaciones de las últimas 72 h:**
  - alcance e interacción de cada red: Insights de Meta, analítica de LinkedIn y de YouTube, TikTok si la API lo permite;
  - clics del link corto;
  - leads con ese origen en el CRM.
- **Panel:** tabla por pieza y por red, y ranking de pilares.
- **El planificador de la semana siguiente** pesa los temas según los leads y los clics, no según los «me gusta».

## 4. Arquitectura

**Módulo nuevo `backend/src/content-autopilot`**, en el mismo backend y la misma base que el monitor SEO:

**Colecciones:**

| Colección | Qué guarda |
|---|---|
| `content_config` | modo, horarios, pilares, tokens cifrados por red, redes activas |
| `content_calendar` | tema, pilar, fecha |
| `content_pieces` | artículo, derivados, assets, puntajes, estado |
| `content_posts` | red, estado, url, externalId, error, métricas |

**Crons:** domingo a las 05:00 (plan), 05:00 diario (tema), 06:00 (generar), 07:00 (aviso) y uno cada 15 minutos que publica lo que ya está en hora.
- Se activa solo en producción o con `CONTENT_AUTOPILOT_ENABLED=true`, como el monitor SEO.
- Reclama el día con el mismo patrón, `timestamps: false`.

**Render de imágenes y video:**
- Láminas: HTML a PNG con satori + resvg, ligero y sin navegador.
- Video: ffmpeg.
- Los archivos van al almacenamiento que ya usa `upload/`, con URL pública. Instagram y TikTok bajan los archivos desde una URL.

**Frontend `/admin/contenido`,** solo superadmin:
- calendario;
- vista previa por red, cómo se verá en cada una;
- aprobar, rechazar o editar;
- estado de publicación;
- métricas;
- configuración y conexión de cada red.

**Costo estimado de IA:** artículo + derivados + evaluación con Claude ≈ US$ 0,50 a 1,50 al día, es decir US$ 15 a 45 al mes. La voz por TTS, opcional, suma menos de US$ 5 al mes.

## 5. Fases (proceso specdriven)

| HU | Fase | Resultado | Depende del usuario |
|---|---|---|---|
| HU130 | Núcleo: config, calendario, generador del artículo + derivados de texto, controles 1 a 5, panel con vista previa y aprobación | Cada día hay un paquete listo para revisar; el blog se publica solo | No |
| HU131 | Plantillas de marca → láminas PNG y video vertical con ffmpeg | Carrusel y reel automáticos | No |
| HU132 | Publicador Meta: Página de Facebook + Instagram (imagen, carrusel, reel) | Facebook e Instagram en piloto automático | Agregar `pages_manage_posts`, `pages_read_engagement` e `instagram_business_content_publish` a la app y conectar la Página y la cuenta |
| HU133 | Publicador LinkedIn | LinkedIn automático | Crear la app de LinkedIn y pedir Community Management API (o aceptar el perfil personal mientras tanto) |
| HU134 | Publicador TikTok + YouTube Shorts | Video en las dos redes | Apps, auditorías y verificación del canal de YouTube (o agregador) |
| HU135 | Métricas y aprendizaje: Insights, links cortos, leads, ranking y planificador que aprende | El contenido mejora con datos | Nada nuevo |

Orden recomendado: HU130 → HU131 → HU132 (con eso ya corren blog, Facebook e Instagram) → HU135 → HU133 y HU134 cuando lleguen las aprobaciones. Mientras tanto, LinkedIn, TikTok y YouTube reciben el paquete listo en el panel, o salen por el agregador si se contrata.

## 6. Riesgos y cómo se cubren

- **La IA inventa datos:** el control de datos contra el catálogo y la lista de frases prohibidas.
- **Contenido repetitivo o genérico:** rotación de pilares, detector de duplicados, temas que salen de Search Console y GEO, y casos reales del producto.
- **Penalización por spam o publicación excesiva:** una pieza al día por red, horarios humanos y nada en domingo.
- **Token vencido o red caída:** aviso inmediato. Las demás redes siguen.
- **Publicar en una cuenta equivocada** (por ejemplo, el canal personal de YouTube): el adaptador valida el id de cuenta o canal guardado antes de cada publicación (`UCa9OOjh50eWNtyVSe7F3_8Q` para YouTube).
- **Costos de IA fuera de control:** tope diario de tokens en la config y registro en `ai-cost`.
