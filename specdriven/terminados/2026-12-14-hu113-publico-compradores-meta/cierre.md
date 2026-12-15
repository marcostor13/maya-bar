# HU113 — Público de compradores en Meta Ads · Cierre

- **Cerrada:** 2026-12-14
- **Estado:** Terminada con pendientes del usuario (aceptar términos, activar) y sin prueba real contra Meta
- **Verificación (spec-verifier):** 7 CUMPLE · 2 PARCIAL (C5, C8; enlace y detección corregidos después)
- **Commits:** ninguno todavía

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md` · ADR: `decisiones/0007-publico-compradores-por-numero.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Lista de cuentas publicitarias | CUMPLE | `meta-audience.service.ts` `adAccounts`, spec |
| C2 | Crear / reutilizar el público | CUMPLE | `configure`, spec |
| C3 | Solo hashes SHA-256 | CUMPLE | spec (64 hex, sin número en claro) |
| C4 | Lotes de 10.000 y cron diario | CUMPLE | spec (12.000 → 2 lotes) |
| C5 | Error accionable | CUMPLE (tras corregir) | detección por palabra completa o código 2650 |
| C6 | Desactivar | CUMPLE | `configure(enabled:false)`, filtro del cron |
| C7 | Seguridad (DTO, MANAGE_ROLES, tenant) | CUMPLE | DTO + controlador |
| C8 | Interfaz | CUMPLE (tras corregir) | `whatsapp-settings.ts`, enlace "Aceptar términos en Meta" clicable |
| C9 | Guía para el usuario | [usuario] | `docs/meta-conversiones-whatsapp.md` §2d |

## Qué se implementó

- `MetaAudienceService`/`MetaAudienceController`: cuentas publicitarias, público "Compradores — Maya CRM", subida de hashes del teléfono, cron 04:30 Lima y "Sincronizar ahora".
- Bloque "Público de compradores" en Configuración → WhatsApp.

## Pruebas

- Backend completo en verde (salvo `rag`, previo); `whatsapp-settings.spec.ts` y build del frontend OK.

## Pendientes, riesgos y notas

- **Alto:** formato de las llamadas a Graph solo probado con simulacro; validar con Meta de verdad al activarlo.
- `GET /whatsapp-accounts` devuelve `waAccessToken` (previo, ahora con `ads_management`).
- Sin paginación de cuentas publicitarias; `account()` no filtra `cloudapi`; un `lastError` viejo se ve con el público apagado; cambiar de cuenta exige apagar y encender.
- No se quita del público a quien deja de ser comprador (fuera de alcance).
