# HU96 — Eventos: logo para compartir y hoja "Detalles" editable · Especificación

Historia: pedida en chat el 2026-12-03 · Fecha: 2026-12-03 · Estado: aprobada

## Objetivo

1. El organizador quiere que al compartir el enlace del evento (WhatsApp, Facebook,
   LinkedIn) aparezca **su logo** como miniatura. Hoy la vista previa usa la portada
   (`imageUrl`, sin campo en el editor), el fondo del diseño o el logo de la empresa.
2. En la landing con diseño, el botón "Detalles" abre una hoja con título, fecha,
   lugar y descripción. Esa hoja solo se editaba indirectamente (pestaña General) y
   no seguía los colores del diseño. Se quiere editar su contenido y su diseño.

## Alcance

- Campo `logoUrl` en el evento, subida desde la pestaña General, prioridad 1 en Open Graph/Twitter.
- En el diseñador (pestaña "Registro"): sección "Detalles" con texto del botón,
  título, texto y 3 colores (fondo, texto, acento), con vista previa.
- La landing aplica esos valores; vacíos = datos del evento y colores del formulario.
- **Fuera de alcance:** recortar/redimensionar el logo (lo sube tal cual); ocultar
  fecha o lugar en la hoja; tipografías propias de la hoja.

## Requisitos (EARS)

- **R1** — Cuando el organizador sube un logo (PNG, JPG o WebP, ≤ 5 MB) y guarda,
  el sistema debe guardarlo en el evento y usarlo como `og:image`/`twitter:image`.
- **R2** — Si el archivo no es imagen o pesa más de 5 MB, el sistema no debe subirlo y debe avisar con un toast.
- **R3** — Cuando el diseño trae título, texto, botón o colores de "Detalles", la
  landing debe mostrarlos en la hoja y en el botón.
- **R4** — Si están vacíos, la hoja debe usar el título y la descripción del evento y los colores del formulario.
- **R5** — Quitar el logo debe devolver la vista previa a portada → fondo → logo de la empresa → ícono de Maya.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | Dado un PNG, al elegirlo se sube, queda en `logoUrl`, marca cambios sin guardar y se ve la miniatura | `event-general-tab.spec.ts` |
| C2 | R2 | Un PDF no se sube y hay toast de error | `event-general-tab.spec.ts` |
| C3 | R3 | La hoja muestra título, párrafos, botón y colores propios | `public-event-hu96.spec.ts` |
| C4 | R4 | Sin personalizar: título y descripción del evento, colores del formulario | `public-event-hu96.spec.ts` |
| C5 | R1, R5 | `eventMeta` usa el logo (tarjeta pequeña); logo vacío vuelve a la portada | `event-meta.spec.ts` |
| C6 | R1 | El backend acepta y guarda `logoUrl` (DTO de creación y edición) | build + revisión |
| C7 | — | Vista previa real en WhatsApp de un evento publicado | **[usuario]** |

## Supuestos

- El logo se sube con el mismo endpoint de archivos del evento (`/upload?folder=events`).
- El logo manda sobre la portada porque es la elección explícita del organizador.
