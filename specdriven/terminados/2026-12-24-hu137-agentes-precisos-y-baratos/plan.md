# HU137 · Plan

- `ai/ai-models.catalog.ts`: modelo rápido y catálogo al día. `ai/ai.service.ts`: opción `fast` y `usesClaude()`.
- `ai/providers/http-ai.provider.ts`: caché de 1 h para lo fijo, tokens de caché, tope mínimo para DeepSeek (razona dentro del mismo tope).
- `ai-agents/triage.ts`: clasificador (instrucciones, lectura tolerante del JSON). `ai-agents/answer-check.ts`: respaldo de precios y enlaces, función pura.
- `ai-agents/store/store-tools.ts`: `prefetch()`. `ai-agents.service.ts`: orquesta clasificar → buscar → responder → revisar.
- `store/store-catalog.service.ts`: lectura de recientes y confirmación en vivo guardada 2 minutos.
- `billing/*`: tokens de caché en el registro y en el costo.
- Interfaz: interruptor en «Avanzado» del agente.

Seguridad: el texto del cliente llega al clasificador como dato; lo peor que logra es elegir modelo o buscar otro producto público.
Migración: ninguna (`smartRouting` ausente = encendido). Vuelta atrás: apagar el interruptor.
