# HU100 — Cupones sobre la implementación · Cierre

- **Cerrada:** 2026-12-04
- **Estado:** Terminada
- **Verificación (spec-verifier):**
  - 8 CUMPLE.
  - Corregido después:
    - hallazgo alto: un mensual desde la cuenta con la implementación en 0 llegaba a Mercado Pago;
    - medios: la cotización no avisaba del 0, y el comprobante del pago aparte no mostraba el descuento;
    - bajos: datos sobrantes al editar un cupón, y faltaba cómo crear `VERANO`.
- **Commits:** sin commit

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | El superadmin crea un cupón de implementación, siempre "una vez"; otro rol, 403 | CUMPLE | `coupon.dto.ts`, `coupons.service.ts` (`normalize`), e2e `test/setup-coupons.e2e-spec.ts` "C1" |
| C2 | Crece mensual con Puesta y `VERANO` → implementación 390 + IGV, plan intacto | CUMPLE | `checkout.service.ts` (`applyCoupon`, `withSetup`), e2e "C2 + C4" |
| C3 | Otro paquete o desde la cuenta sin implementación → 400 | CUMPLE | `coupons.service.ts` (`reason`), e2e "C3" |
| C4 | El alta no deja descuento pactado en la suscripción | CUMPLE | `account-provisioning.service.ts`, e2e "C2 + C4" |
| C5 | Implementación al 100 %: 400 en todo mensual (también en la cotización y desde la cuenta); en pago único la línea en 0 no va a MP | CUMPLE | `withSetup`, `open()`, e2e "C5" |
| C6 | El comprobante muestra el descuento en la línea de la implementación (anual y pago aparte mensual) | CUMPLE | `invoicing.service.ts`, e2e "C2 + C4" y "C6" |
| C7 | Web: línea "Cupón X" en la implementación; formulario del superadmin | CUMPLE | `checkout.ts`, `coupons-admin.ts`, `checkout.spec.ts` y `billing-admin.spec.ts` "HU100" |
| C8 | Los cupones de plan siguen igual | CUMPLE | `test/coupons.e2e-spec.ts` |

## Qué se implementó

- **Cupón:**
  - `appliesTo` (`plan` | `setup`) y `setups` (`puesta`, `pro`);
  - el de implementación dura siempre "una vez";
  - los cupones existentes se leen como `plan`.
- **Cálculo:** el descuento del cupón va sobre la implementación, después del descuento anual. Se guarda en `setup.couponDiscount` y `couponCode`, y el plan queda igual.
- **Regla del 0:** en mensual, una implementación que queda en 0 da 400 ya en la cotización. Mercado Pago no cobra 0, y el alta mensual sale de ese pago.
- **Alta:** el cupón no se convierte en descuento pactado de la suscripción. El cupo se reserva y se libera como en HU54.
- **Comprobante:** el descuento aparece en la línea de la implementación, tanto en el pago único como en el pago aparte.

## Pendientes

- **[usuario]** Crear `VERANO` en `/admin/coupons`, como explica `docs/pendientes-usuario.md`.
- La pantalla de resultado del pago no muestra el cupón de implementación. Es solo informativo y queda fuera del alcance.
