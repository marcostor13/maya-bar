# HU138 — Publicación real verificada

## Historia

**Como** dueño de Maya CRM (superadmin),
**quiero** saber con certeza que cada red publica de verdad y qué le falta a la que no,
**para** no descubrir días después que una pieza nunca salió.

## Contexto

Plan, decisiones, costos y riesgos: `docs/plan-fabrica-contenido.md`. Se construye sobre el piloto automático de
HU130 (`backend/src/content-autopilot`, panel `/admin/contenido`). Depende de: HU130.

## Criterios de aceptación (borrador)

- C1 [usuario]: `CLAUDE_API_KEY` de producción válida (dio 401 desde el 15/12; confirmar si ya se cambió).
- C2: una pieza publicada de verdad en cada red conectada, con su enlace en el panel.
- C3: cada red pendiente muestra qué aprobación le falta.
- C4 (opcional): publicador `zernio` elegible por red, con la clave cifrada como las demás.
