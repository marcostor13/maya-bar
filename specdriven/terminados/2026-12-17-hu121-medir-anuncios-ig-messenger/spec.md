# HU121 — Medir los anuncios a Instagram y Messenger · Spec

## Requisitos
- R1: leer `referral` de Messenger e Instagram (`message.referral`, `postback.referral` y evento `referral` suelto) y guardarlo como origen del chat (`campaign.kind = 'ad'`), con primer toque.
- R2: un `ref` de un link m.me / ig.me que sea el destino de un Link corto atribuye el chat a ese link (`campaign.kind = 'link'`).
- R3: conversiones de Messenger a Meta (`messaging_channel: 'messenger'`, `page_id` + `page_scoped_user_id`, dataset de la Página), activables por Página.
- R4: Resultados por anuncio con los canales de cada anuncio y filtro por canal.

## Criterios
- C1: mensaje de Messenger con `referral.ad_id` → `campaign.kind = 'ad'` con ese id.
- C2: lo mismo en Instagram, también con un referral suelto sobre un chat existente.
- C3: link `m.me?ref=` de Links cortos atribuye el chat a ese link; un `ref` desconocido no atribuye.
- C4: con el envío activado, el chat y la venta de un anuncio de Messenger se mandan a Meta con la Página y el PSID.
- C5: Resultados por anuncio muestra los anuncios de Instagram y Messenger y filtra por canal.
- C6 [usuario]: un chat real desde un anuncio de prueba aparece atribuido.

## Fuera de alcance
- Conversiones de Instagram a Meta (`ig_account_id` + `ig_sid`): la cuenta se conecta con Instagram Login, sin Página ni dataset propio. Queda para HU124.