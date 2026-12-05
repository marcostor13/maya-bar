# HU98 — Implementación obligatoria en el alta pagada · Cierre

- **Cerrada:** 2026-12-04
- **Estado:** Terminada, con pendientes del usuario
- **Verificación (spec-verifier):**
  - 9 CUMPLE y 1 NO VERIFICADO (C10, del usuario).
  - Corregido después: el hallazgo alto H1 (conciliación) y los menores H3, H4 y H5.
- **Commits:** sin commit

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Alta pública sin implementación → 400, sin sesión ni cobro | CUMPLE | `backend/src/billing/checkout.service.ts` (`create`), e2e `test/onboarding.e2e-spec.ts` "HU98 C1/C2" |
| C2 | Cotización pública con la Puesta por defecto | CUMPLE | `quoteWithCoupon(..., { public: true })`, e2e "HU98 C1/C2" |
| C3 | Mensual: preferencia solo con la implementación, preapproval con `start_date` a un mes, se paga primero la implementación | CUMPLE | `open()`, e2e "HU98 C3–C6" |
| C4 | Pago aprobado (dos avisos) → una alta, `currentPeriodEnd` = inicio de la suscripción, una tarea | CUMPLE | `onFirstSetupPayment`, `activatePlan({ periodEnd })`, e2e "HU98 C3–C6" |
| C5 | Otro monto → no da de alta | CUMPLE | `onSetupPayment`, e2e "HU98 C3–C6" |
| C6 | Enlace de la suscripción con fecha; desaparece al autorizarse | CUMPLE | `status()`, `onPreapproval`, correo de bienvenida, `checkout-result.ts`, e2e y `checkout.spec.ts` |
| C7 | Trimestral y anual: un solo pago | CUMPLE | e2e "C1" de HU55, con la regla activa |
| C8 | Web: sin "Lo configuro yo", Puesta marcada, "Hoy pagas" real | CUMPLE | `frontend/src/app/pages/checkout/checkout.ts`, `checkout.spec.ts` "HU98 C8" y "HU98 D4" |
| C9 | Desde la cuenta sigue el flujo de HU55 | CUMPLE | e2e "HU98 C9" |
| C10 | **[usuario]** Pago real en el sandbox de Mercado Pago | NO VERIFICADO | `docs/pendientes-usuario.md` |

## Qué se implementó

- **Regla:** la implementación es obligatoria en el alta pública, también en el plan Inicia.
  - Se apaga con `CHECKOUT_SETUP_REQUIRED=false`, que vuelve al flujo de HU55.
  - Desde la cuenta sigue siendo opcional (D4).
- **Mensual público:**
  - hoy se paga solo la implementación (`<publicId>:setup`, Checkout Pro, también Yape);
  - el preapproval del plan nace con `start_date` a un mes;
  - al aprobarse el pago:
    - la compra pasa a pagada y se da de alta la cuenta;
    - el periodo dura hasta `planStartsAt`;
    - se crea la tarea de onboarding y sale el comprobante de la implementación;
  - el cliente autoriza la suscripción desde el resultado o desde el correo de bienvenida.
- **Conciliación (HU78):** en estas altas se busca el pago `:setup` y no se consulta el preapproval pendiente (H1).
- **Avisos:** el aviso de PagoEfectivo pendiente o de pago rechazado también sale para el pago de la implementación del alta.
- **Web del checkout:**
  - sin "Lo configuro yo" en el alta pública, con la Puesta marcada;
  - "Hoy pagas" y nota de mensual;
  - fecha del primer cobro igual a la del servidor;
  - medios de pago con Yape.
- **Pantalla de resultado:** "Activar cobro mensual", con la fecha y lo pagado hoy.

## Lo que tiene que hacer el usuario

- Prueba en el sandbox de Mercado Pago (C10) y no desplegar sin la HU101: ver `docs/pendientes-usuario.md`, fila HU98.

## Pruebas

- `cd backend && npm run build` → OK
- `cd backend && npm test` → 159 suites, 1.865 pruebas, todas pasan
- `cd backend && npm run test:e2e`:
  - antes de corregir H1: 48 suites, 322 pruebas, todas pasan;
  - después, `onboarding` y `checkout-reconcile` → 15 de 15.
- `cd frontend && npx ng test frontend --watch=false` → 1.094 de 1.095. Falló `events.spec.ts` C3 por tiempo y pasa sola (6 de 6). No es de esta historia.
- `cd frontend && npm run build` → OK

## Pendientes, riesgos y notas

- **Riesgo:** que Mercado Pago cobre al autorizar una suscripción con `start_date` futuro. Se comprueba con C10. Si pasa, se apaga la regla con la variable.
- **H2:** el enlace para activar la suscripción no se puede recuperar desde `/settings/plan`. Quien lo pierde entra al impago (HU51) al mes. Propuesto para la HU101 o la HU102.
- Las suites e2e de HU46–HU78 apagan la regla para seguir probando la mecánica de cobro del plan.
- La landing todavía dice "No es obligatorio" en la FAQ. Lo corrige la HU101.
