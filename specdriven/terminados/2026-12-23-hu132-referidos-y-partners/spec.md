# HU132 — Programa de referidos y página de partners · Especificación

Historia: `backlog/hu132-referidos-y-partners.md` · Fecha: 2026-12-22 · Estado: aprobada

## Objetivo

Los clientes contentos son el canal más barato. Darles un enlace propio, con beneficio para
ambos lados y premio automático, convierte cada recomendación en una venta medible. Las
agencias necesitan una página que explique cómo sumarse.

## Usuarios

- Administrador de una empresa cliente (TENANT_ADMIN): ve y comparte su enlace, ve sus referidos y meses ganados.
- Comprador recomendado: entra por el enlace y ve el descuento ya aplicado en el checkout.
- SUPERADMIN: ve todos los referidos y cuáles quedaron con premio por aplicar a mano.
- Agencia: lee `/partners` y escribe por WhatsApp.

## Alcance

- Incluye: cupón de referido por empresa (se crea al primer uso), enlace
  `/checkout?cupon=<código>&utm_source=referido&utm_medium=referral`, registro del referido al
  completarse el alta pagada, premio de 1 mes, panel en «Mi plan», lista para SUPERADMIN y página
  `/partners` prerenderizada con su entrada en el sitemap y en el pie.
- **Fuera de alcance:** pago automático de comisiones a agencias (se liquida a mano); panel de
  comisiones para agencias; premios por renovaciones o compras siguientes del referido.

## Requisitos (EARS)

- **R1** — Cuando un TENANT_ADMIN abre su programa de referidos, el sistema debe devolver su código
  (creándolo una sola vez si no existe), su enlace y la lista de referidos con su estado.
- **R2** — El cupón de referido debe dar 15 % de descuento en el primer pago del plan
  (`duration: once`, `appliesTo: plan`) y llevar `referrerTenantId`.
- **R3** — Cuando una empresa paga por primera vez su plan con un cupón de referido (nueva o que
  estaba en prueba), el sistema debe registrar el referido una sola vez por sesión de pago y una
  sola vez por empresa recomendada (idempotente). En el alta mensual con implementación, el primer
  pago del plan es el primer cobro de la suscripción: pagar solo la implementación no premia.
- **R4** — Cuando se registra el referido y la empresa que recomienda tiene suscripción activa con
  fin de periodo y sin cobro automático de Mercado Pago, el sistema debe sumar 1 mes a su
  `currentPeriodEnd` y marcar el referido `credited`.
- **R5** — Si la empresa que recomienda tiene cobro automático, no está activa o no tiene fin de
  periodo, entonces el referido debe quedar `pending` para aplicarlo a mano.
- **R6** — Si el cupón es de la misma empresa que compra, o la compra es renovación, subida o
  add-on, entonces no debe registrarse referido.
- **R7** — Un fallo al registrar el referido no debe impedir el alta del cliente (se registra en el log).
- **R8** — Cuando un SUPERADMIN pide la lista de referidos, el sistema debe devolverlos con las
  empresas y el estado; otros roles reciben 403.
- **R9** — La página `/partners` debe estar prerenderizada, con título y descripción, la comisión
  (20 % de la implementación y 20 % de las mensualidades por 12 meses), los pasos y un botón de
  WhatsApp con mensaje propio.
- **R11** — Si una empresa que ya contrató un plan (o la dueña del código) intenta usar un cupón de
  referido desde su cuenta, o sin sesión con el correo de su administrador, entonces el sistema debe rechazarlo: el descuento es solo para el primer pago.
- **R12** — Si la empresa es la demo pública o una sub-cuenta de una agencia con marca blanca, entonces
  el sistema no debe crear ni devolver código, y «Mi plan» no debe mostrar la sección.
- **R13** — Cuando un SUPERADMIN marca un premio pendiente como aplicado, el sistema debe dejarlo
  `credited` una sola vez, con quién y cuándo. No cambia el periodo: el mes se compensó por fuera.
- **R14** — Cuando se suma el mes gratis, el sistema debe mover también el fin de periodo cotizado de
  las subidas de plan aún sin aplicar de esa empresa, para que un pago en curso siga siendo válido.
