# HU123 — Salud de los canales y pruebas de punta a punta · Cierre

Fecha: 2026-12-17 · Verificación: **autoverificada**. El hook de context-mode impide lanzar spec-verifier.

| # | Estado | Evidencia |
|---|---|---|
| C1 | CUMPLE | e2e `channels-flow` C1: Instagram sin recibir hace 72 h → `stale: true` y primera fila; Messenger al día → `stale: false` con último recibido y último envío. Un dueño de empresa recibe 403. `server` informa solo booleanos. `channels-admin.spec`: insignias «Sin recibir», «Reconectar» (con el error) y «Funcionando», el chip rojo del secreto que falta y un toast si falla la carga. |
| C2 | CUMPLE | `instagram.service.spec` y `messenger.service.spec`: con `NODE_ENV=production` y sin token, `sendMessage` lanza «…vuelve a conectarla…» y no llama a Graph. En desarrollo y pruebas sigue el log de simulación. |
| C3 | CUMPLE | e2e `channels-flow` (Instagram y Messenger): sin firma válida → 401; con firma, el mensaje llega a la Bandeja, el agente responde por Graph (simulado), y el reintento del webhook y el eco no duplican nada (1 entrante y 1 saliente). Payloads en `test/fixtures/meta/*.json`. e2e `channels-oauth`: un estado falso redirige con error; el callback lleva al selector; el token no sale al navegador; otra empresa no puede usar el paso pendiente; solo se guarda y suscribe la Página elegida; la misma Página en otra empresa da 409 y con «Mover» pasa a ella. Corren en el CI con `npm run test:e2e`. |
| C4 | CUMPLE | `notas-revisor.md`: selector dentro de Maya, suscripción automática, Instagram lee solo ID y usuario. `instagram-dm-setup.md` / `messenger-setup.md`: sin alta manual; renovación automática; «Reactivar la recepción» con los campos reales de `subscribed_fields`; webhook solo en /admin/channels; funciones nuevas (HU120–HU123). `pendientes-usuario.md`: pendientes 1.8–1.13. |

## Comprobaciones
- Backend: build 0. Lint 0 en los archivos tocados. jest de channel-health, instagram, messenger, cuentas y conversations: 301 pasan.
- e2e: `channels-flow`, `channels-oauth`, `inbox-ig-ms`, `interactive-ig-ms`, `ads-ig-ms` y `automations-dm`: 22 pasan.
- Frontend: `channels-admin.spec` 2 pasan. Build OK (el aviso NG8113 de `admin/tenants.ts` ya existía).

## Pendiente
- Playwright del selector de Páginas: no se hizo. Lo cubren el e2e de API y `ms-page-picker.spec`.
- [usuario] Tras desplegar, revisar /admin/channels: que los cuatro chips estén en verde y que la cuenta de Instagram, si sale «Sin recibir», se reconecte o se reactive.
