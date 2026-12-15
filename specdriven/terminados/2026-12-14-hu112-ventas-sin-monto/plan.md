# HU112 — Ventas sin monto · Plan técnico

## Estado actual

- `ConversionsService.reportLeadStage` reporta `purchase` al ganar, con el valor que tenga (puede ser 0).
- `LeadsService.update` solo reporta cuando cambia la etapa.
- `LeadsComponent.moveTo` (`frontend/src/app/pages/leads/leads.ts`) mueve sin pedir monto; las tarjetas muestran el valor solo si es > 0.

## Diseño

- **Conversiones**: en `reportLeadStage`, `purchase` con `value <= 0` → no se reporta. Nuevo `reportWonValue(lead)` que reporta `purchase` si la oportunidad está ganada y tiene valor (deduplicado por la clave única).
- **Oportunidades**: en `update`, si no cambió la etapa, la oportunidad está ganada y el valor pasó de ≤ 0 a > 0 → `reportWonValue`.
- **Interfaz**: en `moveTo`, si la etapa destino es ganada y `value <= 0`, abrir `SaleDialogComponent` (HU110); al confirmar, `PATCH /leads/:id { value, currency }` y luego mover. Marca `badge-warning` "Sin monto" en tarjetas y filas ganadas con valor 0.

## Seguridad

Sin endpoints nuevos; mismas reglas de `update`.

## Observabilidad

Log de conversión como hoy; actividad de la ficha registra el cambio de etapa.

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Ganadas viejas sin monto reciben el monto meses después y Meta lo rechaza (> 7 días) | Ya contemplado por HU109: el evento queda `failed` con su motivo |

## Estrategia de pruebas

- Unitarias backend (conversions, leads) y de frontend (leads).

## Fases

1. Backend. 2. Interfaz.

## ADRs

- No aplica.
