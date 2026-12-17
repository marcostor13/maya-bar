# HU121 — Medir los anuncios a Instagram y Messenger · Cierre

Fecha: 2026-12-17 · Verificación: **autoverificada**. El modo automático no deja lanzar spec-verifier por el hook de context-mode.

| # | Estado | Evidencia |
|---|---|---|
| C1 | CUMPLE | e2e `ads-ig-ms` C1: `message.referral.ad_id` → `campaign {kind:'ad', id, name: ad_title}` y `adReferral.adId`. |
| C2 | CUMPLE | e2e C2: en Instagram por mensaje y por evento `referral` suelto sobre un chat sin origen (primer toque). |
| C3 | CUMPLE | e2e C3: `postback.referral.ref` de un Link corto con destino `m.me/<página>?ref=…` → `campaign {kind:'link'}`. Un `ref` desconocido no atribuye. |
| C4 | CUMPLE | e2e C4: `PATCH /messenger-accounts/:id/meta-conversions` obtiene el dataset de la Página; el chat del anuncio sale como `LeadSubmitted` y la venta como `Purchase`, con `messaging_channel: 'messenger'`, `page_id` y `page_scoped_user_id`, sin datos de contacto. |
| C5 | CUMPLE | e2e C5 y `ads-results.service.spec` (HU121): `channels` por anuncio y `?channel=`. `ads-results.spec` del frontend: etiquetas de canal y filtro. |
| C6 | [usuario] | Probar con un anuncio real. |

## Cambios
- **Backend:**
  - `shared/ad-referral.ts`: `referralFromDm`.
  - `campaign-attribution`: tipo `link` y `fromRef`.
  - `ConversationsService`: `applyDmReferral`, `ref` en `resolveCampaign`, `reportAdChat` de Messenger.
  - Webhooks de IG y MS.
  - `ConversionsService`: destino Messenger.
  - `ConversionEvent`: `msAccountId` y `psid`.
  - `MessengerService.pageDataset` y `MessengerAccountsService.setMetaConversions`, con su endpoint auditado.
  - `AdsResultsService`: canal.
- **Frontend:**
  - Resultados por anuncio: filtro de canal y etiquetas de color.
  - Messenger: interruptor «Enviar conversiones a Meta Ads».
  - Links: botones «Messenger · Página» / «Instagram · @usuario» que arman el destino con `ref`.
  - Bandeja y Recuperación: etiqueta «link».

## Pruebas
- Backend:
  - build 0 y lint 0;
  - jest de conversions, campaign-attribution, conversations, reports, recovery, messenger, messenger-accounts y shared: 420 en verde, tras la corrección del `fromRef` sin `ref`;
  - e2e `ads-ig-ms` (5), `inbox-ig-ms`, `interactive-ig-ms` y `app`: 20 en verde.
- Frontend:
  - `messenger-settings`, `ads-results` e `inbox-filters`: 14 en verde;
  - build OK.

## Pendientes
- Conversiones de Instagram a Meta: pasan a HU124, porque necesitan la cuenta conectada por Facebook Login con Página y su dataset.
- **[usuario]** Comprobar qué permiso pide Meta para el dataset de la Página: la guía oficial menciona `page_events`. Si Meta lo rechaza, el interruptor muestra el error y no se activa.
- **[usuario]** C6.