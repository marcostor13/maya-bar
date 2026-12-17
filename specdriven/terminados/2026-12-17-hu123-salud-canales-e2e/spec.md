# HU123 — Salud de los canales y pruebas de punta a punta · Spec

## Alcance
- Informe de solo lectura para el superadmin: `GET /admin/channels/health` y la sección «Salud de las cuentas» en `/admin/channels`.
- En producción, una cuenta de Instagram o Messenger sin acceso hace fallar el envío; no se simula.
- e2e de API por canal con payloads anonimizados (`test/fixtures/meta`) y e2e del OAuth de Messenger.
- Las guías y las notas para el revisor de Meta se alinean con el código.

## Criterios
- C1: el panel muestra el estado de cada cuenta (WhatsApp, Instagram, Messenger) y marca la cuenta activa con chats que lleva más de 48 h sin recibir.
- C2: en producción, sin acceso, el envío falla con error y no simula.
- C3: hay e2e de Instagram y de Messenger (webhook firmado → Bandeja → agente → eco y reintento sin duplicar; callback OAuth → selector → conexión) que corren en el CI con `npm run test:e2e`.
- C4: la documentación para el revisor coincide con el comportamiento real.

## Fuera de alcance
- Playwright del selector de Páginas: queda cubierto por el e2e de API y por `ms-page-picker.spec`.
- Estado de la suscripción del webhook por cuenta: Meta no lo informa sin otra llamada. El panel usa como señal el último mensaje recibido.
