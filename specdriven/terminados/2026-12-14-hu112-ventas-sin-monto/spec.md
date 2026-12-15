# HU112 — Ventas sin monto · Especificación

Historia: `backlog/hu112-ventas-sin-monto.md` · Fecha: 2026-12-14 · Estado: aprobada

## Objetivo

Hoy se puede ganar una oportunidad con valor 0 y Meta recibe una compra de S/ 0, que no le
sirve para optimizar por valor. En IGNIA 13 de 16 oportunidades tienen valor 0.

## Usuarios

- Vendedores y gerentes que mueven el embudo en Seguimiento.

## Alcance

- Incluye: pedir el monto al mover a una etapa ganada una oportunidad sin valor; marca
  "Sin monto" en las ganadas con valor 0; la compra a Meta/Ignia se envía cuando la
  oportunidad ganada tiene monto (al ganarla o al ponerle el monto después).
- **Fuera de alcance:** exigir monto en el servidor para ganar (se puede ganar sin monto,
  p. ej. por API o importación); corregir ganadas antiguas en lote.

## Requisitos (EARS)

- **R1** — Cuando el usuario mueve a una etapa ganada una oportunidad con valor 0, la
  interfaz debe pedir el monto antes de moverla; si cancela, no se mueve.
- **R2** — Cuando una oportunidad pasa a ganada con valor ≤ 0, el sistema no debe reportar
  la compra todavía.
- **R3** — Cuando a una oportunidad ganada se le pone un valor > 0 (y antes tenía 0), el
  sistema debe reportar la compra con ese valor, una sola vez.
- **R4** — Las ganadas con valor 0 deben mostrar la marca "Sin monto" en el tablero y en
  la lista, con texto (no solo color).

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R2 | Dada una ganada con valor 0, cuando se reporta la etapa, entonces no se crea la conversión | unitaria (conversions) |
| C2 | R3 | Dada una ganada con valor 0, cuando se actualiza a 490, entonces se reporta `purchase` con 490 | unitaria (leads) |
| C3 | R3 | Dada una ganada que ya tenía valor, cuando cambia el valor, entonces no se vuelve a reportar | unitaria (leads) |
| C4 | R1 | Al mover a Ganado una oportunidad de valor 0 se abre el diálogo; con monto, se guarda el valor y se mueve; al cancelar, no se mueve | prueba de frontend |
| C5 | R4 | Una ganada con valor 0 muestra "Sin monto" | prueba de frontend |

## Supuestos y decisiones por defecto

- Aplica igual a Ignia y a Meta (una compra sin valor tampoco le sirve a Ignia).
- Se reutiliza el diálogo de monto de HU110.

## Preguntas abiertas

- Ninguna.
