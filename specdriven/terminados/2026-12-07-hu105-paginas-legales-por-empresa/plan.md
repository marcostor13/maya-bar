# HU105 — Páginas legales por empresa · Plan técnico

## Estado actual

- Páginas legales de Maya: `frontend/src/app/pages/legal/legal.ts` y `legal.data.ts`. Se prerenderizan (`app.routes.server.ts:14-16`).
- La ruta `guias/:slug` ya usa `RenderMode.Server` con un resolver sin interceptores (`pages/content/guide.resolver.ts`): es el patrón a copiar.
- `Tenant` tiene `slug` único, `ruc`, `billingInfo` e `isActive` (`backend/src/tenants/tenant.schema.ts`). La suspensión pone `isActive: false`.
- Controladores públicos con `ThrottlerGuard` y `TurnstileService` como proveedor: `billing/checkout.controller.ts`.
- Teléfonos: `shared/phone.ts`. `Customer.phone` se guarda en formato display y `Conversation.contact` en dígitos (WhatsApp) o como correo.
- El borrado definitivo de una conversación es `conversation-trash.service.ts#destroy`, que hoy es privado.
- Avisos: `PushService.sendToTenant` (`push/push.service.ts:177`) y `MailService.sendHtml` (`mail/mail.service.ts:476`).
- Configuración de WhatsApp: `pages/settings/whatsapp-settings.ts`, que muestra la URL del webhook en `:134`.

## Diseño

- **Datos**
  - En `Tenant`, el campo `legalProfile?: { legalName, ruc?, address, privacyEmail, website?, retentionMonths, enabled, acceptedAt?, updatedAt }`, como `type: Object`. Es un campo nuevo y opcional, así que no hay migración.
  - Colección `DataDeletionRequest`: `tenantId` (índice), `code` (único), `phone?`, `phoneDigits?`, `email?`, `comment?`, `status` (`pending` | `done` | `rejected`), `reason?`, `resolvedAt?`, `resolvedBy?` y `deleted?` (conteos), con timestamps.
- **API** (módulo nuevo `backend/src/legal-pages/`)
  - Privada, `@Controller('legal-pages')`, con JwtAuthGuard y rol TENANT_ADMIN:
    - `GET me` devuelve `{ profile, slug, urls, suggested }`, donde `suggested` son los datos tomados de `billingInfo`, `ruc` y `email`;
    - `PUT me` recibe `UpdateLegalProfileDto` y valida con class-validator;
    - `GET requests?status=`;
    - `POST requests/:id/approve`;
    - `POST requests/:id/reject` con `{ reason }`.
  - Pública, `@Controller('public/legal')`, con ThrottlerGuard:
    - `GET :slug` (60/min);
    - `POST :slug/data-deletion` (5/15 min, con Turnstile);
    - `GET :slug/data-deletion/:code` (60/min).
  - Para el borrado:
    - `ConversationTrashService.purgeContacts(tenantId, contacts[])` es nuevo y se exporta desde ConversationsModule;
    - los contactos, sus actividades y sus oportunidades se borran con modelos registrados en el módulo nuevo.
- **Interfaz**
  - `pages/legal/tenant-legal.data.ts`: `buildTenantLegalDocs(profile)`.
  - `pages/legal/tenant-legal.ts`: un componente para las 4 rutas.
    - Recibe los datos con un resolver.
    - Si el resolver devuelve `null`, muestra "no disponible" y pone el código 404 con `RESPONSE_INIT`.
    - Incluye el formulario de eliminación con Turnstile (solo en el navegador) y la vista de estado.
  - Rutas `l/:slug/privacidad|terminos|eliminacion-datos` y `l/:slug/eliminacion-datos/estado/:code`, con `RenderMode.Server`.
  - `pages/settings/legal-settings.ts` en la ruta `/settings/legal` (moduleGuard `settings` y roleGuard `TENANT_ADMIN`):
    - tarjeta de estado con las URL y botones de copiar;
    - `app-form-page` para la ficha, con `dirty` y la casilla de aceptación;
    - bandeja de solicitudes con aprobar (ConfirmService con `danger`) y rechazar.
  - El enlace a la ficha va en `settings.ts`, junto a "Mi plan".
  - En `whatsapp-settings.ts`, el bloque de las URL legales aparece en las cuentas sin `tokenExpiresAt`.
  - API del frontend: `core/api/legal-pages-api.service.ts`.
- **Integraciones externas:** Turnstile (ya existe) y Resend (ya existe). Nada nuevo.

## Seguridad

- **Qué se protege:**
  - los datos del tenant, expuestos solo en la ficha pública con una lista explícita de campos;
  - los datos de los contactos, que solo borra el admin de la misma empresa;
  - la plataforma, frente al spam de solicitudes.
- **Amenazas y defensa:**
  - Enumerar slugs: solo revela empresas que publicaron su ficha, que es información pública por diseño.
  - Spam de solicitudes: throttle y Turnstile. Además, una solicitud no borra nada sin que el admin la apruebe.
  - Borrado cruzado entre empresas: todas las consultas filtran por `tenantId` del JWT y por el `tenantId` de la solicitud.
  - Adivinar códigos de seguimiento: son aleatorios (50 bits) y la consulta solo devuelve el estado y las fechas.
  - XSS: las plantillas usan interpolación de Angular, sin `innerHTML`.

## Observabilidad

- Se registran `solicitud creada: tenant=<id> code=<code>` y `solicitud resuelta: tenant=<id> id=<id> estado=<s> borrados=<n>`, sin teléfono ni correo.
- Los fallos del correo o del push se registran sin detener la solicitud.

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| El SSR no alcanza la API en producción | Mismo patrón que `guias/:slug`, que ya funciona con `environment.apiUrl` |
| Aprobar por error borra datos irreversiblemente | ConfirmService con `danger` y texto explícito |
| Teléfonos guardados en formatos distintos | Se buscan tanto el display normalizado como el valor crudo |

## Estrategia de pruebas

- **Unitarias:**
  - backend: `legal-pages.service.spec.ts` (ficha pública, validación de publicación, creación con aviso, aislamiento de la aprobación con modelos simulados);
  - frontend: `buildTenantLegalDocs`, `legal-settings` y `whatsapp-settings` (URL o aviso).
- **e2e de API:** `backend/test/legal-pages.e2e-spec.ts` cubre C2, C3, C5, C6, C7 y C8.
- **Manual:** `curl` al SSR (`/l/{slug}/privacidad`) para ver el HTML renderizado.

## Fases

1. Backend completo (datos, API, borrado) con pruebas.
2. Páginas públicas SSR.
3. Panel: ficha, bandeja y URL en WhatsApp.

## ADRs

- No aplica: no hay librerías ni proveedores nuevos, y el modelo de datos es aditivo.
