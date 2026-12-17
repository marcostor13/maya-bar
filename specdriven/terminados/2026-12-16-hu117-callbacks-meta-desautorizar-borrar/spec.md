# HU117 — Desautorización y borrado de datos · Especificación

- **Historia:** `backlog/hu117-callbacks-meta-desautorizar-borrar.md`
- **Fecha:** 2026-12-16
- **Estado:** aprobada

## Objetivo

Cumplir las dos URL que Meta exige a una app en modo Activo: desautorizar y borrar datos. Además, que eliminar una cuenta en Maya la desuscriba en Meta.

## Alcance

- **Incluye:**
  - `POST /meta/deauthorize` y `POST /meta/data-deletion`, públicos, con `?platform=instagram|facebook`;
  - página pública de estado;
  - registro de solicitudes;
  - `oauthUserId` en las cuentas;
  - desuscribir al eliminar una cuenta.
- **No incluye:**
  - borrar conversaciones: son datos de la empresa, según sus páginas legales (HU105);
  - WhatsApp: Embedded Signup no usa estas URL.

## Requisitos (EARS)

- **R1:** Cuando llega un `signed_request` cuya firma valida con el secreto de la app de esa plataforma, el sistema debe:
  - desactivar en todas las empresas las cuentas de ese usuario (`oauthUserId`, o `igBusinessAccountId` en Instagram);
  - borrar su token;
  - marcarlas `needs_reconnect`;
  - avisar a los admin.
- **R2:** Si el `signed_request` no valida, el sistema debe responder 400 sin tocar nada.
- **R3:** En una solicitud de borrado, el sistema debe además:
  - borrar el usuario y el nombre de la Página;
  - guardar la solicitud;
  - responder `{ url, confirmation_code }`.
- **R4:** `GET /meta/data-deletion/:code` debe mostrar el estado en una página pública, o 404.
- **R5:** Al eliminar una cuenta en Maya, si ninguna otra empresa la usa, el sistema debe quitar su suscripción en Meta (`DELETE subscribed_apps`). El diálogo explica qué pasa con las conversaciones.
- **R6:** Las conexiones por OAuth deben guardar `oauthUserId`:
  - Instagram: el `user_id` del canje;
  - Facebook: el `/me` del token de usuario.

## Criterios de aceptación

| # | Req. | Verificación |
|---|---|---|
| C1 | R1, R2 | e2e: un `signed_request` inválido devuelve 400 y no cambia nada; uno válido de Instagram desactiva la cuenta y borra el token |
| C2 | R3, R4 | e2e: el borrado de Facebook devuelve `url` y código; la Página pierde token y datos de perfil; la URL muestra el estado; un código inexistente devuelve 404 |
| C3 | R5 | e2e: `DELETE /messenger-accounts/:id` llama a `unsubscribeWebhook` |
| C4 | — | Unitaria: firma con cualquiera de los secretos; se rechazan firmas ajenas, otro algoritmo, formato roto y falta de `user_id` |
| C5 | — | **[usuario]** Poner las URL en Meta y que la prueba de Meta pase |
