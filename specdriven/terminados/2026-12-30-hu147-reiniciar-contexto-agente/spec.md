# HU147 — Reiniciar el contexto del agente IA · Especificación

Fecha: 2026-12-30 · Estado: aprobada por el usuario

## Objetivo

Al cambiar el prompt, el agente seguía leyendo sus respuestas viejas (precios
vencidos, errores). La única salida era mandar el chat a la papelera, y el
equipo perdía de vista el historial.

## Alcance

- Incluye: botón por chat (panel del chat) y para todos (menú de la bandeja).
- **Fuera de alcance:** deshacer el reinicio, reiniciar solo al publicar un prompt,
  llamadas de voz.

## Requisitos (EARS)

- **R1** — Cuando se reinicia un chat, el agente debe leer solo los mensajes
  guardados desde ese momento.
- **R2** — El reinicio no debe borrar mensajes ni cambiar quién atiende el chat.
- **R3** — Si el chat es de otra empresa o lo atiende otra persona, el sistema
  debe rechazar el reinicio.
- **R4** — Cuando un supervisor reinicia todos, el sistema debe aplicarlo solo a
  los chats de su empresa.
- **R5** — La interfaz debe pedir confirmación, avisar del resultado y mostrar
  desde cuándo lee el agente.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | Dado un chat con historial, cuando se reinicia y el cliente escribe, el agente recibe solo lo posterior | e2e de API |
| C2 | R2 | Tras el reinicio, los mensajes anteriores siguen en la bandeja, con una nota interna, y el agente sigue activo | e2e de API |
| C3 | R3 | Sin sesión 401; otra empresa 404; chat de otro vendedor, rechazado y sin cambios | e2e de API |
| C4 | R4 | Un vendedor recibe 403; el administrador reinicia los suyos y no los ajenos | e2e de API |
| C5 | R5 | Sin confirmar no se llama a la API; al confirmar se avisa y se ve la fecha; si falla, se avisa | unitaria del panel |

## Supuestos y decisiones por defecto

- El corte usa la fecha en que Maya guardó el mensaje, no la del proveedor.
- Lo que el cliente escribió y sigue sin respuesta se responde igual.
- Una respuesta que el agente ya estaba generando al reiniciar puede salir con
  el contexto anterior.
- «Todos» no deja una nota en cada chat; queda en la auditoría.

## Preguntas abiertas

- Ninguna.
