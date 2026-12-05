# HU100 — Cupones sobre la implementación

## Historia

**Como** superadmin,
**quiero** cupones que descuenten la implementación,
**para** lanzar el `VERANO` (Puesta a S/ 390) y exonerar la implementación en ventas negociadas.

## Contexto

- Hoy los cupones (HU54) solo descuentan el plan. Plan: `docs/plan-implementacion-obligatoria.md`, sección 3.3.

## Criterios de aceptación (borrador)

- Un cupón con `appliesTo: setup` descuenta solo la implementación y no deja un precio pactado en el plan.
- Un cupón al 100 % sobre la implementación deja "Hoy pagas" en 0 en trimestral y anual. En mensual no se puede llegar a 0: se informa.
