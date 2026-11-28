# HU91 — Blog con guías que traen clientes · Especificación

Historia: `backlog/hu91-blog-guias.md` · Fecha: 2026-11-28 · Estado: aprobada

## Objetivo

Hoy hay 2 guías y ninguna página `/blog`. El panel GEO del 2026-11-27 muestra
que las IA recomiendan a quien aparece en listados "mejores CRM para WhatsApp"
y en guías con datos y fuentes. Un blog con guías de intención de compra da
más entradas desde Google, Bing (ChatGPT) y las IA, y lleva al lector a la
demo sin registro o al pago.

## Usuarios

- Dueño o jefe de ventas de una pyme de LatAm que busca cómo vender por WhatsApp.
- Buscadores y asistentes de IA que leen el HTML sin JavaScript.

## Alcance

- Incluye: página `/blog`, 6 guías nuevas, feed RSS, fecha de publicación,
  CTA a la demo y enlaces desde la cabecera, el pie y la landing. Las reglas de
  cobro de Meta se toman de su página oficial vigente desde el 1-oct-2026.
- **Fuera de alcance:** CMS o editor de artículos (las guías son datos en el
  código), comentarios, newsletter, autores con persona física, imágenes por guía.

## Requisitos (EARS)

- **R1** — Cuando se abre `/blog`, el sistema debe listar todas las guías, de la
  más nueva a la más antigua, con título, descripción y fecha, prerenderizado.
- **R2** — El sistema debe publicar 6 guías nuevas con la estructura de las
  páginas de contenido (respuesta primero, tabla o pasos, ≥ 4 preguntas
  frecuentes, ≥ 3 relacionadas) y fuentes oficiales para cada dato de terceros:
  mejores CRM para WhatsApp en Perú, plantillas aprobadas, ventana de 24 horas,
  límites de envío, responder leads rápido y agente de IA para vender.
- **R3** — Los precios propios de las guías deben salir del catálogo; los de la
  competencia, de la misma revisión fechada que las comparativas.
- **R4** — Cuando se pide `/blog/rss.xml` en el dominio de la plataforma, el
  sistema debe devolver un RSS 2.0 válido con cada guía; en el dominio de un
  cliente, 404.
- **R5** — Cada página de contenido debe ofrecer, además del WhatsApp, un enlace
  a la demo sin registro (`/demo`).
- **R6** — El JSON-LD de cada artículo debe llevar `datePublished` y
  `dateModified`; `/blog` debe llevar un JSON-LD `Blog` con sus artículos.
- **R7** — `/blog` debe estar en el sitemap, en `llms.txt`, en la cabecera y el
  pie de las páginas de contenido y en el pie de la landing; debe anunciar el RSS
  con `<link rel="alternate">`.
- **R8** (no funcional) — Ningún dato sin fuente: lo que no se pudo verificar no
  se publica. Sin datos personales.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | Dado el build, cuando se abre `/blog`, entonces el HTML trae cada guía ordenada por fecha | prueba unitaria + HTML prerenderizado |
| C2 | R2 | Las 6 guías existen y pasan la prueba de estructura SEO/GEO; cada una con fuentes https | `content.spec.ts` |
| C3 | R3 | El listado "mejores CRM" usa `PLAN_FACTS` y la fecha de revisión de las comparativas | prueba unitaria |
| C4 | R4 | `buildRss` devuelve `<rss version="2.0">` con un `<item>` por guía y fechas RFC 822; el servidor lo limita al dominio de la plataforma | prueba unitaria + lectura de `server.ts` |
| C5 | R5 | La página de contenido renderizada tiene un enlace a `/demo` | prueba de componente |
| C6 | R6 | El JSON-LD del artículo trae `datePublished`; el de `/blog` es `Blog` | prueba de componente |
| C7 | R7 | El sitemap incluye `/blog`; landing y shell enlazan a `/blog` | prueba unitaria + build |
| C8 | R8 | Las guías siguen las reglas de Meta vigentes desde el 1-oct-2026: ventana gratuita de anuncios de hasta 7 días (si se responde en 24 h) y 1.000 mensajes de servicio gratis al mes por número | prueba unitaria |
| C9 | — | Indexación y citas reales en Google, Bing y las IA | **[usuario]** medir en 4–6 semanas |

## Supuestos y decisiones por defecto

- Las guías siguen bajo `/guias/...` (las ya enviadas a indexar no cambian de URL);
  `/blog` es el índice. `published` es opcional y, si falta, vale `updated`.
- El listado de competidores es honesto: dice para quién conviene cada uno.
- Del estudio de HBR (2011) solo se cita lo que coincide en varias fuentes y se
  enlaza el original.

## Preguntas abiertas

- Ninguna.
