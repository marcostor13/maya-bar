# HU138 — Publicación real verificada · Especificación

Historia: `backlog/hu138-publicacion-real-verificada.md` · Fecha: 2026-12-25 · Estado: aprobada

## Objetivo

Hoy una red queda «Publicada» en cuanto su API acepta la petición. TikTok procesa el video después y puede
rechazarlo; YouTube puede dejarlo privado. Además, no hay forma de saber si una red está lista sin publicar.
El superadmin debe poder comprobar cada conexión sin publicar nada y ver, tras publicar, si la pieza salió de verdad.

## Usuarios

- Superadmin de Maya: conecta las redes, aprueba y revisa.

## Alcance

- Incluye: comprobar la conexión de cada red y la clave de Claude; confirmar cada publicación; reintentar una red fallida.
- **Fuera de alcance:** publicar piezas reales (lo decide el usuario en el panel), pedir permisos en consolas externas,
  y el publicador Zernio (C4 opcional de la historia: necesita cuenta de pago y decisión del usuario).

## Requisitos (EARS)

- **R1** — Cuando el superadmin pulse «Comprobar conexión», el sistema debe consultar la red solo con lecturas y decir si está lista o qué permiso, cuenta o aprobación falta.
- **R12** — Mientras una red no esté conectada, el panel debe mostrar qué permisos y aprobaciones necesita.
- **R2** — Si la red no responde, entonces el sistema debe decir que no se pudo comprobar, sin marcar la conexión como mala.
- **R3** — Cuando una red acepte una publicación, el sistema debe dejarla «por confirmar» y consultarla hasta saber si es visible.
- **R4** — Si la red rechaza la publicación después de aceptarla, entonces el sistema debe marcarla como fallida con el motivo y avisar por correo.
- **R5** — Si la publicación existe pero no es pública, o falta un paso en la app de la red, entonces el sistema debe decirlo.
- **R6** — Si a las 24 horas no se pudo confirmar, entonces el sistema debe dejar de consultar, decirlo y avisar.
- **R7** — Cuando una red falle, el superadmin debe poder reintentar solo esa red, aunque la pieza ya esté cerrada, sin volver a publicar en las demás.
- **R8** — Cuando TikTok renueve su token, el sistema debe guardarlo de inmediato, aunque lo que siga falle.
- **R9** — Cuando el superadmin pulse «Comprobar clave de Claude», el sistema debe decir si la clave y el modelo funcionan, sin generar contenido.
- **R10** — Solo el superadmin accede; ninguna respuesta ni registro contiene secretos.
- **R11** — Si falla un extra (el reel de Instagram), entonces el sistema debe mostrarlo en vez de ocultarlo.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1, R2 | Dada una red conectada, cuando se comprueba, entonces dice «lista», lo que falta o que no se pudo comprobar, y no llama a ningún endpoint de publicación | unitaria por red |
| C13 | R12 | Dada una red sin conectar, cuando se abre «Redes», entonces dice qué aprobación necesita | unitaria de frontend |
| C2 | R3 | Dada una publicación aceptada, cuando la red la muestra, entonces queda «Confirmada» con su enlace | unitaria |
| C3 | R4 | Dado un TikTok o YouTube rechazado al procesar, cuando se consulta, entonces queda «Falló» con el motivo y sale un correo | unitaria |
| C4 | R5 | Dado un YouTube privado o un TikTok en la bandeja, cuando se consulta, entonces se avisa del paso que falta | unitaria |
| C5 | R6 | Dada una publicación sin confirmar tras 24 h, cuando corre el proceso, entonces deja de consultarse y avisa | unitaria |
| C6 | R7 | Dada una pieza cerrada con una red fallida, cuando se reintenta, entonces solo se publica en esa red | unitaria |
| C7 | R8 | Dado un token de TikTok rotado, cuando falla la subida, entonces el token nuevo ya quedó guardado | unitaria |
| C8 | R9 | Dada una clave rechazada, cuando se comprueba, entonces el panel lo dice | unitaria |
| C9 | R10 | Dado otro rol, cuando llama a los endpoints nuevos, entonces recibe 403; las respuestas no llevan secretos | unitaria + e2e de rutas |
| C10 | R1, R3, R9, R11 | El panel muestra el resultado de cada comprobación, el estado de confirmación y las advertencias | unitaria de frontend |
| C11 | — | **[usuario]** Clave de Claude de producción válida | botón del panel |
| C12 | R3 | **[usuario]** Una pieza real publicada y confirmada en cada red conectada (LinkedIn como perfil personal: comprobada a mano) | panel, tras aprobarla |

## Supuestos y decisiones por defecto

- La comprobación de publicaciones corre aunque el piloto esté apagado: solo lee.
- LinkedIn no deja leer publicaciones con permiso de perfil personal: queda «Sin confirmar» con enlace para abrirla.
- «No existe» en Meta y LinkedIn es ambiguo (también sale por falta de permisos): nunca se marca como fallida por eso, para no invitar a duplicar.

## Preguntas abiertas

- Ninguna que bloquee. Zernio queda a decisión del usuario.
