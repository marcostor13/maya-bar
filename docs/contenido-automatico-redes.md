# Contenido automático: cómo conectar cada red

Panel: `https://mayacrm.site/admin/contenido`, solo para el superadmin.

En la pestaña **Redes**, cada red pide un id de cuenta y un JSON con sus secretos. Los secretos:
- se guardan cifrados;
- no se vuelven a mostrar;
- se reemplazan al pegar un JSON nuevo.

**Desconectar** los borra.

Mientras una red no esté conectada, sus textos quedan en la pieza del día con un botón **Copiar** para publicarlos a mano.

## Encenderlo

1. Pestaña **Configuración**: marca «Piloto automático encendido».
   - Empieza en modo **Con revisión**: solo se publica lo que apruebes.
   - Pasa a **Automático** cuando confíes en la calidad. En ese modo se publica salvo que lo rechaces antes de la hora.
2. Pestaña **Piezas**: «Generar la de hoy» crea una pieza de prueba al instante.
3. Cada mañana a las 6:00 (Lima) llega un correo con el resumen y el enlace al panel.

**Horarios:**
- El blog sale a las 08:00. Cada red tiene su hora en **Redes**.
- El sábado solo publican el blog e Instagram. El domingo no se publica nada.
- Las dos cosas se cambian en **Configuración**.

## Conectar (recomendado)

En **Redes**, cada tarjeta tiene **Conectar**: abre el inicio de sesión oficial de la red, autorizas y vuelves al panel con la cuenta conectada. Los tokens se guardan cifrados; nadie los copia.

- **Facebook e Instagram:** un solo «Conectar con Meta» conecta la Página (la que se llame Maya, o la ya elegida) y su Instagram. Usa la app Maya IA del servidor (`FACEBOOK_APP_ID`); hay que registrar `https://api.mayacrm.site/content-oauth/meta/callback` en «URI de redireccionamiento de OAuth válidos» del inicio de sesión con Facebook.
- **LinkedIn, TikTok y YouTube:** primero «App de …»: pega el id y el secreto de la app de esa red (se guardan cifrados) y registra en su consola la URL de redirección que muestra la tarjeta (`https://api.mayacrm.site/content-oauth/<red>/callback`). Luego «Conectar».
- LinkedIn: elige «Página de empresa» (necesita Community Management API) o «Mi perfil personal» (Share on LinkedIn, sin revisión).
- YouTube: en el selector de Google elige el canal **Maya CRM** (`@mayacrm`), no el personal.

Lo de abajo es el camino manual («Avanzado: id y secretos a mano»), por si una red falla.

## Comprobar que todo publica de verdad (HU138)

Ninguna de estas comprobaciones publica nada.

1. **Configuración → «Comprobar clave de Claude».** Si la rechaza, genera otra y cámbiala en Coolify (`CLAUDE_API_KEY`).
2. **Redes → «Comprobar conexión»** en cada red conectada. Dice «Lista para publicar» o qué permiso, cuenta o aprobación falta. Las redes sin conectar muestran lo que necesitan.
3. **La primera pieza real:** genera una, revísala, apruébala y pulsa «Publicar ahora lo pendiente».
   Esto sí publica en todas las redes encendidas: apaga antes, en **Redes**, las que no quieras probar.
4. Junto a cada red aparece si la publicación salió:

| Estado | Qué significa | Qué hacer |
|---|---|---|
| Confirmada | La red dice que está publicada | Nada |
| Por confirmar | La red todavía la procesa; se revisa cada 15 minutos | Esperar |
| Falta un paso | Existe, pero no es pública (borrador de TikTok, YouTube privado) | Lo dice al lado. Se vuelve a revisar solo durante 24 horas; después, con «Confirmar publicación» |
| Sin confirmar | La red no deja leerla, o pasaron 24 horas | Abrir el enlace y mirar |
| Falló | La red la rechazó o no respondió en 3 intentos; llega un correo con el motivo | Mirar en la red que no haya salido, corregir y pulsar «Reintentar» |

«Reintentar» publica solo en esa red. LinkedIn como perfil personal siempre queda «Sin confirmar»: ese permiso no deja leer publicaciones.

## Facebook (Página Maya CRM)

1. En la app de Meta **Maya IA** (`985986576689480`) agrega los permisos `pages_manage_posts` y `pages_read_engagement`.
   - Para la Página propia alcanza el acceso estándar, porque tienes rol en la app. No hace falta revisión.
