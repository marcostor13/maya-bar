# HU93 — IndexNow y enlaces internos al blog · Especificación

Historia: `backlog/hu93-indexnow-enlaces.md` · Fecha: 2026-11-28 · Estado: aprobada

## Objetivo

Bing indexa por IndexNow en horas; sin él tarda semanas en volver a rastrear
un sitio nuevo. Bing es la fuente de ChatGPT Search y Copilot. Además, las guías
solo se enlazan desde `/blog` y `/recursos`: un bloque en la landing (la página
con más autoridad) les pasa enlaces internos.

## Usuarios

- Dueño de Maya CRM (publica contenido y quiere que se indexe rápido).
- Buscadores (Bing, Yandex y otros que usan IndexNow).

## Alcance

- Incluye: archivo de clave IndexNow en la raíz del sitio, script
  `frontend/scripts/indexnow.mjs` que envía las URL del sitemap (o las que se
  le pasen), sección "Guías para vender por WhatsApp" en la landing con las 3
  guías más recientes, documento para el usuario.
- **Fuera de alcance:** envío automático en cada deploy desde CI (los runners
  quedaron bajo sospecha en `dns_hijack_mayacrm`; se ejecuta a mano), API de
  indexación de Google (solo admite empleos y transmisiones en vivo).

## Requisitos (EARS)

- **R1** — Cuando se pide `/<clave>.txt` en mayacrm.site, el sistema debe
  devolver la clave en texto plano.
- **R2** — Cuando se ejecuta `node scripts/indexnow.mjs`, el script debe leer el
  sitemap de producción y enviar todas sus URL a `api.indexnow.org` en un solo
  POST con `host`, `key` y `keyLocation`, e informar el código HTTP.
- **R3** — Si se pasan URL como argumentos, el script debe enviar solo esas; si
  alguna no es de mayacrm.site, debe abortar sin enviar nada.
- **R4** — Con `--dry-run`, el script debe imprimir el cuerpo sin enviarlo.
- **R5** — La landing debe enlazar las 3 guías más recientes del blog y `/blog`,
  sin cargar el texto de todas las guías en su bundle.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | El build trae `browser/<clave>.txt` con la clave | build |
| C2 | R2, R4 | `--dry-run` imprime host, key, keyLocation y las URL del sitemap | ejecución local |
| C3 | R3 | Una URL de otro dominio aborta con código ≠ 0 | ejecución local |
| C4 | R5 | La landing renderizada tiene 3 enlaces a guías que coinciden con las 3 más recientes de `blogPosts`, y un enlace a `/blog` | prueba unitaria |
| C5 | R2 | Envío real tras el deploy; Bing muestra las URL en "IndexNow" | **[usuario]** (o con su permiso) |

## Supuestos y decisiones por defecto

- La clave no es secreta (IndexNow la exige pública); se versiona.
- El envío real es una acción externa: se hace tras el deploy y con permiso.

## Preguntas abiertas

- Ninguna.
