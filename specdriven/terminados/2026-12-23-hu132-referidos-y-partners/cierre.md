# HU132 — Programa de referidos y página de partners · Cierre

- **Cerrada:** 2026-12-23
- **Estado:** Terminada
- **Verificación (spec-verifier, segunda vuelta):** 14 CUMPLE (C1–C14). C15–C17 nacieron de los defectos que encontró esa vuelta y están autoverificados: el proceso permite dos vueltas y ya se habían usado.
- **Commits:** sin commit

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

Unitaria = `backend/src/billing/referrals/referrals.service.spec.ts`; e2e = `backend/test/referrals.e2e-spec.ts`.

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Un solo cupón por empresa | CUMPLE | unitaria y e2e «C1» |
| C2 | Referido acreditado y un mes más | CUMPLE | unitaria «C2», e2e «C2 + C3» |
| C3 | Un aviso repetido no suma | CUMPLE | unitaria «C3», e2e «C2 + C3» |
| C4 | Con cobro automático queda pendiente | CUMPLE | unitaria «C4» |
| C5 | Casos sin premio y uno por empresa | CUMPLE | unitaria «C5», e2e «C5 + C13» (dos pagos, índice único real) |
| C6 | Un fallo no frena el alta | CUMPLE | `backend/src/auth/account-provisioning.service.spec.ts` |
| C7 | Permisos | CUMPLE | `referrals.controller.spec.ts`, e2e «C7» |
| C8 | Panel y copiar enlace | CUMPLE | `frontend/src/app/pages/settings/referrals-panel.spec.ts` |
| C9 | `/partners` | CUMPLE | `frontend/src/app/pages/content/partners.spec.ts` y build |
| C10 | Cupón rechazado a quien no toca | CUMPLE | `referrals-coupon.spec.ts`, e2e «C10» |
| C11 | El 15 % llega solo al primer cobro | CUMPLE | e2e «C11 + C15» |
| C12 | Demo y marca blanca sin programa | CUMPLE | unitaria y e2e «C12» |
| C13 | Premio marcado aplicado una vez | CUMPLE | unitaria «C13», e2e «C5 + C13» |
| C14 | Subida de plan en curso | CUMPLE | unitaria «C14», e2e «C2 + C3» |
| C15 | Premia el primer cobro del plan, no la implementación | CUMPLE (autoverificado) | unitaria «C15», e2e «C11 + C15» |
| C16 | Sin mes doble tras una caída | CUMPLE (autoverificado) | unitaria «C16» |
| C17 | Premio y renovación simultáneos | CUMPLE (autoverificado) | unitaria y e2e «C17» |

## Qué se implementó

- Módulo `backend/src/billing/referrals/`: cupón propio del 15 %, colección `referrals`, premio automático o pendiente, lista y «Marcar aplicado» para el SUPERADMIN.
- `onPlanCharged`, llamado en cada cobro mensual: premia el primero y repara un aviso fallido.
- `subscription.referralCredits`: anota el premio en la misma escritura que suma el mes.
- `TenantsService.activatePlan`: escritura condicional al fin de periodo leído, con reintento. Afecta a toda activación o renovación.
- Vigencia de los cupones de plan en altas mensuales con implementación (HU98): corregida para **todos** los cupones con fin, no solo los de referido.
- Panel en «Mi plan», lista en el admin de cupones y página `/partners`.

## Lo que tiene que hacer el usuario

- Compensar por fuera los premios «Por aplicar» y luego marcarlos: el botón no suma el mes ni cambia el cobro.
- Liquidar a mano las comisiones de agencias.

## Pruebas

- Backend `npm test` → 190 suites, 2161 pruebas, todas pasan.
- e2e de API → 63 suites, 390 pruebas, todas pasan. Dos de las cuatro partes salieron con código 1 porque el Mongo en memoria no cerró a tiempo en `globalTeardown`; no se corrigió.
- Frontend → 160 archivos, 1239 pruebas, todas pasan.
- e2e de navegador → 26 de 26.
- Builds y lint sin errores.
- `beforeAll` de `autopilot.service.spec.ts` (HU130) subido a 60 s, con aprobación del usuario: fallaba por tiempo con el equipo cargado.

## Pendientes, riesgos y notas

- **NO VERIFICADO:** pagos reales de Mercado Pago. Ninguna e2e de navegador abre el panel ni `/partners`.
- El límite del 15 % se revisa al abrir el pago: dos pagos abiertos a la vez pueden llevarlo ambos. El premio sale una vez. Decisión del usuario: dejarlo anotado.
- Un reembolso no retira el mes dado.
- Si falla el registro del referido fuera del alta mensual con implementación, solo queda en el log.
- Un código creado antes de pasar a marca blanca sigue sirviendo.
- El dueño de un código podría usarlo para otra empresa suya con otro correo.
- Tras sumar el mes, la caché de acceso puede tardar hasta 30 s en verlo.
