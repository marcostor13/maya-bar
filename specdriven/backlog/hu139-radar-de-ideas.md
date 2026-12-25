# HU139 — Radar de ideas

## Historia

**Como** dueño de Maya CRM (superadmin),
**quiero** ver qué pregunta y de qué se queja la gente en redes sobre mis temas,
**para** publicar sobre lo que ya interesa.

## Contexto

Plan, decisiones, costos y riesgos: `docs/plan-fabrica-contenido.md`. Se construye sobre el piloto automático de
HU130 (`backend/src/content-autopilot`, panel `/admin/contenido`). Depende de: HU138.

## Criterios de aceptación (borrador)

- C1: colección `content_signals`: red, enlace, texto, métricas, fecha y tema.
- C2: corrida semanal, antes del plan del domingo, con Apify y temas configurables en el panel.
- C3: Claude agrupa los comentarios en preguntas, quejas y deseos; cada idea enlaza a sus fuentes.
- C4: `planWeek` recibe las ideas; el panel permite usar, descartar o fijar una.
- C5: tope mensual de gasto en Apify; al llegar, se detiene y avisa.
- C6: no se guardan nombres ni usuarios de quienes comentan, y el texto se borra a los 90 días.
