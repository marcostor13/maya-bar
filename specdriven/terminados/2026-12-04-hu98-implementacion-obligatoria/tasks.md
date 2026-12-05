# HU98 — Implementación obligatoria en el alta pagada · Tareas

- [x] T1 — Esquema: `setup.first`, `planStartsAt`, `subscriptionUrl`, `subscriptionAuthorizedAt` → C3, C6 · prueba: build
- [x] T2 — Cotización pública con Puesta por defecto y `first` en mensual → C2 · prueba: e2e de API (`test/onboarding.e2e-spec.ts`)
- [x] T3 — `create()` público exige `setup`; `open()` con `first` (preferencia solo de implementación y preapproval con `start_date`) → C1, C3, C9 · prueba: e2e de API (`test/onboarding.e2e-spec.ts`)
- [x] T4 — `onSetupPayment()` con `first`: valida, marca la compra pagada y da de alta; `onPreapproval` authorized; `status()` → C4, C5, C6 · prueba: e2e de API (`test/onboarding.e2e-spec.ts`)
- [x] T5 — `activatePlan` con `periodEnd`; `provision` y el correo de bienvenida con el enlace de suscripción → C4, R6 · prueba: e2e de API (`test/onboarding.e2e-spec.ts`)
- [x] T6 — Frontend: checkout sin "Lo configuro yo" en público, "Hoy pagas" y nota; resultado con "Activar cobro mensual" → C8 · prueba: unitaria de frontend
- [x] T7 — Verificación mecánica (comandos de `config.md`)
- [x] T8 — Verificación independiente (`spec-verifier`)
- [x] T9 — Archivar en `terminados/` y actualizar el índice
