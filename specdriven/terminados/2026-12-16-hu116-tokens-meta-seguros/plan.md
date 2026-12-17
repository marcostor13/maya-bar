# HU116 — Plan

1. `shared/token-crypt.ts`:
   - `sealToken` / `openToken` (SecretBox con `EMAIL_ENCRYPTION_KEY` || `JWT_SECRET`, tolerante a texto plano);
   - `hideTokens` para `toJSON`.
2. Esquemas: `get`/`set` en `pageAccessToken` / `waAccessToken`, y `toJSON` sin secretos.
   - Instagram y Messenger: `health`, `lastError`, `lastErrorAt`, `healthNotifiedAt`.
3. `MetaTokenHealthService` (en `InstagramAccountsModule`):
   - cron de renovación;
   - `markNeedsReconnect(channel, id, error)` con aviso (PushService + MailService a los TENANT_ADMIN activos);
   - `onModuleInit` cifra los tokens en claro.
4. `ConversationsService.deliver`: ante el error 190 de Instagram o Messenger, llama a `markNeedsReconnect`.
5. Instagram OAuth callback: sin token largo → error.
6. `update` de las tres cuentas: quitar los tokens vacíos del DTO.
7. Frontend:
   - insignia de estado en `instagram-settings` y `messenger-settings`;
   - modelos sin token, con `hasToken` y `health`.