- **R15** — Si el proceso cae después de sumar el mes y antes de anotarlo, entonces el referido debe
  cerrarse solo como `credited`, sin que se pueda compensar otra vez.
- **R16** — Si el fin de periodo cambia mientras se suma el mes o se activa una renovación, entonces
  el sistema debe recalcular con el fin nuevo, sin perder ninguno de los dos.
- **R10** — Seguridad: el `tenantId` sale siempre del JWT; solo TENANT_ADMIN ve su programa.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1, R2 | Dada una empresa sin código, cuando pide su programa dos veces, entonces se crea un solo cupón 15 % once/plan con `referrerTenantId` y ambas respuestas traen el mismo código | unitaria `referrals.service.spec.ts` |
| C2 | R3, R4 | Dada una sesión nueva pagada con cupón de referido y referente activo sin MP, cuando se procesa, entonces se crea el referido `credited` y `currentPeriodEnd` sube 1 mes | unitaria |
| C3 | R3 | Dado el mismo aviso repetido, cuando se procesa otra vez, entonces no suma otro mes | unitaria |
| C4 | R5 | Dado referente con `mpPreapprovalId`, entonces el referido queda `pending` y no cambia el periodo | unitaria |
| C5 | R3, R6 | Dado cupón propio, renovación, subida o add-on, entonces no se registra nada; una empresa en prueba que paga sí se registra, y nunca dos veces | unitaria + e2e |
| C6 | R7 | Dado un error del servicio de referidos, cuando corre el alta, entonces el alta termina | unitaria de `account-provisioning` |
| C7 | R8, R10 | Rol distinto de SUPERADMIN en la lista admin → 403; rol distinto de TENANT_ADMIN en «mi programa» → 403 | unitaria del controlador |
| C8 | R1 | El panel de «Mi plan» muestra el enlace y copia al portapapeles con toast | unitaria `referrals-panel.spec.ts` |
| C9 | R9 | `/partners` está en las rutas, en el prerender y en el sitemap, y su botón de WhatsApp lleva mensaje propio | unitaria + build |
| C10 | R11 | Dada una empresa con plan contratado, o la dueña del código, cuando cotiza o paga con un cupón de referido, entonces recibe 400; una en prueba sí puede usarlo. Igual en el checkout público con el correo de su administrador | unitaria `referrals-coupon.spec.ts` + e2e `referrals.e2e-spec.ts` |
| C11 | R2 | Dada un alta mensual pública con implementación (HU98), cuando llega el primer cobro del plan, entonces el 15 % sigue vigente, y termina antes del segundo | e2e `referrals.e2e-spec.ts` |
| C12 | R12 | Dada la demo o una sub-cuenta con marca blanca, cuando pide su programa, entonces no se crea cupón y el panel no se muestra | unitaria + e2e + `referrals-panel.spec.ts` |
| C13 | R13 | Dado un premio pendiente, cuando el SUPERADMIN lo marca aplicado, entonces queda `credited`; repetirlo da 409 y otro rol 403 | unitaria + e2e |
| C14 | R14 | Dada una subida de plan abierta, cuando se suma el mes, entonces su periodo cotizado es el nuevo | unitaria + e2e |
| C15 | R3 | Dada un alta mensual con implementación, cuando se paga la implementación o un cobro es rechazado, entonces no hay premio; con el primer cobro aprobado hay uno, y los siguientes no suman | unitaria + e2e |
| C16 | R15 | Dada una caída justo después de sumar el mes, cuando se abre la lista o se marca aplicado, entonces queda `credited` y marcarlo da 409 | unitaria |
| C17 | R16 | Dado un premio que entra durante una renovación (o al revés), entonces el fin de periodo refleja ambos | unitaria + e2e |

## Supuestos y decisiones por defecto

- Beneficio del recomendado: 15 % en el primer pago del plan (no en la implementación).
- Premio: 1 mes por referido pagado, sin tope.
- R12, R13, R14 y el premio por empresas en prueba: decididos por el usuario el 2026-12-23.
- Premio con el primer cobro real del plan, R15 y R16: decididos por el usuario el 2026-12-23.
- Comisión de agencias según `docs/plan-clientes-implementacion.md` §4.4; se liquida a mano.

## Preguntas abiertas

- Ninguna bloqueante. El usuario puede cambiar porcentajes después.
