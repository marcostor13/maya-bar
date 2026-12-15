# HU113 — Público de compradores en Meta Ads · Especificación

Historia: `backlog/hu113-publico-compradores-meta.md` · Fecha: 2026-12-14 · Estado: aprobada

## Objetivo

La API de conversiones (HU109) solo acepta eventos de los últimos 7 días y solo de chats con
`ctwa_clid`. Para que Meta aprenda de TODOS los clientes que compraron, la empresa sube la
lista de compradores (teléfonos con hash SHA-256) como público personalizado de su cuenta
publicitaria. Con ese público crea en Meta un público similar o lo excluye de sus anuncios.

## Usuarios

- Admin / gerente de la empresa (roles que gestionan WhatsApp).

## Alcance

- Incluye: elegir la cuenta publicitaria (lista sacada del token del número), crear el
  público "Compradores — Maya CRM", subir los teléfonos de los contactos con alguna
  oportunidad ganada, resincronizar cada día y a demanda, ver estado y último error.
- **Fuera de alcance:** crear el público similar o anuncios (lo hace el usuario en Meta);
  correos como identificador; quitar del público a quien deja de ser comprador.

## Requisitos (EARS)

- **R1** — Cuando el usuario pide las cuentas publicitarias de un número conectado, el
  sistema debe listarlas (id, nombre, estado) con el token de ese número.
- **R2** — Cuando el usuario activa el público con una cuenta publicitaria, el sistema debe
  crear el público personalizado (si no existe ya para esa cuenta) y subir los compradores.
- **R3** — El sistema debe subir solo el hash SHA-256 del teléfono normalizado (dígitos con
  código de país, sin `+` ni espacios); nunca el número en claro, nombre ni correo.
- **R4** — Cada día y cuando el usuario pulse "Sincronizar ahora", el sistema debe volver a
  subir los compradores de las cuentas con el público activo, en lotes de hasta 10.000.
- **R5** — Si Meta rechaza (términos de públicos sin aceptar, permisos, cuenta inválida),
  entonces el sistema debe guardar y mostrar un error accionable (con el enlace a los
  términos cuando corresponde) sin romper nada más.
- **R6** — Si el usuario desactiva el público, el sistema debe dejar de sincronizar (el
  público queda en Meta).
- **R7** (seguridad) — Solo roles de gestión (`MANAGE_ROLES`) y el tenant del JWT; el id de
  la cuenta publicitaria se valida (solo dígitos, con o sin `act_`).

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | Dado un número con token, cuando se listan cuentas, entonces se llama a `/me/adaccounts` y se devuelven id, nombre y estado | unitaria |
| C2 | R2 | Dado activar con `act_123`, cuando no hay público, entonces se crea en `/act_123/customaudiences` y se guarda su id | unitaria |
| C3 | R3 | Los datos enviados a `/{audience}/users` son hashes SHA-256 de `51999888777` (64 hex), sin el número en claro | unitaria |
| C4 | R4 | Con 12.000 compradores se envían 2 lotes; el contador y la fecha quedan guardados | unitaria |
| C5 | R5 | Meta responde error de términos → se guarda `lastError` con el enlace de términos y no lanza en el cron | unitaria |
| C6 | R6 | Desactivar → `enabled: false` y el cron la ignora | unitaria |
| C7 | R7 | DTO rechaza `act_abc`; endpoints con `assertRole(MANAGE_ROLES)` | unitaria DTO + revisión |
| C8 | R1–R6 | En Configuración → WhatsApp se elige la cuenta, se activa, se sincroniza y se ve estado/errores con toasts | prueba de frontend |
| C9 | — | Aceptar los términos de públicos personalizados en la cuenta publicitaria **[usuario]** | `docs/meta-conversiones-whatsapp.md` |

## Supuestos y decisiones por defecto

- Comprador = contacto con al menos una oportunidad en estado `won` y teléfono válido.
- Se reenvía la lista completa en cada sincronización: Meta descarta duplicados y la lista
  es pequeña frente al límite.
- El token es el del número de WhatsApp (ya trae `ads_management`).

## Preguntas abiertas

- Ninguna.
