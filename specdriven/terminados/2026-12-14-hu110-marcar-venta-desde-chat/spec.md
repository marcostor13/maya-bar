# HU110 — Marcar como venta desde el chat · Especificación

Historia: `backlog/hu110-marcar-venta-desde-chat.md` · Fecha: 2026-12-14 · Estado: aprobada

## Objetivo

Registrar una venta desde el chat de la Bandeja, con su monto, en un paso. Hoy hay que ir a
Seguimiento, buscar (o crear) la oportunidad y moverla a Ganado; casi nadie lo hace y Meta
Ads nunca recibe la compra de los chats que vinieron de un anuncio (HU109).

## Usuarios

- Vendedor / gerente / admin de la empresa (roles CRM): marca la venta al cerrar por chat.
- Dueño de la empresa: quiere que Meta sepa qué anuncio vendió.

## Alcance

- Incluye: endpoint `POST /conversations/:id/sale`; botón "Marcar como venta" con monto
  en el panel "Clasificar" del chat; aviso de si la venta irá a Meta Ads; `Purchase`
  disparado por el estado ganado (no solo por la clave `won`).
- **Fuera de alcance:** ventas parciales o varias ventas por oportunidad; productos o
  cantidades; cobro en línea desde el chat.

## Requisitos (EARS)

- **R1** — Cuando un usuario con rol CRM marca un chat como venta con un monto > 0, el
  sistema debe dejar ganada la oportunidad abierta del contacto del chat con ese monto (y
  moneda), creando contacto y oportunidad enlazada al chat si no existen.
- **R2** — Cuando la oportunidad pasa a una etapa cuyo resultado es "ganado", el sistema
  debe reportar la conversión `purchase` (HU109), aunque la etapa tenga otra clave.
- **R3** — Cuando se registra la venta, el sistema debe responder si el chat vino de un
  anuncio y si la empresa tiene activado el envío a Meta, para que la interfaz lo diga.
- **R4** — Si el monto falta, no es número o es ≤ 0, entonces el sistema debe rechazar la
  petición con 400 y un mensaje claro.
- **R5** — Si el usuario no tiene rol CRM o el chat es de otra empresa, entonces el sistema
  debe rechazarlo (403 / 404); el tenant sale del JWT.
- **R6** — La interfaz debe usar un modal accesible (etiquetas, foco, Esc) con toast de
  éxito o error; nunca `confirm()` nativo.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | Dado un chat sin oportunidad, cuando se marca venta de 490, entonces se crea la oportunidad enlazada al chat y queda ganada con valor 490 | unitaria (conversations) |
| C2 | R1 | Dado un chat con oportunidad abierta, cuando se marca venta, entonces se gana esa misma (no se crea otra) | unitaria |
| C3 | R2 | Dada una etapa ganada con clave distinta de `won`, cuando se mueve ahí, entonces se reporta `purchase` | unitaria (conversions) |
| C4 | R3 | Dado un chat con `ctwaClid` y Meta activado, cuando se marca venta, entonces la respuesta trae `fromAd: true, metaEnabled: true` | unitaria |
| C5 | R4 | Dado monto 0 o ausente, cuando se envía, entonces 400 | unitaria (DTO) |
| C6 | R5 | Rol sin CRM → 403 (assertRole) | revisión de código + prueba existente de assertRole |
| C7 | R6 | El botón abre el modal, envía el monto y muestra toast; el texto dice si irá a Meta | prueba de frontend |

## Supuestos y decisiones por defecto

- La moneda por defecto es la de la oportunidad o `PEN`.
- La etapa ganada es la primera del embudo con `outcome: 'won'`.
- Si el contacto ya tenía una oportunidad ganada y ninguna abierta, se crea una nueva
  (es otra venta).

## Preguntas abiertas

- Ninguna.
