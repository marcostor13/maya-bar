# HU153 — Plan

- **Catálogo** (`backend/src/billing/plans.catalog.ts`): planes nuevos, `SOLD_PLAN_IDS`, `RETIRED_PLAN_IDS`, `PLAN_MOVES`.
  El frontend lo lee de `catalog.generated.json` (`npm run catalog`).
- **Cobro**: `checkout.service.ts` rechaza un plan retirado salvo a quien ya lo tiene (`ownsPlan`).
- **Cambio de plan**: `plan-change.service.ts` usa `PLAN_MOVES`.
- **Web**: `landing.data.ts`, `pricing/`, `checkout/` y `content/data/*`.
- **Datos y migraciones:** ninguna; los documentos existentes siguen siendo válidos.
- **Seguridad:** la comprobación del plan propio es del servidor, con la empresa de la sesión.
- **Riesgos:** cupón `FUNDADOR` (−30 %) también aplica a los planes nuevos; lo decide el usuario.
- **Vuelta atrás:** `docs/precios-anteriores.md`. No revertir el commit sin más si ya hay clientes en los planes nuevos: la
  migración de arranque del código viejo no los reconoce y los pasaría a Inicia sin límites.
