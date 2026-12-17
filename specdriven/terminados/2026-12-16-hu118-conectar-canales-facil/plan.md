# HU118 — Plan

## Backend

### Errores y conexión pendiente
1. `shared/meta-errors.ts`: `friendlyMetaError`. Se usa en los dos callbacks de OAuth.
2. `channel-health/channel-oauth-pending.ts`: paso pendiente cifrado, con TTL de 15 min y limitado a la empresa.

### Unicidad entre empresas
3. `MetaTokenHealthService`, dos funciones nuevas:
   - `findElsewhere`
   - `releaseElsewhere`

### Callbacks y servicios
4. Messenger:
   - el callback guarda el paso pendiente y redirige a `ms_oauth=select`;
   - en el servicio, `pendingPages` y `connectPending`, que responde 409 o mueve la cuenta;
   - en el controlador, `GET/POST oauth/pending/:id`.
5. Instagram:
   - el callback usa `connectFromOAuth`;
   - si hay conflicto, redirige a `ig_oauth=conflict&pending`;
   - `POST oauth/pending/:id/confirm`.

### Permisos y canales
6. `assertSuperAdmin` en el alta manual y en `webhook-url`; `stripTechnicalFields` al editar.
7. `ChannelsController`: `GET /channels/overview` y `GET /channels/first-message`.

## Frontend

### Piezas nuevas
8. Variables de color de canal en `styles.scss`.
9. `shared/channel-connect-wizard.ts` (asistente).
10. `pages/settings/ms-page-picker.ts` (selector de Páginas).
11. `pages/settings/channels-overview.ts` (tarjeta "Canales").

### Cambios en pantallas existentes
12. Reescritura de `instagram-settings.ts` y `messenger-settings.ts`:
    - sin webhook ni alta manual;
    - edición solo del nombre;
    - manejo de `conflict` y `select`.
13. `/admin/channels`, solo SUPERADMIN: webhooks y URL de cumplimiento.
