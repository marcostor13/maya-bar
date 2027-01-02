# HU154 · Plan

- `shared/ad-link.ts`: única función que escribe el anuncio en un enlace (`withAdParams`, `adLinksInText`) y decide cuál está vigente (`activeAdId`).
- `Conversation.lastAdReferral`: campo nuevo, en su propia escritura después del control de duplicados. Sin migración: los chats antiguos usan `adReferral`.
- `AiAgent.adLinks`: `{ enabled, campaign, domains }`; sin valor, activado.
- El enlace se completa al final de `generateAnswer`, no en el prompt: el modelo no puede equivocarse al copiarlo.
- `store/store-sales.service.ts`: cada 30 min lee los pedidos cambiados, guarda en `ad_sales` los que tienen `utm_source=agente_ia` y avisa a Meta con `refType: store_order`.

**Decisión:** los pedidos de la tienda van en columnas propias. Sumarlos a «Ventas» contaría dos veces la compra que el equipo también marca como ganada.
