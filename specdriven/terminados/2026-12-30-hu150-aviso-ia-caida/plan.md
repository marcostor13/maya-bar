# HU150 — Plan técnico

## Estado actual

`AiService.metered` concentra las llamadas de agentes y textos. Fotos y audios,
embeddings, contenido, guía y GEO llaman aparte. El error solo iba al log.

## Diseño

- **Datos:** colección `ai_incidents`, un documento por clave de incidente con
  índice único. Se reabre, no se duplica.
- **Clave:** proveedor + dueño de la clave + tipo. Si es un modelo o una petición
  rechazada, también el modelo y, con clave propia, el agente o función.
- **Llamadas de apoyo:** si fallan el clasificador o el modelo rápido, contesta otra
  llamada; no cuentan como «sin respuesta».
- **Clasificación:** `ai/alerts/ai-failure.ts`, con el estado HTTP y el texto.
- **Servicio:** `AiAlertsService` (módulo global). Anota sin esperar; un cron por
  minuto reserva y envía cada correo.
- **Modo automático:** los fallos se anotan al final, cuando ya se sabe si otro
  proveedor respondió.

## Seguridad

No se guarda ni se envía el texto del proveedor. El log va sin claves. El correo
de la empresa solo trata de su propia clave.

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Demasiados correos | Uno por incidente, umbral para lo pasajero y pausa al reabrir |
| «Resuelto» en falso | Solo cierra una llamada iniciada después del último fallo |
| Falla el correo | Hasta 5 intentos, solo a quien faltó |

## Estrategia de pruebas

Unitarias de clasificación y modo automático; e2e del servicio con Mongo real en
memoria. Manual: C10.

## Fases

1. Una sola.
