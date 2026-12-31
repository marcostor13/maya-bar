# HU150 — Aviso por correo cuando una IA deja de funcionar

## Historia

**Como** dueño de Maya CRM,
**quiero** recibir un correo cuando la IA de una empresa o de la plataforma deja de responder,
**para** arreglarlo antes de que los clientes se queden sin respuesta.

## Contexto

En diciembre de 2026 pasó tres veces y nadie se enteró a tiempo:

- Claude pausó todas las claves al llegar al tope de gasto mensual (28/12).
- OpenAI empezó a rechazar las herramientas en GPT-5.4 y un agente dejó de contestar (30/12).
- La clave de Claude de producción dio `401` durante días (desde el 15/12).

Hoy el motivo solo se ve en el log y al pulsar «Responder ahora con el agente» (HU148). HU148 dejó este aviso fuera de alcance.

Ya existe y se reutiliza:

- `AiService.metered`: por ahí pasan los agentes, campañas, eventos y puntaje de leads.
- `agentFailureReason` (HU148): traduce el error sin mostrar la clave.
- `MailService` y el patrón de «una vez por incidente» de `MetaTokenHealthService`.

## Alcance

- Incluye: fallos de Claude, OpenAI, DeepSeek y Gemini, con clave propia de la empresa, del servidor o de la plataforma, en respuestas de agentes y demás textos de IA.
- También lo que llama a la IA por fuera de `AiService`: lectura de imágenes y audios, embeddings, contenidos automáticos y panel GEO.
- **Fuera de alcance:** cambiar solo de proveedor, avisar por WhatsApp y vigilar el saldo antes de que se acabe.

Requisitos y criterios: `spec.md`.

## Decisiones del usuario (30/12/2026)

- El aviso llega al correo de los avisos de ventas.
- Si falla la clave propia de una empresa, se avisa a ambos: a Maya y al administrador de la empresa.
