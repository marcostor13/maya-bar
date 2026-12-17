# HU117 — Plan

1. `shared/meta-signed-request.ts`: valida HMAC-SHA256 en tiempo constante, con varios secretos.
2. `channel-health/`:
   - `MetaDataDeletion` (colección `meta_data_deletions`);
   - `MetaComplianceService`: `deauthorize`, `requestDeletion` y `status`, usando `MetaTokenHealthService.markNeedsReconnect` para el aviso;
   - `MetaComplianceController` (rutas públicas).
3. `oauthUserId` en los esquemas de Instagram y Messenger, guardado en los callbacks de OAuth (`MessengerOAuthService.fetchUserId`).
4. `unsubscribeWebhook` en `InstagramService` y `MessengerService`; llamarlo desde `remove` si nadie más usa la cuenta.
5. Texto del diálogo de eliminación en Configuración.
