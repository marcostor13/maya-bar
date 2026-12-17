# HU116 — Tokens de Meta seguros · Especificación

Historia: `backlog/hu116-tokens-meta-seguros.md` · Fecha: 2026-12-16 · Estado: aprobada

## Objetivo

Que los tokens de Instagram, Messenger y WhatsApp no se puedan leer de la base de datos ni del navegador, que Instagram se renueve solo y que una cuenta que perdió el acceso se vea como "Reconectar" con aviso a los admin.

## Alcance

- Incluye:
  - cifrado en reposo de `pageAccessToken` (Instagram y Messenger) y `waAccessToken` (WhatsApp), con lectura tolerante de los tokens en claro que ya existen y migración al arrancar;
  - respuestas sin tokens;
  - renovación diaria de Instagram;
  - estado de salud (`health`) en Instagram y Messenger;
  - error 190 al enviar → `needs_reconnect`;
  - OAuth de Instagram sin token largo → no se guarda.
- **Fuera de alcance:** tokens de `tenant-config` (configuración antigua), salud de WhatsApp (ya tiene su propio estado), interfaz nueva de canales (HU118: aquí solo se muestran el estado y el aviso en las tarjetas actuales).

## Requisitos (EARS)

- **R1** — El sistema debe guardar los tokens cifrados (AES-256-GCM, `SecretBox`) y descifrarlos al leerlos. Un token antiguo en claro se sigue leyendo y se cifra al arrancar.
- **R2** — Ninguna respuesta JSON de las cuentas de Instagram, Messenger o WhatsApp debe incluir tokens ni secretos. En su lugar va `hasToken`.
- **R3** — Al editar una cuenta, un token vacío no debe borrar el guardado.
- **R4** — Cada día a las 03:15 (Lima), el sistema debe renovar los tokens de Instagram activos que venzan en menos de 15 días.
- **R5** — Si la renovación falla o el token venció, la cuenta debe quedar `health: 'needs_reconnect'` con `lastError`, y se avisa a los admin de la empresa (push y correo) una sola vez por incidente.
- **R6** — Si un envío por Instagram o Messenger devuelve el error 190 (token inválido), la cuenta debe pasar a `needs_reconnect`.
- **R7** — Si el canje por el token largo de Instagram falla, el OAuth no debe guardar la cuenta y debe volver con un `reason` claro.
- **R8** — Las tarjetas de Configuración deben mostrar el estado ("Funcionando", "Vence pronto", "Reconectar") con texto e icono, sin pulsar nada.

## Criterios de aceptación

| # | Req. | Verificación |
|---|---|---|
| C1 | R2 | Unitaria: `toJSON` de las tres cuentas sin `pageAccessToken` / `waAccessToken` / `waAppSecret`, con `hasToken` |
| C2 | R1 | Unitaria: guardar cifra (`v1:`), leer descifra, un valor en claro se lee igual; la migración cifra los existentes |
| C3 | R4 | Unitaria: una cuenta que vence en 10 días se renueva; una que vence en 40 no |
| C4 | R5 | Unitaria: si la renovación falla → `needs_reconnect`, `lastError` y un aviso; un segundo fallo no vuelve a avisar |
| C5 | R6 | Unitaria: un error 190 al enviar marca la cuenta |
| C6 | R7 | Unitaria del callback: sin token largo no se crea la cuenta |
| C7 | R3 | Unitaria: `update` con token vacío no lo toca |
| C8 | R8 | Prueba de frontend: el estado se ve en la tarjeta |
| C9 | — | **[usuario]** Las dos cuentas que vencen el 29 y 30/12 quedan renovadas tras el despliegue |
