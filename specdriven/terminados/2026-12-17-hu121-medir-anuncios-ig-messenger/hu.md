# HU121 — Medir los anuncios a Instagram y Messenger

## Historia

**Como** empresa que pauta anuncios "Enviar mensaje" a Instagram o Messenger,
**quiero** saber qué anuncio trajo cada chat y que Meta reciba quién calificó y quién compró,
**para** optimizar esas campañas igual que las de WhatsApp.

## Contexto (estado actual)

- `shared/ad-referral.ts` solo entiende Click-to-WhatsApp (`ctwaClid`).
- Ningún webhook de Instagram ni de Messenger lee `referral` (`message.referral`, `postback.referral`, `messaging_referrals`).
- Conversiones (HU109–HU114) solo trabaja con WhatsApp:
  - `messaging_channel: 'whatsapp'` fijo (`conversions.service.ts:596-600`);
  - `reportAdChat` corta si el canal no es WhatsApp (`conversations.service.ts:3499`).
- Los links `m.me/<pagina>?ref=` e `ig.me/m/<usuario>` no se generan desde Links cortos ni desde Campañas.

## Propuesta

1. Suscribir `messaging_referrals` en Messenger. En los dos canales, leer `referral` (`ad_id`, `ref`, `source`, `type`, contexto del anuncio) y guardarlo en `conversation.campaign` (`kind: 'ad'`).
2. **Links con referencia:** generar desde Links cortos y Campañas `m.me/<pagina>?ref=<código>` e `ig.me/m/<usuario>?ref=<código>`, para atribuir los chats que no vienen de anuncios (bio, QR, correo).
3. **Conversiones a Meta para mensajería** con `messaging_channel: 'messenger' | 'instagram'` y los identificadores que exige Meta para esos canales (`page_id` / `page_scoped_user_id`, o los de Instagram), usando el dataset de la Página o de la cuenta.
   - Verificar en la documentación vigente qué permiso y qué dataset exige; si hace falta otro permiso, pasa a HU124.
4. Resultados por anuncio (HU114) con un filtro por canal.

## Criterios de aceptación (borrador)

- C1: un mensaje de Messenger con `referral.ad_id` crea la conversación con `campaign.kind = 'ad'` y ese `adId`.
- C2: lo mismo en Instagram.
- C3: un link `m.me?ref=` de Links cortos atribuye el chat a ese link.
- C4: ganar la oportunidad de un chat de anuncio de Messenger encola un `purchase` con `messaging_channel: 'messenger'`.
- C5: Resultados por anuncio muestra los anuncios de Instagram y Messenger.
- C6 **[usuario]**: un chat real desde un anuncio de prueba aparece atribuido.
