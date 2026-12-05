# HU98 — Implementación obligatoria en el alta pagada · Especificación

Historia: `backlog/hu98-implementacion-obligatoria.md` · Fecha: 2026-12-04 · Estado: aprobada (decisiones D1–D4 del usuario)

## Objetivo

Toda cuenta nueva paga una implementación (Puesta en marcha o Pro) al darse de alta.
En mensual, ese día se cobra solo la implementación y el plan empieza a cobrarse con la suscripción al mes siguiente.
Así la implementación paga la adquisición y nadie queda con la cuenta activa sin haberla pagado.

## Usuarios

- **Visitante que compra en `/checkout`:** elige el plan y la implementación y paga en Mercado Pago.
- **Cliente existente que compra desde su cuenta:** no paga implementación (D4). Puede contratarla igual que hoy.
- **Superadmin:** recibe la tarea de onboarding de cada alta (HU55).

## Alcance

- **Incluye:**
  - regla obligatoria en el checkout público (backend y web);
  - nuevo flujo mensual (hoy solo implementación, luego la suscripción con fecha de inicio futura);
  - correo de bienvenida y pantalla de resultado con el paso de activar la suscripción;
  - textos del checkout.
- **Fuera de alcance:**
  - cupones sobre la implementación (HU100);
  - textos de la landing, la FAQ y las guías (HU101);
  - garantía y cupo (HU102);
  - recordatorios aparte para quien no activa la suscripción (lo cubre el impago de HU51 al vencer el mes);
  - el checkout desde la cuenta, que queda igual.

## Requisitos (EARS)

Funcionales:
- **R1** — Cuando se crea una compra en el checkout público (`POST /public/checkout`) sin `setup`, el sistema debe responder 400 con "Elige un paquete de implementación" y no crear la sesión ni el cobro.
- **R2** — Cuando se cotiza en el checkout público sin `setup` válido, el sistema debe cotizar con la Puesta en marcha.
- **R3** — Cuando la compra pública es mensual, el sistema debe:
  - crear una preferencia de Mercado Pago **solo con la implementación**;
  - crear la suscripción (`preapproval`) del plan con `start_date` a un mes;
  - mandar al comprador a pagar la implementación primero.
- **R4** — Cuando se aprueba el pago de la implementación de una compra mensual pública, el sistema debe:
  - marcar la compra pagada y dar de alta la cuenta (HU47);
  - activar el plan con el periodo pagado hasta la fecha de inicio de la suscripción;
  - marcar la implementación pagada, lo que crea la tarea de onboarding.
- **R5** — Si el pago de la implementación no coincide en monto o moneda con lo cotizado, entonces el sistema no debe dar de alta la cuenta y debe registrar el aviso en el log.
- **R6** — Cuando la compra mensual pública está pagada y la suscripción no está autorizada, la pantalla de resultado y el correo de bienvenida deben ofrecer el enlace para activarla, con la fecha del primer cobro.
- **R7** — Cuando Mercado Pago avisa que la suscripción quedó autorizada, el sistema debe anotarlo en la compra y dejar de ofrecer el enlace.
- **R8** — Cuando la compra pública es trimestral o anual, el sistema debe cobrar plan e implementación en un solo pago, como hoy.
- **R9** — La web del checkout público no debe ofrecer "Lo configuro yo". Debe marcar la Puesta en marcha por defecto y mostrar "Hoy pagas" con el monto real del cobro de hoy.
- **R10** — En mensual, el resumen debe decir que hoy se paga la implementación y que el plan se cobra cada mes desde la fecha de inicio.

No funcionales:
- **R11** — Seguridad: la regla se valida en el servidor y no se salta llamando a la API.
- **R12** — Idempotencia: un aviso repetido del mismo pago no crea dos cuentas, dos periodos ni dos tareas.
- **R13** — Compatibilidad: las compras desde la cuenta, las renovaciones, las subidas, los add-ons y las sesiones ya creadas con el flujo de HU55 siguen funcionando igual.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1, R11 | Dado un `POST /public/checkout` sin `setup`, cuando se procesa, entonces responde 400 y no hay sesión | e2e de API |
| C2 | R2 | Dada una cotización pública sin `setup`, entonces trae `setup.id = puesta` | e2e de API (`test/onboarding.e2e-spec.ts`) |
| C3 | R3 | Dada una compra pública mensual Crece con Puesta, cuando se crea, entonces la preferencia tiene un solo ítem con el total de la implementación, el `preapproval` lleva `start_date` a un mes y `redirectUrl` es el de la preferencia | e2e de API |
| C4 | R4, R12 | Dado el pago aprobado de la implementación de esa compra, cuando llega dos veces, entonces la sesión queda pagada, se da de alta una sola vez con `currentPeriodEnd` igual a la fecha de inicio y la implementación queda pagada una vez | e2e de API |
| C5 | R5 | Dado un pago de implementación por otro monto, entonces la sesión no pasa a pagada | e2e de API |
| C6 | R6, R7 | Dada la compra pagada sin autorizar, cuando se consulta el estado, entonces trae el enlace de la suscripción y su fecha. Tras el aviso `authorized`, ya no lo trae | e2e de API + unitaria de frontend |
| C7 | R8 | Dada una compra pública anual con Puesta en marcha, entonces la preferencia lleva plan e implementación | e2e de API (prueba C1 de HU55 en `test/onboarding.e2e-spec.ts`) |
| C8 | R9, R10 | Dado el checkout público, entonces no hay opción "Lo configuro yo", la Puesta viene marcada y en mensual "Hoy pagas" es el total de la implementación | unitaria de frontend |
| C9 | R13 | Dada una compra desde la cuenta, mensual con implementación, entonces sigue el flujo de HU55 (suscripción primero y la implementación aparte) | e2e de API |
| C10 | R3, R4 | **[usuario]** Pago real en sandbox de Mercado Pago: la implementación se cobra, se crea la cuenta, la suscripción con `start_date` futuro se autoriza y no cobra hoy | manual |

## Supuestos y decisiones por defecto

- El plan empieza a cobrarse **un mes calendario** después de crear la compra. La fecha se fija al crear la compra: si el cliente paga días después (PagoEfectivo), el primer mes es un poco más corto. Esto reemplaza `SETUP_PLAN_START_DAYS` del plan comercial: no hace falta una variable.
- Un comprador que ya tiene cuenta y entra al checkout público también paga la implementación. Los clientes existentes compran desde su cuenta (D4). Saltarse la regla por correo permitiría saber si un correo tiene cuenta.
- Si la suscripción no se autoriza, al vencer el periodo entra el impago de HU51 (`markPastDue`). No se crea un recordatorio nuevo.

- La regla se apaga con `CHECKOUT_SETUP_REQUIRED=false`. Es una vuelta atrás rápida sin deploy de código y vuelve al flujo opcional de HU55. Las suites e2e de HU46–HU78 la apagan para seguir probando la mecánica de cobro del plan solo.

## Preguntas abiertas

- Ninguna que bloquee. Pendiente de comprobar en sandbox (C10): que Mercado Pago acepte `start_date` futuro en un `preapproval` pendiente y no cobre al autorizarlo.
