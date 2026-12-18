# HU125 — Alta de WhatsApp robusta y guiada · Plan técnico

## Estado actual

- `frontend/.../settings/whatsapp-settings.ts`: `waMessageListener` solo maneja FINISH; CANCEL/ERROR van a consola; sin código el flujo se apaga en silencio; no abre el asistente de HU118.
- `backend/src/whatsapp-accounts/whatsapp-accounts.service.ts` `connectViaOAuth`: ignora el resultado de `registerPhoneNumber` y `registerCloudApiWebhook`.
- `backend/src/whatsapp/whatsapp-oauth.service.ts`: PIN fijo `112233`.
- `backend/src/conversations/whatsapp-webhook.controller.ts`: no maneja campos de cuenta.

## Diseño

- **Datos:**
  - `WhatsAppAccount` + `registrationPin` (cifrado, fuera de toJSON), `setup {registered, registerError, needsPin, webhook, webhookError, checkedAt}`, `metaStatus {accountReview, businessVerification, nameStatus, requestedName, nameRejection, quality, messagingLimit, paymentMethod, updatedAt, error}`, `firstInboundAt`.
  - Nueva colección `WaSignupEvent` (tenantId, userId, event, step, errorMessage, errorCode, wabaId, phoneNumberId, businessId, metaConfirmedAt, createdAt; TTL 7 d).
- **API** (`/whatsapp-accounts`, roles de gestión):
  - `POST oauth/session-event` → guarda y registra (sin tokens).
  - `GET oauth/pending` → último FINISH sin cuenta conectada para esa WABA y número, de las últimas 24 h.
  - `oauth/connect` acepta `pin` opcional y devuelve la cuenta con `setup`.
  - `POST :id/setup/retry {pin?}` → reintenta registro y webhook.
  - `POST :id/meta-status` → lee Graph y guarda.
  - `GET :id/pin` → PIN (auditado).
- **Webhook:** en `handleCloud`, antes de mensajes, recorrer `entry[].changes[]` con campos de cuenta; exigir firma; delegar en `WaOnboardingService.applyMetaEvent`.
- **Interfaz:** nota antes de los botones; banner de alta pendiente; checklist «Puesta en marcha» en la tarjeta; modal PIN (≤5 campos, centrado); `app-channel-connect-wizard` tras conectar; quitar emojis del panel de prueba.
- **Integraciones:** Graph `/{phone}?fields=verified_name,display_phone_number,name_status,quality_rating,messaging_limit_tier,code_verification_status`, `/{waba}?fields=account_review_status,business_verification_status,primary_funding_id`; errores de PIN de Meta: código 133005 o texto «PIN».

## Seguridad

PIN cifrado con `sealToken` y fuera de `hideTokens`; lectura auditada y solo para roles de gestión de esa empresa. Webhooks de cuenta solo con firma (app secret). Eventos del alta sin tokens ni códigos. Pendiente y estado filtrados por `tenantId` del JWT.

## Observabilidad

Log `[WA-ES]` por evento del alta (tenant, evento, paso, WABA). Log de webhooks de cuenta. La tarjeta muestra cada fallo con su texto y acción.

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Campos de Graph no disponibles o deprecados | Lectura tolerante: se guarda lo que llegue y el error |
| Reconectar una cuenta antigua con PIN 112233 | Reintento automático con el PIN heredado |
| Meta no envía los webhooks nuevos | El usuario los suscribe en la app (doc); «Actualizar» lee por API |

## Estrategia de pruebas

- Unitarias: `wa-onboarding.service.spec.ts` (PIN, reintento, estado, eventos), webhook controller (firma), frontend `whatsapp-settings.spec.ts`/`wa-setup-checklist.spec.ts`.
- e2e: `test/whatsapp-onboarding.e2e-spec.ts` con Graph simulado.

## Fases

1. Backend (datos, servicio, endpoints, webhook). 2. Frontend. 3. Docs y verificación.
