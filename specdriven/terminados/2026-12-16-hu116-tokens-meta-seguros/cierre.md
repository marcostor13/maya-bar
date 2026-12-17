# HU116 — Cierre

Fecha: 2026-12-16 · Estado: **terminada con pendientes del usuario**

## Qué se hizo

### Cifrado y respuestas de la API
- Los tokens de Instagram (`pageAccessToken`), Messenger (`pageAccessToken`) y WhatsApp (`waAccessToken`) se guardan cifrados en reposo:
  - AES-256-GCM (`SecretBox`, prefijo `v1:`), con getters y setters de Mongoose;
  - un token antiguo en texto plano se sigue leyendo;
  - al arrancar, una migración idempotente cifra los que quedan en claro.
- Las respuestas de las tres cuentas ya no llevan `pageAccessToken`, `waAccessToken` ni `waAppSecret`. En su lugar va `hasToken`.
- Si se edita una cuenta con el token vacío, el guardado no se toca.

### Renovación y estado del acceso
- Cron diario a las 03:15 (hora de Lima): renueva los tokens de Instagram que vencen en menos de 15 días. Si falla, o si el token ya venció:
  - marca la cuenta `needs_reconnect` y guarda `lastError`;
  - avisa una sola vez por incidente: push a la empresa y correo a los TENANT_ADMIN.
- Si un envío por Instagram o Messenger devuelve el error 190, la cuenta queda en "Reconectar".
- Al reconectar o renovar, la cuenta vuelve a "Funcionando".
- El OAuth de Instagram ya no guarda cuentas con el token corto de 1 hora.

### Interfaz
- `app-channel-health-badge` muestra el estado con texto e icono: Funcionando, Vence pronto, Reconectar o Sin token.
- Las tarjetas de Instagram y Messenger tienen una alerta con el botón "Reconectar".
- Los botones de solo icono ahora llevan `aria-label` y cada acción tiene su propio icono.
- Placeholder en el campo del token: "Guardado · déjalo vacío para no cambiarlo".

## Verificación

**Mecánica:**
- build backend y frontend;
- lint;
- 406 pruebas unitarias del backend;
- e2e: 69 en las suites afectadas, más `meta-tokens.e2e` (migración y respuesta sin tokens);
- 73 pruebas de frontend.

**Independiente (spec-verifier):** 7 CUMPLE · 1 PARCIAL · 1 [usuario].

| Hallazgo | Estado |
|---|---|
| Filtro de la migración: el setter convertía `$nin:['']` y contaba los tokens vacíos en cada arranque | Corregido: ahora lee la colección cruda |
| No había prueba de la migración | Corregido: `test/meta-tokens.e2e-spec.ts` |
| Fallo al descifrar sin registro; la clave no estaba documentada como fija | Corregido: error en el log y nota en `.env.example` |
| Faltaba `aria-label` en el token de WhatsApp | Corregido |
| `.lean()` futuro sobre tokens | Riesgo aceptado: hoy ninguna lectura de token usa lean; el comentario está en `token-crypt.ts` |
| Verificación diaria con `/debug_token` (Messenger) | Pendiente: pasa a HU123 (salud de canales) |
| `waAccessToken` antiguo en `tenant-config` (`GET /settings`) | Pendiente: fuera de alcance, configuración heredada |
| Push a todo el equipo, no solo a los admin | Aceptado: el correo va solo a los admin |

## Riesgos al desplegar — **[usuario]**
1. **Respaldo antes de desplegar.** Hay que respaldar las colecciones `whatsappaccounts`, `instagramaccounts` y `messengeraccounts`. Si se vuelve a una versión anterior después de la migración, el código viejo enviaría el token cifrado y fallarían los envíos.
2. **No cambiar ni agregar `EMAIL_ENCRYPTION_KEY`, ni rotar `JWT_SECRET`.** Producción usa `JWT_SECRET` como clave; si cambia, hay que reconectar todas las cuentas.
3. **C9:** desplegar antes del 29/12. A la mañana siguiente, revisar en el log la línea "Tokens de Instagram: N renovados". Si no aparece, usar "Renovar acceso" en cada tarjeta.
