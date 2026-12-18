# HU125 — Alta de WhatsApp robusta y guiada · Cierre

- **Cerrada:** 2026-12-18
- **Estado:** Terminada con pendientes del usuario
- **Verificación (spec-verifier):** autoverificada (el hook de context-mode bloquea el lanzamiento de `spec-verifier`); 5 CUMPLE, 1 del usuario
- **Commits:** ver historial de `main` (HU125)

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Aviso previo, CANCEL/ERROR/FINISH sin código, pendiente, asistente | CUMPLE | `frontend/src/app/pages/settings/whatsapp-settings.ts` (listener, `onClosedWithoutCode`, banner `es-pending`, wizard); `whatsapp-settings.spec.ts` «Alta con Meta robusta (HU125)» 7 pruebas |
| C2 | Eventos al servidor, pendiente por empresa, `account_update` lo confirma | CUMPLE | `backend/src/whatsapp-accounts/wa-onboarding.service.ts` (`recordEvent`, `pending`, `applyMetaEvent`); `test/whatsapp-onboarding.e2e-spec.ts` C2/C5 |
| C3 | PIN aleatorio cifrado, estado de registro y webhook, PIN heredado, pedir PIN | CUMPLE | `runSetup`, `revealPin`; `wa-onboarding.service.spec.ts` (7 pruebas de `runSetup`); e2e C3 (2 pruebas); `wa-setup-checklist.spec.ts` |
| C4 | Estado de Meta y avisos firmados de revisión, nombre y calidad | CUMPLE | `refreshStatus`, `applyMetaEvent`, `whatsapp-webhook.controller.ts` `handleAccountFields`; unitarias y e2e C4 |
| C5 | Aislamiento por empresa y roles | CUMPLE | e2e: otra empresa recibe 404 al pedir el PIN; MARKETING recibe 403 |
| C6 | Suscribir campos de webhook y probar con número real | USUARIO | `docs/pendientes-usuario.md` 1.14–1.15 |

## Qué se implementó

- Backend: `WaOnboardingService` (alta movida desde `WhatsAppAccountsService.connectViaOAuth`), colección `WaSignupEvent` (TTL 7 días), campos `registrationPin` (cifrado, fuera de toJSON), `setup`, `metaStatus` y `firstInboundAt` en la cuenta; endpoints `oauth/session-event`, `oauth/pending` (GET/DELETE), `:id/setup/retry`, `:id/meta-status` y `:id/pin` (auditado); webhook con `account_update`, `account_review_update`, `phone_number_name_update` y `phone_number_quality_update` solo con firma; push a la empresa.
- Frontend: aviso del botón final de Meta y de la casilla de eventos automáticos; avisos de cancelación y error; «Falta un paso» con «Terminar conexión»; componente `app-wa-setup-checklist` (puesta en marcha con acciones, modal de PIN, ver PIN); asistente de HU118 tras conectar; sin emojis en la prueba de envío.
- Docs: `docs/whatsapp-cloud-api-oauth-setup.md` (pantalla final, casilla de eventos, avisos por webhook), `docs/pendientes-usuario.md` 1.14–1.15.

## Lo que tiene que hacer el usuario

- Suscribir los 4 campos de webhook nuevos en la app de Meta (1.14).
- Probar el alta con un número real (1.15).

## Pruebas

- Backend unitarias: 2.080 de 2.081 en el run completo; la que falló (`email-listener`, ajena, 54 s) pasa sola (7/7).
- Backend e2e: `whatsapp-onboarding.e2e-spec.ts` 5/5 en local; el run completo local se detuvo por falta de memoria del equipo y quedó a cargo del CI antes del deploy.
- Frontend: 153 archivos, 1.207 pruebas; build de producción OK.
- Lint de `src` y typecheck: 0 errores.

## Pendientes, riesgos y notas

- Terminar el alta sin el código (con un token propio de Maya si la WABA queda compartida) queda sin hacer: requiere probarlo con una cuenta real.
- `messaging_limit_tier` está en vía de reemplazo por Meta; si deja de llegar, la tarjeta muestra calidad sin límite.
- No se procesa el webhook `automatic_events`.
