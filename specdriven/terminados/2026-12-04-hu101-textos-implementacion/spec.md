# HU101 — Textos de la implementación obligatoria y "hoy pagas" · Especificación

Historia: `backlog/hu101-textos-implementacion.md` · Fecha: 2026-12-04 · Estado: aprobada

## Objetivo

Que la web y el agente de ventas digan lo mismo que el checkout desde la HU98: toda cuenta nueva incluye una implementación de pago único. En mensual, hoy se paga solo la implementación y el plan se cobra desde el mes siguiente.

## Usuarios

- **Visitante:** compara planes y decide.
- **Agente de ventas de Maya (WhatsApp):** responde con el mismo criterio.

## Alcance

- **Incluye:**
  - sección "Implementación" de la landing: se quita "Autoservicio" y el CTA de cada paquete lleva al checkout con ese paquete;
  - nota en cada tarjeta de plan con lo que se paga hoy;
  - FAQ "¿Tengo que pagar la implementación?", que también sale en el JSON-LD;
  - prompt del agente de ventas en `docs/agente-ventas-maya.md`: sección de implementación, objeción y enlaces.
- **Fuera de alcance:**
  - garantía de 7 días y optimización mensual (pendientes de aprobación del usuario);
  - guías y comparativas: no dicen que la implementación sea opcional. La línea 240 de `guias.ts` habla de la verificación en Meta, no de esto;
  - el enlace de la suscripción desde "Mi plan" (H2 de HU98).

## Requisitos (EARS)

- **R1** — La sección de implementación de la landing debe mostrar solo los paquetes de pago (Puesta en marcha y Pro), con un texto que diga que vienen con toda cuenta nueva.
- **R2** — Cuando el visitante pulsa el CTA de un paquete, la web debe abrir `/checkout` con `implementacion=<paquete>`, el periodo y la moneda elegidos.
- **R3** — Cada tarjeta de plan con precio debe decir lo que se paga hoy:
  - en mensual, "Hoy pagas solo la implementación (desde S/ 490 + IGV); el plan se cobra desde el mes 2";
  - en trimestral y anual, que se paga el periodo más la implementación, descontada hasta el 10 % del año en anual.
- **R4** — La FAQ debe responder "Sí" y explicar el pago único, el mensual y el descuento anual. Las cifras salen del catálogo.
- **R5** — El prompt del agente de ventas no debe ofrecer la implementación como opcional y debe tener la objeción "¿por qué pago implementación?".

No funcionales:
- **R6** — SEO: el texto de la FAQ sigue en el prerender y en el JSON-LD `FAQPage`.
- **R7** — Accesibilidad: los CTA siguen siendo enlaces con texto que se entiende fuera de contexto.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | Dada la landing, entonces no aparece "Autoservicio" y hay 2 paquetes | unitaria (`landing.spec.ts`) |
| C2 | R2 | El CTA de Puesta en marcha apunta a `/checkout?…implementacion=puesta…` | unitaria |
| C3 | R3 | En mensual, la tarjeta de Crece dice "Hoy pagas solo la implementación". En anual menciona el descuento | unitaria |
| C4 | R4, R6 | La FAQ y el JSON-LD responden "Sí" sin "No es obligatorio" | unitaria |
| C5 | R5 | `docs/agente-ventas-maya.md` no dice "opcional" en la implementación y tiene la objeción | revisión del documento (grep) |
| C6 | R5 | **[usuario]** Pegar el prompt actualizado en el agente "Maya — Ventas" | manual |

## Supuestos y decisiones por defecto

- "Desde S/ 490" es el precio de la Puesta en marcha sin IGV, tomado del catálogo. En dólares, "desde US$149".
- El CTA del paquete usa el plan Crece por defecto. En el checkout se cambia de plan.

## Preguntas abiertas

- Ninguna.
