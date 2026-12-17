# HU120: botones, preguntas frecuentes y menú en Instagram y Messenger

## Especificación

- **Historia:** `backlog/hu120-mensajes-interactivos-ig-messenger.md`
- **Fecha:** 2026-12-17
- **Estado:** aprobada

## Alcance

**Incluye:**
- `quick_replies` del agente en Instagram y Messenger;
- toque, postbacks e ice breakers que llegan como mensaje del cliente;
- tarjeta de producto de la tienda (plantilla genérica);
- configuración por cuenta, en un modal:
  - Instagram: preguntas frecuentes;
  - Messenger: saludo, "Empezar" y menú.

**Fuera de alcance:**
- botones escritos a mano desde el compositor de la Bandeja: hoy no existen ni para WhatsApp; se anota como pendiente.

## Requisitos (EARS)

- **R1.** Cuando el agente responde con opciones en Instagram o Messenger, el sistema debe enviarlas como `quick_replies`:
  - hasta 13;
  - títulos de 20 caracteres como máximo;
  - el `payload` lleva la opción completa.

  Cuando el cliente toca una opción, el agente debe recibir la opción completa.
- **R2.** Cuando llega un postback (botón del menú, "Empezar" o pregunta frecuente), el sistema debe:
  - archivarlo como mensaje del cliente, con el texto del botón;
  - despertar al agente.
- **R3.** Cuando el agente envía la foto de un producto de la tienda por Instagram o Messenger, el sistema debe enviarla como tarjeta (imagen, nombre, precio y botón "Ver producto"). En WhatsApp sigue saliendo como foto con pie.
- **R4.** El administrador debe poder:
  - en una cuenta de Instagram, guardar hasta 4 preguntas frecuentes (máx. 80 caracteres) y publicarlas en Meta;
  - en una Página, guardar un saludo (máx. 160), activar "Empezar" y armar un menú de hasta 3 opciones (enlace o mensaje, título de máx. 30) y publicarlo.

  Quitar todo borra la configuración en Meta. Los errores de Meta se muestran en español.

## Criterios

| # | Req. | Verificación |
|---|---|---|
| C1 | R1 | Unitarias de los servicios: `quick_replies` con límites. Unitaria del agente: las opciones son nativas en IG y Messenger. e2e: el toque con `quick_reply.payload` se archiva con la opción completa. |
| C2 | R2 | e2e: el postback de Messenger y el de IG se archivan como mensaje entrante. |
| C3 | R4 | e2e: PUT de ice breakers → POST a `messenger_profile` con `platform=instagram`; vacío → DELETE; GET devuelve lo guardado; un error de Meta → 400 en español. |
| C4 | R4 | e2e: perfil de Messenger publicado y quitado. |
| C5 | R3 | Unitaria del servicio: plantilla genérica. Unitaria del agente: la foto de producto lleva `card`. |
| C6 | — | **[usuario]** Verlo en las apps reales. |
