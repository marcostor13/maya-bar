# HU132 — Plan

## Estado actual

- Cupones (HU54/HU100): `backend/src/billing/coupons/` (schema, `check`, `reserve`). El checkout
  ya acepta `?cupon=` (`frontend/src/app/pages/checkout/checkout.ts:1046`).
- Alta tras el pago: `backend/src/auth/account-provisioning.service.ts` (`provision`, rama
  `new` | `existing` | `account` | `conflict`), sesión con `coupon.code`.
- Suscripción: `tenant.subscription.currentPeriodEnd`, `mpPreapprovalId`, `status`.
- «Mi plan»: `frontend/src/app/pages/settings/my-plan.ts` (TENANT_ADMIN).

## Diseño

- **Datos:** `Coupon.referrerTenantId?: ObjectId` (índice único disperso). Colección nueva
  `referrals`: `referrerTenantId`, `referredTenantId`, `sessionPublicId` (única), `couponCode`,
  `plan`, `status: credited|pending`, `creditedUntil?`.
- **Servicio** `billing/referrals/referrals.service.ts`:
  `myProgram(tenantId)`, `onFulfilled(session, tenantId, branch)`, `listAll()`.
  Código `AMIGO` + 6 caracteres sin ambigüedad; reintenta si choca.
- **API:** `GET /billing/referrals` (TENANT_ADMIN), `GET /billing/referrals/admin` (SUPERADMIN).
- **Alta:** `provision` llama a `referrals.onFulfilled` antes de `markFulfilled`, en `try/catch`.
- **Front:** `settings/referrals-panel.ts` dentro de «Mi plan» (copiar enlace, compartir por
  WhatsApp, lista). Página `pages/content/partners.ts` en `/partners`, prerender y sitemap.
- La lista para SUPERADMIN va en `admin/coupons-admin.ts` (sección «Referidos»).

## Seguridad

`tenantId` del JWT; `assertRole`. El enlace solo lleva el código público del cupón. La
idempotencia por `sessionPublicId` único evita premios dobles ante avisos repetidos de pago.

## Pruebas

Unitarias Jest del servicio, del controlador y de provisioning; Vitest del panel y de partners;
builds.

## Fases

Una sola fase, desplegable. Sin migración: campos opcionales.
