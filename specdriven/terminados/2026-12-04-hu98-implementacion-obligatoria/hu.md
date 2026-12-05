# HU98 — Implementación obligatoria en el alta pagada

## Historia

**Como** dueño de Maya CRM,
**quiero** que toda cuenta nueva pague una implementación junto con su plan,
**para** que la implementación cubra la adquisición y cada cliente arranque con el agente funcionando.

## Contexto

- Plan: `docs/plan-implementacion-obligatoria.md`, sección 6. Las decisiones del usuario son del 2026-12-04.
- Hoy la implementación es opcional en el checkout ("Lo configuro yo"). En mensual se paga aparte, después de la suscripción, y puede no pagarse nunca (HU55).

## Decisiones del usuario

- D1: obligatoria en todos los planes, Inicia incluido.
- D2: no hay prueba gratis (HU87). Aplica al alta en el checkout público.
- D3: en mensual, hoy se paga solo la implementación. El plan se cobra con la suscripción desde el mes siguiente.
- D4: los clientes actuales, que compran desde su cuenta, no la pagan.
- D5: cupo de 15 implementaciones al mes. Va en otra historia (HU102).

## Criterios de aceptación (borrador)

- Sin implementación, el checkout público no deja pagar.
- En mensual, Mercado Pago cobra hoy solo la implementación. Al aprobarse el pago, se crea la cuenta y se ofrece activar la suscripción, cuyo primer cobro cae al mes.
