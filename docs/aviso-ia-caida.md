# Aviso por correo si una IA deja de funcionar (HU150)

Maya escribe cuando Claude, OpenAI, DeepSeek o Gemini dejan de responder, y otra
vez cuando se resuelve. Funciona solo en producción, sin configurar nada.

## Quién recibe el correo

- **Maya:** todas las caídas, en `SALES_NOTIFY_EMAIL`. Para usar otro correo, pon
  `AI_ALERT_EMAIL` en Coolify (varios separados por coma) y reinicia el backend.
- **La empresa:** sus administradores, solo si falla la clave propia de la empresa.

## Cuándo escribe

| Qué pasa | Cuándo avisa |
|---|---|
| Clave inválida, sin saldo, tope de gasto, modelo retirado o petición rechazada | Al primer fallo. Con una clave de Maya, a los 2-3 minutos, para juntar a las empresas afectadas |
| Proveedor saturado o sin conexión | Tras 5 fallos seguidos en 10 minutos |
| Sigue fallando | Un recordatorio cada 24 horas |
| Vuelve a funcionar | Un correo de «Resuelto» |
| Pasa 24 horas sin fallar | «Sin fallos en 24 horas»: ya funciona, o nadie la ha usado |

No incluye las llamadas del agente de voz. Para apagarlo: `AI_ALERTS_ENABLED=false`.

## Cómo probarlo en producción

1. En una empresa tuya de prueba, ve a Configuración > Claves de IA y pon una clave
   de Claude inventada. No lo hagas en la empresa de un cliente.
2. Crea un agente con proveedor Claude y escríbele en «Prueba en vivo».
3. En uno o dos minutos llega «Dejó de funcionar: Claude en …».
4. Borra la clave inventada. «Sin fallos en 24 horas» llega al día siguiente.
   Si en su lugar pones una clave válida y el agente responde, llega «Resuelto».
