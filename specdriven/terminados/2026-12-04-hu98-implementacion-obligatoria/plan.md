# HU98 — Implementación obligatoria en el alta pagada · Plan técnico

## Estado actual

- `backend/src/billing/checkout.service.ts`:
  - `create()` toma `dto.setup` como opcional.
  - `withSetup()` marca `separate` en mensual.
  - `open()` crea el preapproval y, aparte, la preferencia `<publicId>:setup`.
  - `onSetupPayment()` solo marca la implementación pagada y no da de alta la cuenta.
- `checkout.controller.ts`: el controlador público pasa `setup` tal cual. El de la cuenta usa el mismo servicio con `tenantId`.
- `auth/account-provisioning.service.ts`: `provision()` llama a `tenants.activatePlan()`, que en mensual automático toma el periodo desde hoy.
- `subscription-lifecycle.service.ts`:
  - `recurringTenant()` distingue la compra de los cobros mensuales por `session.paymentId` y `fulfilledAt`;
  - `markPastDue()` vence el mensual sin cobro.
- Frontend: `pages/checkout/checkout.ts` (selector con "Lo configuro yo") y `checkout-result.ts`.

## Diseño

- **Datos:**
  - `CheckoutSetup.first?: boolean`: mensual público, hoy solo la implementación.
  - En `CheckoutSession`:
    - `planStartsAt?: Date`: inicio del cobro del plan;
    - `subscriptionUrl?: string`: init_point del preapproval;
    - `subscriptionAuthorizedAt?: Date`.
  - Todo opcional, sin migración.
- **Servicio:**
  - `withSetup(q, id, { first })`: con `first` y modo suscripción, `setup.first = true`, `dueToday = setup.total` y sin `separate`.
  - `quoteWithCoupon(..., setup, { public: true })`: si falta `setup`, usa `puesta` y `first` en mensual.
  - `create(dto, ctx)`: sin `ctx.tenantId` (público), exige `dto.setup` (400) y pasa `first`.
  - `open()`, con `q.setup.first`:
    - crea el preapproval con `auto_recurring.start_date = addMonths(now, 1)` y guarda `subscriptionUrl` y `planStartsAt`;
    - crea la preferencia `<publicId>:setup` y `session.redirectUrl` = la de la preferencia.
  - `onSetupPayment()`, si `setup.first`:
    - valida el monto;
    - pasa la sesión a `paid` (o `awaiting_payment`/`rejected`) con `paymentId` y `paymentMethod`;
    - marca la implementación pagada y luego ejecuta `paidHandlers`.
  - `onPreapproval()`: con `status === 'authorized'`, guarda `subscriptionAuthorizedAt`.
  - `status()`: `subscription: { startsAt, authorized, redirectUrl? }`.
- **Alta:**
  - `activatePlan(..., { periodEnd })`: si llega, el fin del periodo es esa fecha.
  - `provision()` la pasa como `s.planStartsAt`.
  - En `planInfo()`, el monto de hoy es el de la implementación y se agrega `subscribeUrl` al correo de bienvenida.
- **Facturación y avisos:** el pago `:setup` ya emite la línea "Servicio de implementación" (HU55). Hay que revisar que el aviso de pendiente encuentre la sesión.
- **Interfaz:**
  - sin "Lo configuro yo" en el checkout público (desde la cuenta se mantiene);
  - "Hoy pagas" igual a `dueToday`;
  - nota de mensual;
  - en el resultado, el botón "Activar cobro mensual" con la fecha.

## Seguridad

- La regla vive en el servidor (R11).
- El monto se valida contra la sesión antes del alta (R5).
- Los handlers ya son idempotentes: `claimProvisioning` y `markSetupPaid` con `$exists`.

## Observabilidad

- Log con `publicId` en un monto que no cuadra y en un fallo de Mercado Pago. Sin datos personales.

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Mercado Pago rechaza o cobra hoy con `start_date` futuro | C10 en sandbox, a cargo del usuario, antes de anunciar |
| El cliente no autoriza la suscripción | `markPastDue` al vencer, más el enlace en el correo y el resultado |
| El primer cobro mensual se toma como la compra | `recurringTenant` compara `paymentId` (el de la implementación) y `fulfilledAt` |

## Estrategia de pruebas

- Unitarias de `checkout.service`: C2, C3, C5, C6, C9.
- e2e de API: C1 y C4, con el cliente de Mercado Pago simulado.
- Frontend: C8.
- Manual: C10.

## Fases

1. Backend completo, con pruebas.
2. Frontend: checkout y resultado.
3. Verificación.
