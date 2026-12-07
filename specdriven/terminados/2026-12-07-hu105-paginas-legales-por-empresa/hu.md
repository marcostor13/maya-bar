# HU105 — Páginas legales por empresa para su app de Meta

## Historia

**Como** empresa que conecta WhatsApp con su propia app de Meta,
**quiero** que Maya CRM me genere mis URL de política de privacidad, términos del servicio y eliminación de datos,
**para** completar la configuración de mi app, pasarla a modo Live y cumplir con mis clientes sin contratar a nadie que me haga una web legal.

## Contexto (estado actual)

- Maya ya tiene sus páginas legales: `/privacidad`, `/terminos` y `/eliminacion-datos`. Están en `frontend/src/app/pages/legal/legal.ts`, el texto está fijo en `legal.data.ts` con `LEGAL_CONTACT` = Maya, y las rutas se prerenderizan (`app.routes.server.ts`).
- WhatsApp se conecta de dos formas:
  - **Embedded Signup con la app de Maya** (`FACEBOOK_APP_ID`, `whatsapp-oauth.service.ts`). Meta solo pide las URL de Maya, que ya existen.
  - **App de Meta propia de la empresa**: `waAppSecret` y webhook por cuenta (`whatsapp-account.schema.ts`, `whatsapp-accounts.service.ts#appSecretFor`). Meta exige en *esa* app una URL de privacidad para pasar a Live, además de términos y eliminación de datos (URL de instrucciones o callback). El responsable de los datos es la empresa, no Maya, así que las páginas de Maya no sirven.
- `Tenant` ya tiene un `slug` único, un `ruc` y `billingInfo` (razón social y dirección), un dominio propio (HU25) y marca blanca (HU72).
- No hay ninguna ruta pública ni ningún modelo para solicitudes de borrado de datos de los clientes finales.

## Propuesta

1. **Ficha legal** en `Tenant`, campo `legalProfile`:
   - `legalName`, `ruc`, `address`, `privacyEmail`, `website?` y `retentionMonths`;
   - `enabled`, `acceptedAt` y `updatedAt`.

   Al abrir la ficha por primera vez se rellena con `billingInfo` y `ruc`.
2. **Plantillas parametrizadas**: convertir `legal.data.ts` en `buildLegalDocs(entity)`. Las páginas de Maya pasan a ser `buildLegalDocs(MAYA)`, con el mismo texto que hoy. Las páginas de una empresa dicen:
   - que la empresa es la responsable de los datos;
   - que Maya CRM y Meta los tratan por encargo;
   - qué datos llegan por WhatsApp y para qué se usan;
   - cuánto tiempo se conservan;
   - los derechos ARCO (Ley 29733, Perú);
   - cómo pedir que se borren los datos.
3. **Rutas públicas** con `RenderMode.Server` y sin login:
   - `/l/:slug/privacidad`, `/l/:slug/terminos` y `/l/:slug/eliminacion-datos`;
   - `/l/:slug/eliminacion-datos/estado/:code`.

   Si la empresa tiene dominio propio (HU25) o panel de marca blanca (HU72), las mismas rutas responden también en ese dominio.
4. **Backend público** con límite de peticiones:
   - `GET /public/legal/:slug` devuelve la ficha pública. Da 404 si la empresa está inactiva o suspendida, o si `enabled` es falso.
   - `POST /public/legal/:slug/data-deletion` recibe teléfono, correo opcional y comentario. Lleva un captcha Turnstile, como el registro.
   - `GET /public/legal/:slug/data-deletion/:code` devuelve el estado de la solicitud.
5. **Solicitudes de borrado**: colección nueva `DataDeletionRequest`.
   - Campos: `tenantId`, `phone`, `email`, `code`, `status` (`pending` | `done` | `rejected`) y fechas.
   - Al llegar una solicitud se avisa a la empresa con una notificación en el panel y un correo a `privacyEmail`.
   - La empresa la resuelve desde el panel. Al aprobarla se borran el contacto, sus conversaciones y sus mensajes de esa empresa: hay que reutilizar el borrado de contacto existente o completarlo.
6. **Panel**:
   - Configuración → "Páginas legales", a pantalla completa con `app-form-page` y `[dirty]`.
     - Muestra una vista previa de los 3 textos y la casilla "Revisé el texto y lo adopto como mío"; sin marcarla no se publica.
     - Tiene botones para copiar las 3 URL y la bandeja de solicitudes de borrado.
   - En la cuenta de WhatsApp conectada con app propia, las 3 URL aparecen junto a la URL del webhook, con botón de copiar. Si la ficha está incompleta, se muestra un aviso con un enlace a la ficha.
   - Para guardar la ficha y resolver solicitudes hace falta el permiso de configuración de la empresa (admin).
7. El callback `signed_request` de Meta queda fuera de esta historia. Es para apps con Facebook Login; una app que solo usa Cloud API acepta una URL de instrucciones.

## Criterios de aceptación (borrador)

- C1: una empresa con la ficha completa y publicada ve sus 3 URL en Configuración → "Páginas legales" y en su cuenta de WhatsApp con app propia.
- C2: `GET /l/{slug}/privacidad` sin sesión responde 200 con HTML ya renderizado en el servidor (no un esqueleto de SPA). Ese HTML contiene la razón social, el RUC, la dirección y el correo de la empresa, y menciona a Maya CRM como encargado del tratamiento.
- C3: las URL de una empresa sin publicar, inactiva o suspendida responden 404.
- C4: `/privacidad`, `/terminos` y `/eliminacion-datos` de Maya siguen prerenderizadas y con el mismo texto que antes.
- C5: un visitante envía una solicitud de borrado desde `/l/{slug}/eliminacion-datos`.
  - Recibe un código y puede consultar su estado en la URL de estado.
  - La empresa la ve en su bandeja y recibe un correo.
- C6: al aprobar la solicitud se borran el contacto, sus conversaciones y sus mensajes de esa empresa, y nada de otra empresa. El estado pasa a `done`.
- C7: ninguna respuesta pública expone `_id`, token ni datos internos de la empresa fuera de la ficha legal. Se aplican el captcha y el límite de peticiones.
- C8: sin la casilla "Revisé el texto" no se puede publicar.
- C9 **[usuario]**: la URL de privacidad generada se acepta en la configuración de una app de Meta real y la app pasa a modo Live.

## Pruebas esperadas

- Unitarias: `buildLegalDocs` con los datos de Maya (el texto no cambia) y con los de una empresa, y el servicio de solicitudes de borrado (estados y aislamiento por empresa).
- e2e de API:
  - ficha pública: 200, 404 sin publicar y 404 de una empresa suspendida;
  - solicitud de borrado: creación, consulta por código y aprobación que borra solo los datos de esa empresa.
- e2e de navegador: llenar la ficha, publicarla, copiar la URL y abrirla sin sesión.

## Fuera de alcance

- Callback `signed_request` de Meta.
- Textos en otros idiomas y plantillas legales de otros países.
- Las páginas no son asesoría legal: la empresa adopta el texto bajo su responsabilidad.
