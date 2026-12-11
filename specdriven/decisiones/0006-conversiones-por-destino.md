# 0006 — Conversiones: un documento por destino

- **Fecha:** 2026-12-11 · **Estado:** aceptada
- **Historia:** hu109

## Contexto

La cola de conversiones (`conversion_events`) tenía un solo destino (Ignia).
HU109 añade Meta Ads. Cada destino falla y se reintenta por su cuenta, y Meta
no deduplica los eventos de mensajería.

## Decisión

Un documento por destino (`destination: 'ignia' | 'meta'`), con el destino en
el índice único `{tenantId, event, refType, refId, destination}`. Al arrancar
se migran los documentos antiguos a `ignia` y se elimina el índice anterior.

## Alternativas consideradas

- Subdocumento de estado por destino dentro del mismo evento — el barrido y los
  reintentos se vuelven consultas por campos anidados y el código de entrega
  se duplica.
- Colección aparte para Meta — duplica la resolución de la atribución, los
  reintentos y la deduplicación.

## Consecuencias

- Positivas: la resolución, la cola y la deduplicación se reutilizan; añadir
  otro destino es añadir una rama de entrega.
- Negativas / costes: migración de índice al arrancar (idempotente).
