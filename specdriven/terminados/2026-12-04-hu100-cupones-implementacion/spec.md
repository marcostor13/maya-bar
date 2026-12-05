# HU100 — Cupones sobre la implementación · Especificación

Historia: `backlog/hu100-cupones-implementacion.md` · Fecha: 2026-12-04 · Estado: aprobada

## Objetivo

Con la implementación obligatoria (HU98), el superadmin necesita descontarla con un cupón. Dos casos:
- la oferta de lanzamiento `VERANO`: Puesta en marcha a S/ 390;
- la exoneración en una venta negociada.

Hoy los cupones (HU54) solo descuentan el plan.

## Usuarios

- **Superadmin:** crea cupones de implementación en `/admin/coupons` (Cupones).
- **Comprador:** escribe el cupón en el checkout y ve el descuento en la línea de la implementación.

## Alcance

- **Incluye:**
  - campo `appliesTo` (`plan` | `setup`) y filtro `setups` (paquetes) en el cupón;
  - cálculo en la cotización y en la compra;
  - el cupón de implementación no deja un descuento pactado en el plan;
  - comprobante con el descuento en la línea de la implementación;
  - formulario y tabla del superadmin;
  - resumen del checkout;
  - cupón `VERANO`, que el superadmin crea desde la pantalla (no va sembrado: es comercial y revisable).
- **Fuera de alcance:**
  - un cupón que descuente plan e implementación a la vez (`both`): se usan dos compras de prueba o un cupón de cada tipo, que hoy no se combinan;
  - implementación a S/ 0 en mensual (Mercado Pago no cobra 0 y el alta nace de ese pago).

## Requisitos (EARS)

Funcionales:
- **R1** — Cuando el superadmin crea o edita un cupón, el sistema debe aceptar `appliesTo` (`plan` por defecto) y, si es `setup`, la lista opcional `setups` (`puesta`, `pro`). Un cupón de implementación siempre dura `once`.
- **R2** — Cuando se cotiza o se compra con un cupón `setup`, el sistema debe:
  - descontar la implementación sobre su precio, después del descuento anual;
  - no tocar el precio del plan;
  - mostrar el descuento en `setup.couponDiscount`.
- **R3** — Si el cupón es `setup` y la compra no lleva implementación, o lleva un paquete que no está en `setups`, el sistema debe responder 400 con el motivo.
- **R4** — Cuando se activa el plan de una compra con un cupón `setup`, el sistema no debe guardar un descuento pactado en la suscripción. El cupo del cupón se reserva y libera como en HU54.
- **R5** — Si con el cupón la implementación de un alta mensual pública queda en 0, el sistema debe responder 400: "En mensual la implementación no puede quedar en 0". En trimestral o anual, la línea en 0 no va a Mercado Pago.
- **R6** — El comprobante del pago debe mostrar el descuento del cupón en la línea de la implementación, no en la del plan.
- **R7** — La web del checkout debe mostrar la línea "Cupón …" dentro del bloque de la implementación cuando el cupón es de implementación.

No funcionales:
- **R8** — Compatibilidad: los cupones que ya existen (sin `appliesTo`) siguen descontando el plan igual que antes.
- **R9** — Seguridad: solo el superadmin crea o edita cupones; el descuento se calcula en el servidor.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1, R9 | Dado el superadmin, cuando crea un cupón como `VERANO` (fijo S/ 100, `setup`, `setups=[puesta]`; en la prueba, `VERANO-HU100`, porque `VERANO` ya existe en la suite de HU54), entonces queda guardado con `duration=once`. Otro rol recibe 403 | e2e de API |
| C2 | R2 | Dada Crece mensual con Puesta y `VERANO`, entonces la implementación es 390 + IGV = 460,20, el plan sigue en 293,82 y la preferencia cobra 460,20 | e2e de API |
| C3 | R3 | Dado `VERANO` con Pro, o en una compra desde la cuenta sin implementación, entonces 400 con el motivo | e2e de API |
| C4 | R4 | Dado el pago aprobado de C2, entonces la empresa no tiene `subscription.discount` y el cupón cuenta un uso | e2e de API |
| C5 | R5 | Dado un cupón de implementación al 100 %: en mensual público, 400; en anual, la preferencia lleva solo el plan | e2e de API |
| C6 | R6 | Dado el pago anual con Puesta y un cupón `setup`, entonces el comprobante lleva el descuento en la línea de la implementación y ninguno en la del plan | e2e de API |
| C7 | R7 | Dada una cotización con `setup.couponDiscount`, entonces el checkout muestra la línea del cupón en el bloque de la implementación | unitaria de frontend |
| C8 | R8 | Las suites e2e de cupones (HU54) siguen pasando sin cambios | e2e de API |

## Supuestos y decisiones por defecto

- Sin `both`, por YAGNI. Con `plan` y `setup` se cubren los dos casos del plan comercial.
- `VERANO` lo crea el superadmin desde la pantalla. Es una decisión comercial pendiente del usuario (`docs/pendientes-usuario.md`).
- Un cupón `setup` de monto fijo usa la moneda indicada, como en HU54.

## Preguntas abiertas

- Ninguna.
