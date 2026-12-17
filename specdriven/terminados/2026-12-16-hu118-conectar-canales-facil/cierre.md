# HU118: cierre (conectar Instagram y Messenger en un minuto)

Fecha: 2026-12-16.

**Verificación.** La hice yo, criterio por criterio. No pude lanzar el agente spec-verifier: el modo automático no revisa la llamada porque un hook (context-mode) cambia su entrada. Cuando se pueda, conviene hacer una verificación independiente.

## Resultado por criterio

| # | Estado | Evidencia |
|---|---|---|
| C1 | CUMPLE | `test/channels-connect.e2e-spec.ts`: el alta manual y `webhook-url` dan 403 a una empresa. `instagram-settings.spec` / `messenger-settings.spec` (C1): Configuración no muestra el webhook ni el alta manual y no lo pide al backend. |
| C2 | CUMPLE | e2e: el selector lista las Páginas sin tokens, otra empresa recibe 404, se conectan solo las marcadas y el paso pendiente se consume. `ms-page-picker.spec` (C2). `messenger-settings.spec`: al volver de Facebook Login se abre el selector. |
| C3 | CUMPLE | e2e: `/channels/overview`. `channels-overview.spec`: cada canal muestra Funcionando, Reconectar o Sin conectar, con su acción. |
| C4 | CUMPLE | e2e: en Messenger, 409 → mover; en Instagram, `confirm`. La cuenta anterior queda desactivada y marcada "Reconectar". `ms-page-picker.spec` (C4). `instagram-settings.spec` (C4): pide "Mover a esta empresa" y abre el asistente. |
| C5 | CUMPLE | e2e: un webhook firmado hace que `first-message` devuelva `received: true`. `channel-connect-wizard.spec`: el PATCH al agente añade la cuenta sin quitar las demás y el primer mensaje se detecta en vivo. |
| C6 | CUMPLE | `src/shared/meta-errors.spec.ts`: un caso por error y el genérico. |
| C7 | CUMPLE | En los modales: `aria-label` en los botones de icono, `role=dialog` y `aria-modal`, Esc cierra y el foco entra al abrir. Los estados tienen texto e icono. Los colores de canal son variables de `styles.scss` y no quedan colores fijos en las tarjetas. |
| C8 | [usuario] | Prueba real con una empresa nueva. |

## Qué cambia para el usuario

- **Configuración:**
  - la tarjeta "Canales" va arriba;
  - Instagram y Messenger se conectan con un botón;
  - no se ven tokens, ids ni webhook;
  - "Cambiar nombre" es lo único que se edita a mano.
- **Messenger:** al volver de Facebook Login se eligen las Páginas. Las que ya están en otra empresa se marcan y, si se confirma, se mueven.
- **Instagram:** si la cuenta ya está en otra empresa, se pide confirmar "Mover a esta empresa".
- **Después de conectar:** asistente en 3 pasos (conectado → agente IA → primer mensaje en vivo, con enlace a la Bandeja).
- **Errores de Meta:** se muestran en español, con la acción a seguir.
- **SUPERADMIN:** tiene `/admin/channels` con las URL y tokens del webhook y las 4 URL de cumplimiento (HU117).

## Verificación mecánica

- Backend: build 0; lint 0; jest de 43 suites / 416 pruebas; e2e de 8 suites / 48 pruebas (incluye `channels-connect`, `meta-compliance`, `meta-tokens`, `meta-webhooks`).
- Frontend: build OK (solo queda la advertencia NG8113 de `AdminTenantsComponent`, que ya existía); `ng test` de los specs de canales: 18 + 6 + 14, todas en verde.

## Pendientes

- **OAuth en la app móvil (Capacitor).** El navegador del sistema no vuelve a la app al terminar en Meta; hacen falta enlaces profundos. Mientras tanto, conectar desde la web.
- **Lead Ads.** Usa las mismas cuentas de Messenger; no tiene un selector propio.
- **Cuentas duplicadas de antes.** La unicidad entre empresas se aplica al conectar. Las cuentas que ya estén activas en dos empresas siguen así hasta que alguien reconecte.
- **[usuario] C8:** conectar una cuenta real de Instagram y una Página real desde una empresa nueva.
