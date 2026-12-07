# HU105 — Páginas legales por empresa para su app de Meta · Cierre

- **Cerrada:** 2026-12-07
- **Estado:** Terminada con pendientes del usuario
- **Verificación (spec-verifier):** 2 vueltas.
  - 1.ª: 8 CUMPLE y 1 NO VERIFICADO [usuario], con 1 hallazgo alto y 3 medios.
  - 2.ª: 8 CUMPLE y 1 NO VERIFICADO [usuario], con 2 hallazgos medios.
  - Corregidos después de la 2.ª: M1, M2 y el refresco de la tabla.
- **Commits:** sin commit

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | URL en `/settings/legal` y en las cuentas manuales de WhatsApp | CUMPLE | `frontend/src/app/pages/settings/legal-settings.ts`, `whatsapp-settings.ts`; specs `legal-settings.spec.ts`, `whatsapp-settings.spec.ts` |
| C2 | HTML renderizado en el servidor con los datos de la empresa y Maya como encargado | CUMPLE | `app.routes.server.ts`, `pages/legal/tenant-legal*.ts`; SSR comprobado con curl (200 en las 3 rutas) |
| C3 | 404 si la empresa no publicó, está inactiva o no existe | CUMPLE | `legal-pages.service.ts#publishedTenant`; `backend/test/legal-pages.e2e-spec.ts`; SSR 404 con `RESPONSE_INIT` |
| C4 | Las páginas de Maya no cambian | CUMPLE | diff vacío de `legal.data.ts`/`legal.ts`; siguen prerenderizadas |
| C5 | Solicitud → código → estado → bandeja + correo | CUMPLE | e2e de API; unitaria del servicio (correo y push simulados) |
| C6 | Aprobar borra solo lo de esa empresa y pasa a `done` | CUMPLE | e2e: empresa A borrada (incluido un contacto sin código de país), empresa B intacta |
| C7 | Sin campos internos; captcha; límite en el envío; logs sin datos personales | CUMPLE | lista explícita en `publicProfile`; `legal-pages.controller.spec.ts`; `@Throttle` 5/15 min en el POST |
| C8 | Sin aceptación, o con RUC o correo inválidos, responde 400 | CUMPLE | DTO + e2e; además hay que volver a aceptar en cada publicación |
| C9 | La app de Meta acepta la URL y pasa a Live | NO VERIFICADO [usuario] | Requiere desplegar y una app de Meta real |

## Qué se implementó

- **Backend: datos y API**
  - Campo `Tenant.legalProfile` y colección `DataDeletionRequest`. La solicitud borra el teléfono, el correo y el comentario al completarse.
  - Módulo `backend/src/legal-pages/`:
    - API privada `legal-pages/*`, solo para TENANT_ADMIN y con auditoría;
    - API pública `public/legal/:slug`, sin límite en las lecturas (el SSR comparte una sola IP), con Turnstile y límite de 5 cada 15 min en el envío.
- **Backend: borrado y aviso**
  - Al aprobar se borran de esa empresa los contactos (por teléfono, también sin código de país, o por correo), sus actividades, sus oportunidades, sus conversaciones y sus mensajes. Usa `ConversationTrashService.purgeContacts`.
  - Al llegar una solicitud se avisa por push y por correo al `privacyEmail`, sin datos del solicitante.
- **Frontend: páginas públicas**
  - `buildTenantLegalDocs` y las páginas SSR `/l/:slug/{privacidad,terminos,eliminacion-datos}` y `/eliminacion-datos/estado/:code`, con formulario y Turnstile.
  - Responden 404 si la ficha no existe y 503 si la API falla por otra causa.
- **Frontend: panel**
  - `/settings/legal`: ficha a pantalla completa con vista previa en vivo de los 3 textos y casilla de aceptación obligatoria en cada publicación. Incluye las URL con botón de copiar y la bandeja de solicitudes, con borrar (que pide confirmación) y rechazar con motivo.
  - Enlace desde Configuración. Las URL, o un aviso, aparecen en las cuentas de WhatsApp añadidas a mano.

## Lo que tiene que hacer el usuario

- Desplegar: las URL `https://mayacrm.site/l/...` no existen hasta el push a `main`.
- Probar C9 con una app de Meta real siguiendo [`docs/paginas-legales-app-meta.md`](../../../docs/paginas-legales-app-meta.md).

## Pruebas

- `backend npm run build` → OK.
- `backend npm test` → 163/163 suites, 1889/1889 pruebas.
- e2e de API completa → 51/51 suites, 338/338 pruebas. Se corrió antes de M1 y M2; los cambios posteriores no tocan el backend salvo `@SkipThrottle`.
  - La repetición final la detuvo el sistema por falta de memoria, no por un fallo.
  - `legal-pages.e2e-spec.ts` → 6/6 tras las correcciones.
- `frontend npx ng test` → 1131/1133. Los 2 fallos (`checkout.spec`, `landing.spec`) fueron timeouts por correr a la vez que la e2e del backend; aislados pasan 32/32.
  - Los specs de HU105 → 29/29.
- `frontend npm run build` → OK (35 rutas prerenderizadas).
- Lint de `src/legal-pages` y de la e2e → sin incidencias.
- SSR manual (backend e2e en el puerto 3100 y `ng serve` e2e en el 4300):
  - las 3 páginas responden 200 con la razón social, el RUC y Maya CRM;
  - un slug inexistente responde 404;
  - `/privacidad` de Maya no cambia.

## Pendientes, riesgos y notas

- No hay e2e de navegador (Playwright) del flujo completo.
- No se sirven las rutas en dominio propio ni en marca blanca (HU25/HU72).
- El aviso de solicitud nueva es push web y correo; no hay bandeja de notificaciones dentro del panel.
- La heurística "app propia = cuenta sin `tokenExpiresAt`" puede mostrar las URL en una cuenta de Embedded Signup sin vencimiento. Es inofensivo.
- Una solicitud solo por teléfono no borra conversaciones de Instagram o Messenger ni de WhatsApp identificadas por BSUID.
- `approve` no es atómico: dos aprobaciones simultáneas repiten el borrado, sin otro daño.
- Las pestañas de la vista previa no tienen navegación con flechas, y el modal de rechazo no atrapa el foco.
- Los textos son una plantilla, no asesoría legal: la empresa los adopta al marcar la casilla.
