# HU109 — Conversiones de WhatsApp a Meta Ads · Plan técnico

## Estado actual

- Captura del anuncio: `backend/src/conversations/whatsapp-webhook.controller.ts:479`
  (`cloudReferral`) → `conversations.adReferral` en
  `conversations.service.ts` (`upsertConversation`, ~3276).
- Cola de conversiones: `backend/src/conversions/conversions.service.ts`
  (`report` → `resolve` → `create` → `deliver`, cron `sweep` cada minuto), un
  único destino (`CONVERSIONS_URL`). Índice único
  `{tenantId, event, refType, refId}` en `conversion-event.schema.ts`.
- Disparadores del embudo: `leads.service.ts:692,747` (`reportLeadStage`);
  reservas: `reservations.service.ts:121`.
- Cuenta de WhatsApp: `whatsapp-accounts/whatsapp-account.schema.ts` (WABA y
  token); controlador con `MANAGE_ROLES`.
- Cliente Graph: `shared/meta-graph.client.ts` (global, `MetaApiError`).
- Interfaz: `frontend/src/app/pages/settings/whatsapp-settings.ts` (tarjeta por
  cuenta).

## Diseño

- **Datos**
  - `ConversionEvent`: + `destination: 'ignia' | 'meta'` (default `ignia`),
    + `waAccountId?`; evento nuevo `conversation` y `refType` `conversation`.
    Índice único `{tenantId, event, refType, refId, destination}`.
  - Migración al arrancar (`onModuleInit`, idempotente): `updateMany` de los
    documentos sin `destination` → `ignia`; `dropIndex` del índice anterior
    (ignorar si no existe).
  - `WhatsAppAccount.metaConversions?: { enabled, datasetId, enabledAt,
    lastError, lastErrorAt, lastSentAt, sent }`.
- **Cola** (`ConversionsService`)
  - `report()` resuelve la atribución (acepta `referral` y `waAccountId`
    directos, que manda el chat) y crea un documento por destino aplicable:
    Ignia para `lead|schedule|purchase`; Meta si el evento tiene equivalente,
    hay `ctwa_clid` y la empresa tiene cuenta activada (preferida la del chat).
  - `deliver()` despacha por destino. Meta: carga cuenta (+token), comprueba
    activada y dataset, rechaza eventos de más de 7 días, `POST
    /{dataset}/events` con `MetaGraphClient` (v23.0); actualiza
    `metaConversions` (`sent`/`lastSentAt` o `lastError`).
  - `flushPending()` solo procesa los destinos que pueden enviar (Ignia si hay
    URL; Meta siempre).
- **API**
  - `PATCH /whatsapp-accounts/:id/meta-conversions` `{ enabled: boolean }`,
    `MANAGE_ROLES`. Activar: `GET /{waba}/dataset` → si no hay id, `POST`. Error
    de Meta → 400 con mensaje accionable.
  - `GET /whatsapp-accounts` ya devuelve el documento: incluye `metaConversions`.
- **Interfaz**: bloque "Conversiones a Meta Ads" en la tarjeta de cada cuenta:
  interruptor (checkbox con `role="switch"` y etiqueta), dataset, enviados,
  último envío y último error con indicación de reconectar. Toast en cada acción.
- **Integraciones**: API de conversiones para mensajería de Meta. Token de la
  cuenta (Embedded Signup) con `whatsapp_business_management` +
  `whatsapp_business_manage_events` (acceso avanzado).

## Seguridad

- Se protege: el token de Meta y el aislamiento por empresa. El endpoint toma
  `tenantId` del JWT y busca la cuenta con él (`findOne`). El token solo se usa
  en el servidor y no se registra en logs.
- Privacidad: a Meta no se mandan nombre, teléfono ni email (R10).
- Idempotencia: índice único por destino + reserva del intento en el barrido.

## Observabilidad

- Log por envío con evento, referencia y destino (sin datos personales).
- La cuenta guarda el último error y contadores; el usuario lo ve en la tarjeta.

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Token sin el permiso nuevo | Error accionable al activar y en la tarjeta; guía de reconexión |
| El índice viejo bloquea el segundo destino | Se elimina al arrancar; antes se migra `destination` |
| Ignia recibe un evento nuevo que no entiende | `conversation` nunca va a Ignia |
| Eventos de más de 7 días tumban el lote | Se marcan `failed` sin enviarlos; se manda de uno en uno |

## Estrategia de pruebas

- Unitarias: `conversions.service.spec.ts` (destinos, mapeo, payload, 7 días,
  errores, migración); `conversations` (disparo del chat iniciado);
  `whatsapp-accounts.service.spec.ts` (activación); frontend
  `whatsapp-settings` (interruptor y estado).
- e2e: no aplica uno nuevo (la integración es con Meta, que en e2e no se llama);
  se corren los existentes.
- Manual **[usuario]**: evento visible en el Administrador de eventos.

## Fases

1. Cola con destinos + envío a Meta (sin interfaz: inactivo hasta activar).
2. Evento de chat iniciado.
3. Activación por cuenta (API + interfaz) y guía.

## ADRs

- `decisiones/0006-conversiones-por-destino.md`
