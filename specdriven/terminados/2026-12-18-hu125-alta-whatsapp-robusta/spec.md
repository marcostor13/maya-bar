# HU125 — Alta de WhatsApp robusta y guiada · Especificación

Historia: `backlog/hu125-alta-whatsapp-robusta.md` · Fecha: 2026-12-18 · Estado: aprobada

## Objetivo

Que conectar WhatsApp con el Embedded Signup de Meta termine siempre en un estado claro: conectado y
recibiendo, o con un aviso de qué falta y un botón para resolverlo. Hoy un cierre con la X, un fallo
de registro o un webhook no suscrito pasan en silencio.

## Usuarios

- Dueño / admin de la empresa: conectar su número sin soporte y saber qué falta (revisión, pago, PIN).
- Superadmin: ver en el servidor qué pasó en cada alta.

## Alcance

- Incluye: aviso previo, eventos del popup (cancel/error/finish), registro en servidor, alta pendiente,
  webhooks de cuenta de Meta, estado de Meta en la tarjeta, PIN por cuenta, reintentar registro y webhook,
  asistente posterior, guía.
- **Fuera de alcance:** completar el alta sin el código usando un token propio de Maya (requiere probar
  con cuenta real si la WABA queda compartida con el negocio de Maya); procesar `automatic_events`.

## Requisitos (EARS)

- **R1** — Antes de abrir Meta, la pantalla debe indicar qué botón pulsar al final y que el método de pago se agrega después.
- **R2** — Cuando el popup envíe CANCEL o ERROR, el sistema debe mostrar un aviso con el paso o el mensaje de Meta y registrar el evento en el servidor (sin tokens).
- **R3** — Si Meta envió FINISH pero no llegó el código, el sistema debe guardar un alta pendiente y mostrar «Falta un paso» con un botón para terminar, también al volver a la pantalla (24 h).
- **R4** — Cuando llegue un webhook `account_update` PARTNER_APP_INSTALLED o PARTNER_ADDED firmado, el sistema debe registrarlo y marcar como confirmada el alta pendiente de esa WABA.
- **R5** — Al conectar, el sistema debe guardar si el número quedó registrado y si el webhook quedó suscrito, con el error; la tarjeta debe mostrarlo con «Reintentar».
- **R6** — Al conectar un número nuevo, el sistema debe registrar el número con un PIN de 6 dígitos aleatorio por cuenta, guardarlo cifrado y nunca devolverlo salvo al pedirlo un admin (con auditoría).
- **R7** — Si Meta rechaza el registro porque el número ya tiene otro PIN, el sistema debe probar el PIN heredado (`112233`) y, si no sirve, pedirle el PIN al usuario.
- **R8** — La tarjeta debe mostrar el estado de Meta: revisión de la empresa, nombre visible, calidad, límite de mensajes, método de pago y primer mensaje recibido, con «Actualizar».
- **R9** — Cuando lleguen webhooks firmados `account_review_update`, `phone_number_name_update` o `phone_number_quality_update`, el sistema debe actualizar el estado guardado y avisar a la empresa por push.
- **R10** — Tras conectar, el sistema debe abrir el asistente de puesta en marcha (agente IA y mensaje de prueba).
- **R11** — Seguridad: endpoints con `JwtAuthGuard` + roles de gestión; webhooks de cuenta solo con firma válida; nada cruza tenants.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1, R2, R3, R10 | Dado el popup de Meta, cuando envía CANCEL/ERROR/FINISH sin código, entonces se ve el aviso correcto, se registra el evento y queda el alta pendiente; tras conectar se abre el asistente | prueba unitaria frontend |
| C2 | R2, R3, R4 | Dado un evento del alta, cuando se envía al servidor, entonces se guarda; el pendiente se lista solo para su empresa y desaparece al conectar; un `account_update` firmado lo marca confirmado | e2e de API |
| C3 | R5, R6, R7 | Dado un alta, cuando se conecta, entonces se registra con PIN aleatorio cifrado, se guarda el estado de registro y webhook; con PIN distinto prueba el heredado y si falla pide el PIN; reintentar con PIN funciona | unitaria backend + e2e |
| C4 | R8, R9 | Dado una cuenta, cuando se actualiza el estado o llega un webhook firmado de revisión/nombre/calidad, entonces se guarda y se avisa; sin firma se descarta | unitaria backend + e2e |
| C5 | R11 | Un usuario de otra empresa no ve el pendiente ni el PIN; un rol sin gestión recibe 403 | e2e |
| C6 | — | **[usuario]** Suscribir en la app de Meta los campos de webhook nuevos y probar el alta con un número real | manual |

## Supuestos y decisiones por defecto

- El botón final del ES v4 en español es «Ir a la configuración de la función» (= «Continue to feature setup»).
- PIN heredado de cuentas anteriores: `112233`.
- Los eventos del alta se guardan 7 días (TTL).

## Preguntas abiertas

- Ninguna bloqueante (completar sin código queda como pendiente de prueba real).
