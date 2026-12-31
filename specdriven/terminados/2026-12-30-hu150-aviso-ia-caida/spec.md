# HU150 — Aviso por correo cuando una IA deja de funcionar · Especificación

Historia: `hu.md` · Fecha: 2026-12-30 · Estado: aprobada

## Objetivo

Enterarse por correo de que una IA dejó de responder, antes de que lo noten los
clientes, y saber qué hacer.

## Usuarios

- Dueño de Maya CRM: todas las caídas.
- Administrador de una empresa: las de su propia clave.

## Alcance

- Incluye: Claude, OpenAI, DeepSeek y Gemini en agentes, textos, puntaje,
  recuperación, lectura de fotos y audios, base de conocimiento, contenido
  automático, guía semanal y panel GEO.
- **Fuera de alcance:** agente de voz, cambiar solo de proveedor, avisar por
  WhatsApp y vigilar el saldo antes de que se acabe.

## Requisitos (EARS)

- **R1** — Cuando un fallo no se arregla solo (clave, saldo, tope de gasto,
  modelo o petición rechazada), el sistema debe avisar desde el primero.
- **R2** — Cuando es pasajero (saturación, tiempo agotado, 5xx), debe avisar solo
  tras 5 seguidos en 10 minutos sin ninguna respuesta correcta.
- **R3** — Debe mandar un correo por incidente, aunque haya varias instancias, y
  un recordatorio cada 24 h solo si falló en las últimas 6 h.
- **R4** — Si la clave es compartida, debe mandar un único correo a Maya con las
  empresas afectadas en los primeros 2 minutos.
- **R5** — El correo debe decir empresa, dónde, proveedor y modelo, motivo, qué
  hacer, hora de Lima y enlace.
- **R6** — No debe incluir ni guardar la clave, el texto del proveedor ni datos
  de clientes finales.
- **R7** — Cuando vuelva a funcionar, debe mandar «Resuelto» con la duración. Si
  pasa 24 h sin fallar, debe cerrarlo y decir «Sin fallos en 24 horas».
- **R8** — Si otro proveedor respondió en su lugar, debe decirlo.
- **R9** — Anotar o avisar no debe retrasar ni romper la respuesta.
- **R10** — Quedarse sin créditos de Maya no avisa por aquí.
- **R11** — Si falla la clave propia de una empresa, debe avisar a Maya y a los
  administradores activos de esa empresa.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1, R5, R11 | Con clave propia inválida, llega un correo a Maya y otro a la empresa con todos los datos | e2e de API |
| C2 | R1, R8 | Se reconocen el tope de gasto de Claude y el rechazo de `reasoning_effort`; en «Automático» el tope pasa a otro proveedor | unitaria |
| C3 | R2 | Avisa al quinto fallo seguido; una respuesta correcta reinicia; repartidos en más de 10 minutos, no | e2e de API |
| C4 | R3 | 50 fallos y dos envíos a la vez: un correo; recordatorio a las 24 h solo si sigue fallando | e2e de API |
| C5 | R4 | La clave del servidor falla en 3 empresas: un correo que nombra a las 3 | e2e de API |
| C6 | R6 | Un error con parte de la clave no la deja ver en el correo, la base ni el log de este aviso | e2e y unitaria |
| C7 | R7 | Al volver sale «Resuelto» una sola vez, con la duración | e2e de API |
| C8 | R9 | Con la base caída, la respuesta y el error original no cambian | e2e de API |
| C9 | R10 | Sin créditos de Maya no se crea aviso | unitaria |
| C10 **[usuario]** | R1 | En producción, un agente de prueba con clave inválida genera el correo | prueba real |

## Supuestos y decisiones por defecto

- Destino: `AI_ALERT_EMAIL`; si falta, `SALES_NOTIFY_EMAIL`.
- Solo corre en producción; `AI_ALERTS_ENABLED` lo fuerza.
- Un modelo o una petición rechazada que vuelve a fallar el mismo día de haberse
  resuelto no repite correo (1 hora si era saturación).
- Un archivo del cliente final que el proveedor rechaza cuenta como pasajero.
- Con clave compartida, un modelo o una petición rechazada da un aviso por modelo
  y solo se cierra por 24 h sin fallos: que a otro le funcione no prueba nada.
- Una conversación demasiado larga o filtrada solo avisa si se repite 5 veces.
- La cuenta de fallos pasajeros es por instancia y se pierde al reiniciar.

## Preguntas abiertas

- Ninguna.
