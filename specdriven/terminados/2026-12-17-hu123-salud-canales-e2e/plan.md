# HU123 · Plan
1. `channel-health/channels-health.service.ts`: cuentas de los tres canales, conversaciones por cuenta, agregación de mensajes de 30 días (último recibido, último envío correcto y fallos de 24 h) y `stale`. El servidor solo informa si cada secreto o ID existe (booleanos). Se ordena primero lo que hay que mirar.
2. `admin-channels-health.controller.ts`, solo SUPERADMIN (`assertRole`), registrado en `ChannelHealthModule` con el modelo `Tenant`.
3. `instagram.service` / `messenger.service`: lanzan un error si no hay token y `NODE_ENV=production`.
4. Frontend `admin/channels-admin.ts`: tabla con insignias, chips de configuración y «Actualizar».
5. Pruebas: e2e `channels-flow` y `channels-oauth`, unitarias del modo producción, `channels-admin.spec`.
6. Documentación: `notas-revisor.md`, `instagram-dm-setup.md`, `messenger-setup.md` y `pendientes-usuario.md`.
