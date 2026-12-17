# HU115 — Cierre

Fecha: 2026-12-16 · Estado: **terminada con pendientes del usuario**

## Qué se hizo

### Firma de los webhooks
- `/ig/webhook` y `/messenger/webhook` verifican `X-Hub-Signature-256`: HMAC-SHA256 del cuerpo crudo, comparado en tiempo constante.
  - Instagram acepta `INSTAGRAM_APP_SECRET` o `FACEBOOK_APP_SECRET`.
  - Messenger acepta `FACEBOOK_APP_SECRET`.
- Responden **401** y registran el error si la firma falta, si no es válida o si no hay secreto configurado.
- Lead Ads queda cubierto por la firma general. Se quitó su comprobación duplicada, que además aceptaba peticiones cuando no había secreto.
  - **Cambio de comportamiento:** sin `FACEBOOK_APP_SECRET`, Lead Ads ahora devuelve 401.

### Procesamiento de eventos
- Se procesan todos los `entry[]` × `messaging[]`. Cada evento va aislado, y también cada lead del lote.
- `ingest` ignora un mensaje entrante cuyo `externalId` (`mid`) ya existe en la conversación.
- Ecos de Messenger:
  - con el `app_id` propio se ignoran;
  - los de otra app se archivan como mensaje humano y apartan al agente.
- Instagram y Messenger se rutean solo a cuentas activas; si hay varias, a la más reciente.

### Versión de Graph
- `graphVersion()` toma `META_GRAPH_VERSION`, o `v23.0` por defecto (antes era `v21.0`).
- Se lee en cada uso, así que también funciona con el valor de `.env`.
- La usan:
  - el cliente común;
  - el OAuth de Messenger;
  - WhatsApp;
  - conversiones y públicos.
- Está documentada en `.env.example`.

## Verificación

**Mecánica:**
- build y lint;
- 41 suites unitarias, 406 pruebas;
- e2e:
  - meta-webhooks: Instagram, y Messenger con lote, eco propio y eco ajeno;
  - lead-ads;
  - platform;
  - otras 6 suites que tocan cuentas;
  - en total 69 pruebas, todas en verde.

**Independiente (spec-verifier):** 6 CUMPLE · 2 PARCIAL.

| Hallazgo | Estado |
|---|---|
| C8: la versión se leía al importar, antes de `.env`, y seguía fija en otros servicios | Corregido |
| Sin e2e de Messenger | Corregido |
| Un lead que falla tumbaba los siguientes del lote | Corregido |
| `META_GRAPH_VERSION` faltaba en `.env.example` | Corregido |
| C5: la idempotencia no es atómica (no hay índice único `{conversationId, externalId}`) | Pendiente. Crear el índice exige limpiar antes los duplicados históricos en producción. Dos entregas simultáneas del mismo `mid` son raras: Meta reintenta tras timeouts, no en paralelo. |
| Sin límite de frecuencia en los webhooks | Aceptado. Una petición sin firma cuesta un HMAC y se rechaza; solo Meta puede producir una firmada. La spec decía que había un throttler global y no lo hay: queda corregido aquí. |
| Ruteo: "no adivinar la empresa dueña de la Página" | Se hace en HU118 (unicidad de cuenta entre empresas). |

## Pendientes del usuario
- **[usuario] Antes de desplegar,** confirmar en Coolify que `INSTAGRAM_APP_SECRET` y `FACEBOOK_APP_SECRET` son los de las apps suscritas a los webhooks. El 16-12 estaban definidos. Si no coinciden, Instagram y Messenger rechazarán todo con 401.
