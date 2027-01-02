# HU154 — Qué anuncio trajo cada compra · Especificación

Historia: `hu.md` · Fecha: 2027-01-02 · Estado: aprobada

## Alcance

- Incluye: último anuncio por chat (WhatsApp, Instagram, Messenger); anuncio en los enlaces del agente a la tienda y a otras webs de la empresa; pedidos pagados de WooCommerce por anuncio; aviso de la compra a Meta.
- **Fuera de alcance:** enlaces escritos a mano por el equipo, tiendas que no sean WooCommerce para los pedidos, migración de chats.

## Requisitos (EARS)

- **R1** — Cuando llega un mensaje desde un anuncio (`source_type = ad`, id en texto y solo dígitos), el sistema debe guardarlo como último anuncio del chat con la hora del mensaje.
- **R2** — El primer anuncio (`adReferral`, `campaign`) no debe cambiar: de él dependen los reportes y las conversiones.
- **R3** — Si el mensaje es más antiguo que el anuncio guardado, el sistema no debe reemplazarlo.
- **R4** — Si falla guardar el anuncio, el cliente debe recibir su respuesta igual.
- **R5** — Cuando el agente envía un enlace de la empresa y hay un anuncio de hace 30 días o menos, el enlace debe llevar `utm_campaign` y `utm_content`, sin repetir parámetros.
- **R6** — Sin anuncio vigente, el enlace debe quedar idéntico. Los de otras webs, o con campaña propia, no se tocan.
- **R7** — Cada agente debe poder apagarlo, nombrar su campaña y añadir hasta 10 webs propias.
- **R8** — Cuando Meta junta varios mensajes en un envío, todos deben procesarse.
- **R9** — Cuando la tienda conectada tiene pedidos pagados con el anuncio en su atribución, deben sumarse a «Resultados por anuncio», aparte de las ventas del embudo; si se devuelven o cancelan, dejan de contar.
- **R10** — Si la empresa activó las conversiones y el pedido coincide con el chat por anuncio y teléfono, la compra debe avisarse a Meta una vez.
- **R11** — El clic del anuncio (`ctwa_clid`), los teléfonos y los mensajes no deben ir en enlaces ni registros, y la venta guardada no debe tener datos del comprador.

## Criterios de aceptación

| # | Req. | Criterio | Cómo se verifica |
|---|---|---|---|
| C1 | R1, R2, R3 | Dos anuncios: el enlace lleva el segundo; los reportes, el primero; uno atrasado no pisa | `ad-origin.e2e` |
| C2 | R5 | Un mensaje posterior sin anuncio conserva el vigente; a los 31 días ya no va | `ad-origin.e2e`, `ad-link.spec` |
| C3 | R2 | Un chat anterior al cambio usa el anuncio que ya tenía | `ad-origin.e2e` |
| C4 | R4 | Con la base fallando al guardar, el cliente recibe respuesta | `ad-origin.e2e` |
| C5 | R1 | Un mensaje repetido no se duplica; un id numérico se descarta | `ad-origin.e2e`, `whatsapp-webhook.controller.spec` |
| C6 | R5, R6 | `fc_pedido=1:1,2:1` se conserva; otra web no cambia; sin duplicados | `ad-link.spec` |
| C7 | R5, R11 | El enlace de compra y la tarjeta de la foto llevan el anuncio; lo añade el código, no el modelo | `ai-agents.service.spec` |
| C8 | R7 | Apagado, nombre de campaña y webs propias; una web no válida se rechaza | `ai-agents.service.spec` |
| C9 | R8 | Un envío con cuatro mensajes de dos clientes procesa los cuatro | `whatsapp-webhook.controller.spec` |
| C10 | R9 | Solo pedidos pagados del agente, una vez, por empresa; los devueltos se restan | `ad-origin.e2e`, `ads-results` (back y front) |
| C11 | R10 | Una compra a Meta, sin repetir aunque el equipo también la marque como ganada, solo con el teléfono del chat y de los últimos 7 días | `ad-origin.e2e` |
| C12 | R1–R9 | Con un anuncio y una compra reales **[usuario]** | manual |
