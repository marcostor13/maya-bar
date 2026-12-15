# HU114 — Resultados por anuncio · Plan técnico

## Estado actual

- `Conversation.campaign` (`kind`, `id`, `name`, `at`) marca el anuncio de origen.
- Reportes (`backend/src/reports`, `frontend/src/app/pages/reports/reports.ts`) tiene el módulo con `Lead`, `Conversation`, `Customer`.
- `conversionevents` guarda lo enviado a Ignia/Meta con `adId`.

## Diseño

- **Servicio**: `AdsResultsService.summary(tenantId, days)` en `ReportsModule` (se añaden los esquemas `ConversionEvent` y `LeadStage`).
  1. Agregación de chats por `campaign.id` con `customerIds`.
  2. Oportunidades de esos contactos; calificado = índice de etapa ≥ el de `qualified` (o ≥ 2 si no existe) y no perdida; ganada = `status: won`.
  3. Eventos de conversión por `adId`: `refType: checkout` (venta extra, una por `refId`) y `destination: meta, status: sent`.
- **API**: `GET /reports/ads?days=30` (antes de `GET /reports/:id`).
- **Interfaz**: `AdsResultsComponent` (`reports/ads-results.ts`) en la parte superior de Reportes.

## Seguridad

Tenant del JWT, `ModuleGuard('dashboard')`, solo lectura.

## Observabilidad

No aplica (lectura).

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Muchos chats | Agregación en Mongo; solo ids de contacto por anuncio |

## Estrategia de pruebas

- Unitaria del servicio con modelos simulados; prueba de frontend del componente.

## Fases

1. Servicio + endpoint. 2. Componente.

## ADRs

- No aplica.
