# HU143 — Métricas completas y aprendizaje

## Historia

**Como** dueño de Maya CRM (superadmin),
**quiero** que el sistema mida y recuerde qué funcionó,
**para** que cada semana el contenido mejore con datos.

## Contexto

Plan, decisiones, costos y riesgos: `docs/plan-fabrica-contenido.md`. Se construye sobre el piloto automático de
HU130 (`backend/src/content-autopilot`, panel `/admin/contenido`). Depende de: HU138.

## Criterios de aceptación (borrador)

- C1: vistas, alcance, guardados y retención donde la API los dé, a las 24 h, 7 y 28 días.
- C2: cada pieza guarda gancho, formato, duración, tema y estilo.
- C3: informe semanal: qué superó la mediana propia, qué no y la hipótesis.
- C4: `content_learnings`: aprendizajes con evidencia y tamaño de muestra, editables, que entran al plan y al guion.
- C5: el puntaje prioriza registros y contactos de WhatsApp sobre vistas.
- C6: un aprendizaje con menos de 5 piezas se marca como hipótesis y no manda sobre el plan.
