# HU148 — Forzar la respuesta del agente · Especificación

Fecha: 2026-12-30 · Estado: pedida por el usuario

## Objetivo

Si la IA falla (clave, saldo, caída), el cliente se queda sin respuesta y nadie
sabe por qué. El botón hace responder al agente en el momento y, si vuelve a
fallar, dice el motivo.

## Alcance

- Incluye: botón en los detalles de cada chat.
- **Fuera de alcance:** varios chats a la vez (ya existe «Responder pendientes
  con el agente»), aviso automático cuando falla la clave.

## Requisitos (EARS)

- **R1** — Cuando se fuerza la respuesta, el agente debe contestar los mensajes
  del cliente sin responder, leyendo toda la conversación.
- **R2** — No debe cambiar quién atiende el chat.
- **R3** — Si la IA falla, el sistema debe decir el motivo sin mostrar el texto
  del proveedor y permitir reintentar.
- **R4** — Si el chat está cerrado, bloqueado, fuera de las 24 h, ya contestado o
  respondiéndose, el sistema debe rechazarlo con su motivo.
- **R5** — Debe respetar la empresa y a la persona que atiende el chat.
- **R6** — La interfaz debe pedir confirmación, mostrar que está respondiendo y
  avisar del resultado.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | Con más de 20 mensajes previos, el agente los recibe todos y contesta lo pendiente | e2e de API |
| C2 | R2 | En un chat atendido por una persona responde una vez y sigue en manual | e2e de API |
| C3 | R3 | Con clave inválida o sin agente publicado se ve el motivo; al reintentar responde una sola vez | e2e y unitaria |
| C4 | R4 | Cerrado, bloqueado, fuera de 24 h o respondiéndose: 409 y no se llama a la IA | e2e de API |
| C5 | R5 | Sin sesión 401; otra empresa 404; chat de otra persona 409 | e2e de API |
| C6 | R6 | Confirmación, botón deshabilitado mientras responde, aviso de éxito y de error | unitaria del panel |

## Supuestos y decisiones por defecto

- «Toda la conversación» son hasta 200 mensajes (lo normal son 20).
- Si se reinició el contexto (HU147), lee desde ese reinicio.
- Un envío fallido no cuenta como respuesta.

## Preguntas abiertas

- Ninguna.
