# HU116 — Tokens de Meta cifrados, renovados solos y nunca en el navegador

## Historia

**Como** empresa que conecta Instagram, Messenger o WhatsApp,
**quiero** que mis accesos estén protegidos y no caduquen sin aviso,
**para** no dejar de recibir mensajes y no exponer el acceso a mis cuentas.

## Contexto (estado actual)

- `pageAccessToken` (Instagram y Messenger) y `waAccessToken` (WhatsApp) se guardan en texto plano.
- `findAll` de las tres cuentas devuelve el token al frontend (`accounts.model.ts:103,124`; nota B4 de HU109).
- Instagram usa tokens de unos 60 días, sin renovación automática: solo el botón "Renovar token".
  - En producción, `lapeluqueriakids.pe` y `marcostorresalarcon` (otra empresa) vencen el 29 y el 30/12/2026.
- Si falla el canje por el token largo, se guarda el token corto, que muere en 1 h y no se puede renovar.
- Un token revocado (error 190: se cambió la contraseña o se quitó el acceso) no cambia el estado de la cuenta: los envíos fallan sin explicación.

## Propuesta

1. Cifrar los tokens en reposo con la misma utilidad que el correo y el 2FA.
   - Migración que cifra los existentes.
   - `select: false` en el esquema.
2. Las respuestas al frontend nunca incluyen tokens; solo `hasToken` y `tokenExpiresAt`. Revisar también la auditoría y los logs.
3. Tarea diaria de renovación de Instagram (`ig_refresh_token`) cuando falten menos de 15 días.
   - Si falla, guardar `lastError`.
   - Notificación interna y correo a los admin de la empresa: "Reconecta tu Instagram".
4. En el OAuth, si el canje por el token largo falla, no guardar la cuenta y mostrar un error claro.
5. Estado de salud por cuenta: `ok | expiring | needs_reconnect | error`.
   - Se actualiza con el error 190, con la renovación y con la verificación diaria (`/debug_token`; `/me` en Instagram).
6. Los tokens de Página de Messenger no caducan, pero se revocan: la misma verificación diaria lo detecta.

## Criterios de aceptación (borrador)

- C1: `GET /instagram-accounts`, `/messenger-accounts` y `/whatsapp-accounts` no devuelven ningún token (prueba que busca las claves).
- C2: en la base, el token se guarda cifrado; la migración deja las cuentas existentes funcionando.
- C3: una cuenta que vence en 10 días se renueva en la tarea diaria (fecha simulada) y se actualiza `tokenExpiresAt`.
- C4: si la renovación falla, la cuenta queda en `needs_reconnect`, se ve en Configuración y los admin reciben un aviso.
- C5: un envío que devuelve el error 190 pasa la cuenta a `needs_reconnect`.
- C6: un OAuth sin token largo no crea la cuenta y vuelve con `reason`.
- C7 **[usuario]**: tras el despliegue, las dos cuentas que vencen a fin de diciembre quedan renovadas.
