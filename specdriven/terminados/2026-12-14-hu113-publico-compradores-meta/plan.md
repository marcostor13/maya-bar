# HU113 — Público de compradores en Meta Ads · Plan técnico

## Estado actual

- Los números conectados por Embedded Signup guardan `waAccessToken`; el de IGNIA tiene `ads_management`.
- `MetaGraphClient` (`backend/src/shared/meta-graph.client.ts`) hace GET/POST a Graph.
- Configuración → WhatsApp (`frontend/src/app/pages/settings/whatsapp-settings.ts`) ya tiene la tarjeta de conversiones (HU109).

## Diseño

- **Datos**: `WhatsAppAccount.metaAudience?: { enabled, adAccountId, adAccountName?, audienceId?, uploaded?, lastSyncAt?, lastError?, lastErrorAt? }`.
- **Servicio**: `MetaAudienceService` (módulo de conversiones, que ya tiene los esquemas de cuenta y contacto; se añade `Lead`).
  `adAccounts(id, tenant)`, `configure(id, tenant, {enabled, adAccountId})`, `sync(account)`, cron diario `syncAll()`.
  Normalización con `phoneDigits` y hash `sha256` de `crypto`.
- **API** (`MetaAudienceController`, `whatsapp-accounts/:id/…`, `JwtAuthGuard` + `MANAGE_ROLES`):
  `GET :id/ad-accounts`, `PATCH :id/meta-audience { enabled, adAccountId? }`, `POST :id/meta-audience/sync`.
- **Interfaz**: en la tarjeta del número, bloque "Público de compradores": selector de cuenta (carga bajo demanda), interruptor, "Sincronizar ahora", subidos/fecha/error.

## Seguridad

Tenant del JWT, `MANAGE_ROLES`, DTO con regex de id. Solo hashes salen hacia Meta. El token no se devuelve.

## Observabilidad

Log por sincronización con cuenta y cantidad (sin teléfonos). Error visible en la tarjeta.

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Términos de públicos no aceptados (Meta código 2650 / mensaje "terms") | Error con enlace `https://business.facebook.com/ads/manage/customaudiences/tos/?act=<id>` |
| Token sin `ads_management` | Error que pide reconectar el número |
| Lista grande | Lotes de 10.000 |

## Estrategia de pruebas

- Unitarias del servicio (Graph simulado) y DTO; prueba de frontend de la tarjeta.

## Fases

1. Backend + pruebas. 2. Interfaz + prueba. 3. Documentación.

## ADRs

- `decisiones/0007-publico-compradores-por-numero.md`: el público cuelga del número (su token), no de la empresa.
