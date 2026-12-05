# HU101 — Textos de la implementación obligatoria · Plan técnico

## Estado actual

- `frontend/src/app/pages/landing/landing.data.ts`:
  - `SETUP_PACKAGES`, con "Autoservicio" en S/ 0;
  - `FAQS`, con "¿Tengo que pagar la implementación?" respondida "No es obligatorio".
- `frontend/src/app/pages/landing/landing.ts`:
  - sección `#implementacion`, cuyo CTA abre WhatsApp (`waSetup`);
  - tarjetas de planes, con `billedNote`.
- `docs/agente-ventas-maya.md`: la sección "Implementación (opcional, pago único)".

## Diseño

- **Datos:**
  - `SETUP_PACKAGES` sin "Autoservicio" y con `id` (`puesta`, `pro`);
  - FAQ reescrita con las cifras del catálogo (`setupPrice`, `SETUP_CREDIT_PCT`).
- **Interfaz:**
  - la grilla de la sección pasa a 2 columnas;
  - el CTA es un `routerLink` a `/checkout` con `plan=crece`, `implementacion`, `periodo` y `moneda`;
  - en cada tarjeta, `todayNote(plan)` con un `data-testid`.
- **Prompt:** sección de implementación obligatoria, objeción y enlace de pago con `implementacion=puesta`.

## Seguridad y observabilidad

- No aplica: solo cambian textos estáticos.

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Que las cifras queden distintas de las del checkout | Salen del catálogo generado (`CATALOG`) |

## Pruebas

- Unitarias en `landing.spec.ts`: C1–C4.
- Grep del documento: C5.

## Fases

1. Una sola fase.
