# HU115 — Plan

1. `shared/meta-signature.ts`: `verifyAnyMetaSignature(raw, header, secrets[])`.
2. `InstagramWebhookController` y `MessengerWebhookController`:
   - leen `rawBody` y la cabecera, y verifican antes de responder (`UnauthorizedException`);
   - recorren `entry[]` × `messaging[]`;
   - Messenger: ignora el eco con `app_id === FACEBOOK_APP_ID`.
   - Lead Ads ya queda cubierto por la firma general; se quita la comprobación duplicada.
3. `ConversationsService.ingest`: si hay `externalId` y no es eco y ya existe un mensaje con ese `externalId` en la conversación, se sale.
4. `MessengerAccountsService.findByPageId`: `{ pageId, active: true }` ordenado por `updatedAt` desc; `InstagramAccountsService.findByIgUserId` igual.
5. `meta-graph.client.ts` y `messenger-oauth.service.ts`: `META_GRAPH_VERSION` (por defecto `v23.0`).
6. Pruebas:
   - unitarias de los controladores (firma, lote, eco propio);
   - e2e nuevo `meta-webhooks.e2e-spec.ts`;
   - ajustar `platform.e2e-spec.ts` (basura sin firma → 401) y `lead-ads.e2e-spec.ts` (firma mala → 401).
