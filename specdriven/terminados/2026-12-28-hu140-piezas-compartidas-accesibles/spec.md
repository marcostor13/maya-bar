# HU140 — Piezas compartidas accesibles · Especificación

Historia: `backlog/hu140-piezas-compartidas-accesibles.md` · Fecha: 2026-12-28 · Estado: aprobada

## Objetivo

Que todos los diálogos y formularios se comporten igual con teclado y lector de
pantalla, y que las páginas siguientes se construyan con piezas ya resueltas.

## Alcance

- Incluye: diálogos del CRM y de administración, etiquetas de campos, contraste de insignias y textos de color, cuatro piezas (`app-page-header`, `app-filter-bar`, `app-empty-state`, `app-field`) y su documentación.
- **Fuera de alcance:** pantallas de hostelería sin ruta, landing pública de eventos (tiene su propia trampa de foco), migrar todas las páginas a las piezas (HU141–HU145).

## Requisitos (EARS)

- **R1** — Cuando se abre un diálogo, el sistema debe mover el foco dentro, retenerlo y devolverlo al cerrar; Escape lo cierra.
- **R2** — Si el diálogo muestra una contraseña que solo se ve una vez, entonces Escape no debe cerrarlo.
- **R3** — El sistema debe ofrecer cabecera, búsqueda con filtros, estado vacío y campo como componentes.
- **R4** — Todo campo debe tener una etiqueta que un lector de pantalla pueda leer.
- **R5** — El texto pequeño debe tener contraste AA.

## Criterios de aceptación

| # | Req. | Criterio | Cómo se verifica |
|---|---|---|---|
| C1 | R1, R2 | Todo `aria-modal="true"` del CRM lleva nombre y `appDialogFocus`; `app-form-page` conserva su gestión propia | prueba unitaria que recorre el código |
| C2 | R3 | Las cuatro piezas existen con pruebas | unitaria |
| C3 | R4 | axe `label`, `select-name` y `button-name` en 0 en Clientes, Seguimiento y Configuración | axe (se mide al cerrar HU141, HU142 y HU143) |
| C4 | R3 | `docs/kitui.md` documenta cada pieza con un ejemplo | lectura |

## Supuestos

- Las etiquetas con el campo dentro ya son accesibles.
- Los identificadores generados (`archivo-campo-n`) bastan: cada componente aparece una vez por pantalla.

## Preguntas abiertas

- ninguna