2. En el [Explorador de la Graph API](https://developers.facebook.com/tools/explorer/):
   1. Elige la app Maya IA.
   2. Pide esos permisos más `pages_show_list`.
   3. Genera un token de usuario.
3. Pásalo a larga duración con el [Depurador de tokens](https://developers.facebook.com/tools/debug/accesstoken/) → «Extender token de acceso».
4. Con ese token, llama `GET /me/accounts`. El `access_token` de la Página Maya CRM es el token de Página, que no vence mientras no cambies la contraseña ni quites permisos.
5. En el panel:
   - **Id:** el `id` de la Página.
   - **Secretos:** `{"token": "<token de Página>"}`

## Instagram (`@mayacrmperu`)

1. Agrega `instagram_basic` e `instagram_content_publish` a la app. También alcanza el acceso estándar para la cuenta propia.
2. Con el token de Página del paso anterior, `GET /<id-de-la-página>?fields=instagram_business_account` da el id de la cuenta de Instagram.
3. En el panel:
   - **Id:** ese id.
   - **Secretos:** `{"token": "<el mismo token de Página>"}`
   - También sirve un token de Instagram Login; los que empiezan con `IG` se mandan a graph.instagram.com.
4. Opcional: «Publicar también el video como reel».

## LinkedIn (página Maya CRM)

1. En [LinkedIn Developers](https://www.linkedin.com/developers/apps) crea una app asociada a la página Maya CRM.
2. Para publicar como **empresa**, pide el producto **Community Management API**. LinkedIn lo revisa y tarda de días a semanas. Da el permiso `w_organization_social` y, para métricas, `r_organization_social`.
3. **Mientras tanto**, con el producto «Share on LinkedIn» (sin revisión) puedes publicar como **persona** con `w_member_social`.
4. Genera el token con la [herramienta de tokens de LinkedIn](https://www.linkedin.com/developers/tools/oauth). Dura 60 días: cuando vence, el panel lo marca en rojo y te llega un correo.
5. En el panel:
   - **Id:** `urn:li:organization:<id de la página>`, o `urn:li:person:<id>` si publicas como persona.
   - **Secretos:** `{"token": "<access token>"}`
6. Opcional: variable de entorno `LINKEDIN_API_VERSION` (por defecto `202511`), si LinkedIn deja de aceptar esa versión.

## TikTok (`@mayacrmperu`)

1. En [TikTok for Developers](https://developers.tiktok.com/) crea una app con el producto **Content Posting API** y los scopes `video.upload` y `video.publish`.
2. Autoriza la cuenta `@mayacrmperu` con OAuth y guarda el `refresh_token`. Dura 365 días; el panel lo renueva solo en cada publicación.
3. En el panel:
   - **Secretos:** `{"clientKey": "…", "clientSecret": "…", "refreshToken": "…"}`
4. **Modo:**
   - **Borrador en la app** (por defecto): el video llega a la bandeja de TikTok y lo publicas con un toque. Funciona sin auditoría.
   - **Publicar directo**: solo sirve de verdad cuando TikTok audite la app. Hasta entonces, deja la privacidad en `SELF_ONLY`; lo publicado queda privado.

## YouTube Shorts (`@mayacrm`)

1. En Google Cloud, proyecto `maya-agent`, habilita **YouTube Data API v3**.
2. Crea un cliente OAuth de tipo «Aplicación web». Agrega como URI de redirección `https://developers.google.com/oauthplayground`.
3. En [OAuth Playground](https://developers.google.com/oauthplayground):
   1. En la rueda de configuración usa tu propio client id y secret.
   2. Autoriza el scope `https://www.googleapis.com/auth/youtube.upload` y también `https://www.googleapis.com/auth/youtube.readonly`.
   3. Al elegir la cuenta, entra con el **canal Maya CRM**, no con el canal personal.
   4. Cambia el código por un `refresh_token`.
4. Si la pantalla de consentimiento queda en modo «Prueba», el refresh token vence a los 7 días. Pásala a «En producción».
5. **Auditoría:** los videos subidos por un proyecto sin auditar quedan privados. Pide la auditoría de la API en el formulario de cumplimiento de YouTube.
6. **Canal:** verifícalo con tu teléfono para quitar el límite diario de subidas.
7. En el panel:
   - **Id:** `UCa9OOjh50eWNtyVSe7F3_8Q`. Antes de cada subida se comprueba que el token sea de ese canal; si no, no sube nada.
   - **Secretos:** `{"clientId": "…", "clientSecret": "…", "refreshToken": "…"}`

## Qué mide

Cada día a las 4:00 (Lima) se traen las métricas de las publicaciones de las últimas dos semanas:

| Red | Datos |
|---|---|
| Facebook | reacciones, comentarios y compartidos |
| Instagram | me gusta y comentarios |
| LinkedIn | me gusta y comentarios, con `r_organization_social` |
| YouTube | vistas, me gusta y comentarios |

**Registros:** también se cuentan las empresas registradas desde cada red. Cada enlace lleva:
- `utm_source=<red>`
- `utm_medium=social`
- `utm_campaign=maya-auto-<día>`

El plan del domingo da más peso a los pilares que trajeron registros.

TikTok no devuelve métricas: su API solo da el id de publicación.

## Costos

- Cada pieza usa entre 3 y 5 llamadas a Claude (`claude-opus-5-5`): guía, versiones por red y evaluación, más el plan semanal.
- El tope diario se ajusta en **Configuración** y viene en 12 por defecto.
- Las imágenes y el video se hacen en el servidor (plantillas propias y ffmpeg), sin costo de IA.
