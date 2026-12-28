# HU146 — Control automático de accesibilidad y diseño · Especificación

Historia: `backlog/hu146-control-automatico-accesibilidad.md` · Fecha: 2026-12-28 · Estado: aprobada («comienza y ejecuta todo»)

## Objetivo

Que lo corregido no vuelva a romperse.

## Alcance

- Incluye: una e2e con axe y medidas de diseño sobre las páginas del menú, Configuración y los formularios principales.
- **Fuera de alcance:** páginas públicas, administración de la plataforma y pruebas con lector de pantalla real.

## Requisitos (EARS)

- **R1** — La prueba debe recorrer las páginas del menú a 1440 y 390 px con axe (WCAG 2.2 A y AA) y fallar si aparece un problema nuevo.
- **R2** — La prueba debe fallar si un control queda cortado o la página se desplaza en horizontal.
- **R3** — Si un pendiente de la lista ya está resuelto, entonces la prueba debe fallar hasta quitarlo.
- **R4** — La prueba debe añadir menos de 2 minutos a la CI.

## Criterios de aceptación

| # | Req. | Criterio | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | Recorre todas las páginas del menú con axe y falla con un problema nuevo | e2e + rotura provocada |
| C2 | R2 | Falla con un control cortado o desplazamiento horizontal | e2e + rotura provocada |
| C3 | R3 | La lista de pendientes solo puede bajar | e2e + rotura provocada |
| C4 | R4 | Menos de 2 minutos | tiempo medido |

## Supuestos

- Las rutas se leen del código del menú: una página nueva queda cubierta sola.
- `axe-core` se añade como dependencia de desarrollo.

## Preguntas abiertas

- ninguna
