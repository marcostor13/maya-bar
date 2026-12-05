# HU104 — Guía semanal en borrador con aprobación · Especificación

Historia: `backlog/hu104-guia-semanal.md` · Fecha: 2026-12-04 · Estado: aprobada

## Objetivo

Publicar contenido indexable de forma constante sin escribirlo a mano: cada semana la IA redacta una guía como borrador, el superadmin la revisa y, al aprobarla, sale en el sitio sin deploy.

## Usuarios

- Superadmin: revisar, editar, publicar o descartar la guía de la semana.
- Visitantes, buscadores y asistentes de IA: leer la guía publicada como cualquier página de contenido.

## Alcance

- Incluye: cron semanal, redacción con Claude (salida estructurada), editor en `/admin/seo`, publicación en `/guias/<ruta>` (SSR), sitemap, RSS, `llms.txt`, `llms-full.txt` e IndexNow.
- **Fuera de alcance:** publicación automática, imágenes, tablas en las guías dinámicas, listado en `/blog` y `/recursos` (prerenderizados), traducciones.

## Requisitos (EARS)

Funcionales:
- **R1** — Cada lunes a las 8:00 (Lima), si el monitoreo está activo y no hubo borrador en los últimos 6 días, el sistema debe redactar una guía en borrador y avisar por correo.
- **R2** — La redacción debe usar solo los datos del catálogo (planes, implementación, condiciones), las rutas existentes del sitemap y las consultas de Search Console; no repetir temas existentes ni borradores anteriores; y marcar con [VERIFICAR] los datos externos que no tenga.
- **R3** — El superadmin debe poder pedir un borrador a mano (como máximo uno cada 10 minutos), editarlo, publicarlo, descartarlo y recuperarlo.
- **R4** — Si la guía tiene datos con [VERIFICAR], ruta inválida, título > 70, descripción fuera de 50–170, sin H1/respuesta o menos de 2 secciones, o la ruta ya existe en el sitio, entonces no debe publicarse (400 con el motivo).
- **R5** — Cuando se publica, el sistema debe servirla en `/guias/<ruta>` pintada en el servidor e indexable, incluirla en sitemap, RSS y archivos `llms`, y avisar a IndexNow.
- **R6** — Una guía no publicada (borrador, descartada o inexistente) no debe salir en la API pública y su URL debe llevar `noindex`.

No funcionales:
- **R7** — Solo el superadmin accede a los borradores; la API pública solo devuelve guías publicadas.
- **R8** — Si la API no responde, el sitemap conserva la última lista buena de guías (caché de 5 minutos).

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | Hubo un borrador esta semana → el cron no redacta otro | e2e `seo.e2e-spec.ts` (HU104) |
| C2 | R2 | Al redactar, el brief lleva precios del catálogo, rutas del sitemap y consultas de GSC; los relacionados se filtran a rutas existentes | e2e |
| C3 | R3 | Pedir dos borradores seguidos → el segundo da 429; un no superadmin → 403 | e2e |
| C4 | R4 | Publicar con [VERIFICAR] → 400 con el motivo; tras editar, se publica | e2e + unitaria de `seo-drafts` |
| C5 | R5 | Publicada → aparece en `/public/seo/guides` e IndexNow recibe su URL | e2e |
| C6 | R5/R6 | SSR: guía no publicada → `X-Robots-Tag: noindex`; sitemap sigue sirviendo las páginas estáticas | prueba manual del servidor compilado |
| C7 | R6 | Descartada → 404 en la API pública | e2e |
| C8 | R3 | El editor avisa los [VERIFICAR], confirma antes de publicar/descartar y muestra toasts | unitaria `seo-admin.spec.ts` |
