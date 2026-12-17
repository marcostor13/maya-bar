# HU121 · Plan
1. `shared/ad-referral.ts`: `ref` y `referralFromDm()`.
2. `campaign-attribution`: tipo `link`, filtro `link:<id>`, `fromRef()` busca el Link corto por su destino.
3. `ConversationsService`: `resolveCampaign` prueba el `ref`; `applyDmReferral` para referrals sueltos; `reportAdChat` también para Messenger.
4. Webhooks IG/MS: referral en mensaje, postback y evento suelto.
5. Conversiones: destino Meta por Página de Messenger (`msAccountId`, `psid`), `deliverMetaMessenger`.
6. Cuenta de Messenger: `metaConversions` y `PATCH :id/meta-conversions` (dataset de la Página).
7. Reportes: `channels` por anuncio y `?channel=`.
8. Frontend: filtro de canal y etiquetas en Resultados por anuncio, interruptor en Messenger, atajo m.me / ig.me en Links, etiqueta «link» en la Bandeja.