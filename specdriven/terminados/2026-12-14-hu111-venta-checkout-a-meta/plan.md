# HU111 — Ventas del checkout a Meta Ads · Plan técnico

## Estado actual

- `CheckoutService.onPaid(handler)` (`backend/src/billing/checkout.service.ts`) avisa a los suscriptores cuando una sesión queda pagada (lo usa el alta automática, HU47).
- `ConversionsService.report` (`backend/src/conversions/conversions.service.ts`) resuelve el anuncio por teléfono (`resolve`) y encola Ignia/Meta.
- `CONVERSION_REF_TYPES` no incluye `checkout`.

## Diseño

- **Datos**: añadir `checkout` a `CONVERSION_REF_TYPES` (sin migración: es un enum de valores nuevos).
- **Servicio**: `PlatformSalesService` en `ConversionsModule`; en `onModuleInit` se suscribe a `CheckoutService.onPaid` (inyectado `@Optional`, módulo de cobro global). `purchaseFor(session)` decide si aplica y calcula el monto; `onPaid` llama a `conversions.report` dentro de `try/catch`.
- **Config**: `PLATFORM_SALES_TENANT_ID` (ObjectId de la empresa de ventas).
- **Interfaz**: no aplica.

## Seguridad

Sin endpoint nuevo. El tenant de ventas sale de la configuración del servidor, nunca de la petición.
A Meta solo va `ctwa_clid` (HU109).

## Observabilidad

Log `Venta del checkout <publicId> reportada…` o el motivo de no reportarla (sin datos personales).

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Variable apuntando a otra empresa | Se documenta el id exacto de IGNIA |
| Aviso de pago duplicado | Índice único por tenant/evento/refType/refId/destino |

## Estrategia de pruebas

- Unitarias de `PlatformSalesService` (C1–C5).

## Fases

1. Servicio + prueba + documentación.

## ADRs

- No aplica.
