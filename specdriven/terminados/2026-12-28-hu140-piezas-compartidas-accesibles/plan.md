# HU140 — Plan

Migración mecánica con un guion revisado en seco (54 diálogos, 175 etiquetas), más
las piezas en `shared/ui.ts` y `shared/filter-bar.ts`. Una prueba unitaria recorre
las plantillas y falla si aparece un diálogo sin nombre o sin la directiva.

Riesgo: dos manejadores de Escape. La directiva detiene la propagación, así que los
`document:keydown.escape` que quedan solo actúan con el foco fuera del diálogo.
