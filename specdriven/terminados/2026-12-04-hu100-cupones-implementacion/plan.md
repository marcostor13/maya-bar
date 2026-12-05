# HU100 — Cupones sobre la implementación · Plan técnico

## Estado actual

- `backend/src/billing/coupons/` (HU54):
  - `coupon.schema.ts`, `coupon.dto.ts`;
  - `coupons.service.ts`: `reason`, `check`, `reserve`, alta y edición del superadmin.
- `checkout.service.ts`:
  - `withCoupon` descuenta el plan;
  - `withSetup` calcula la implementación;
  - `create()` reserva el cupo y guarda `session.coupon`.
- `account-provisioning.service.ts` pasa `s.coupon` a `activatePlan` (descuento pactado).
- `invoicing.service.ts` usa `session.coupon.discount` en la línea del plan.
- Frontend:
  - `pages/admin/coupons-admin.ts`: formulario y tabla;
  - `pages/checkout/checkout.ts`: resumen.

## Diseño

- **Datos:**
  - `Coupon.appliesTo?: 'plan' | 'setup'`. Si falta, vale `plan`.
  - `Coupon.setups: string[]`.
  - `CheckoutCoupon.appliesTo?`.
  - `CheckoutSetup.couponDiscount?`.
  - Sin migración: lo que falta se lee como `plan`.
- **Servicio de cupones:**
  - `reason(c, plan, period, currency, setupId?)`: si es `setup`, exige `setupId` y que esté en `setups`.
  - `validate`: si es `setup`, `duration` pasa a `once`.
- **Checkout:**
  - `withSetup(q, id, { first, coupon })`: `couponDiscount = discountAmount(coupon, subtotal tras el descuento anual)`, `discount += couponDiscount` y `subtotal -= couponDiscount`.
  - `quoteWithCoupon` y `create`:
    - si `appliesTo === 'setup'`, no se llama a `withCoupon`;
    - el cupón pasa a `withSetup`;
    - en `create`, `session.coupon` con `appliesTo: 'setup'` y `discount = couponDiscount`.
  - `open()`:
    - con `first` y `setup.total === 0` → 400;
    - en pago único se omite el ítem de implementación en 0.
- **Alta:** sin `coupon` hacia `activatePlan` cuando `appliesTo === 'setup'`.
- **Comprobante:** `couponFirst` excluye `appliesTo === 'setup'`. La línea de la implementación ya muestra `setup.discount`, que incluye el cupón.
- **Interfaz:**
  - en el formulario del superadmin, selector "Aplica a" (Plan / Implementación) y casillas de paquetes, sin duración si es de implementación;
  - la tabla dice "Implementación" en la columna "Aplica a";
  - en el checkout, la línea "Cupón X" en el bloque de la implementación.

## Seguridad

- Las rutas del superadmin no cambian: ya tienen guard de SUPERADMIN.
- El descuento se calcula solo en el servidor.

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Un cupón de implementación termina como descuento del plan | Revisión en el alta y prueba C4 |
| Una implementación en 0 en mensual deja un alta sin pago | Se responde 400 (R5) |

## Estrategia de pruebas

- e2e de API en `test/setup-coupons.e2e-spec.ts` (suite nueva), con la regla de HU98 activa en esas pruebas: C1–C6 y C8.
- Unitaria de frontend: C7.

## Fases

1. Backend con pruebas.
2. Frontend.
3. Verificación.
