# HU101 — Textos de la implementación obligatoria y "hoy pagas" · Cierre

- **Cerrada:** 2026-12-04
- **Estado:** Terminada, con pendiente del usuario (C6)
- **Verificación (spec-verifier):**
  - 5 CUMPLE y 1 PARCIAL (C6, del usuario).
  - Corregido después: el pendiente que faltaba y el de HU98, que estaba desactualizado, en `docs/pendientes-usuario.md`.
- **Commits:** sin commit

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Sin "Autoservicio"; 2 paquetes | CUMPLE | `landing.data.ts` (`SETUP_PACKAGES`), `landing.spec.ts` "HU101 C1/C2" |
| C2 | El CTA del paquete lleva a `/checkout?…implementacion=<paquete>` | CUMPLE | `landing.ts` (sección `#implementacion`), `landing.spec.ts` "HU101 C1/C2" |
| C3 | Nota "Hoy pagas…" según el periodo | CUMPLE | `landing.ts` (`todayNote`), `landing.spec.ts` "HU101 C3" |
| C4 | La FAQ y el JSON-LD responden "Sí" | CUMPLE | `landing.data.ts` (`FAQS`), `landing.spec.ts` "HU101 C4" |
| C5 | El prompt de ventas no la ofrece como opcional y tiene la objeción | CUMPLE | `docs/agente-ventas-maya.md` |
| C6 | **[usuario]** Pegar el prompt en "Maya — Ventas" | PARCIAL | `docs/pendientes-usuario.md` (fila HU101) |

## Qué se implementó

- **Landing:**
  - la sección de implementación queda con Puesta en marcha y Pro, en una grilla de 2;
  - el CTA de cada paquete lleva al checkout con ese paquete, el periodo y la moneda;
  - cada plan con precio tiene una nota "Hoy pagas…";
  - la FAQ, que también va en el JSON-LD, dice que la implementación es obligatoria.
- **Agente de ventas:**
  - la implementación figura como incluida;
  - se agregó la objeción "¿Por qué pago implementación?";
  - los enlaces de pago llevan `implementacion=puesta`;
  - se actualizaron los ejemplos 3, 5 y 10.

## Pendientes

- **[usuario]** Desplegar HU98, HU100 y HU101 juntas, y después pegar el prompt.
- La nota "Hoy pagas" supone `CHECKOUT_SETUP_REQUIRED` activo.
- Siguen abiertos para la HU102:
  - el H2 de la HU98: recuperar el enlace de la suscripción desde "Mi plan";
  - el cupo de 15 implementaciones al mes.
