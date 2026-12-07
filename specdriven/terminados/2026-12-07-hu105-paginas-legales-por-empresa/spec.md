# HU105 — Páginas legales por empresa para su app de Meta · Especificación

Historia: `backlog/hu105-paginas-legales-por-empresa.md` · Fecha: 2026-12-07 · Estado: aprobada

## Objetivo

Las empresas que conectan WhatsApp con su propia app de Meta necesitan URL públicas de privacidad, términos y eliminación de datos donde ellas figuren como responsables. Maya CRM las genera desde una ficha legal y recibe las solicitudes de borrado de los contactos de cada empresa.

## Usuarios

- **Admin de la empresa** (TENANT_ADMIN): llena la ficha, la publica, copia las URL y resuelve las solicitudes de borrado.
- **Visitante o contacto de la empresa** (sin cuenta): lee las páginas y pide que se borren sus datos.
- **Revisor de Meta**: lee las páginas sin login y sin ejecutar JavaScript.

## Alcance

- Incluye:
  - ficha legal en `Tenant`;
  - API privada (ficha y solicitudes) y API pública (ficha, crear y consultar solicitud);
  - páginas `/l/:slug/...` renderizadas en el servidor;
  - pantalla `/settings/legal`;
  - URL legales en la cuenta de WhatsApp conectada a mano;
  - borrado de los datos del contacto al aprobar una solicitud.
- **Fuera de alcance:**
  - callback `signed_request` de Meta;
  - otros idiomas y países;
  - servir las rutas en dominios propios o de marca blanca (HU25/HU72). Solo se usa `mayacrm.site`; queda como mejora.

## Requisitos (EARS)

Funcionales:
- **R1** — Cuando el admin guarda la ficha legal (razón social, RUC, dirección, correo de privacidad, sitio web opcional y meses de conservación), el sistema debe guardarla en su empresa y devolverla junto con las 3 URL públicas.
- **R2** — Si el admin intenta publicar sin marcar "Revisé el texto y lo adopto como mío", o con campos obligatorios vacíos o mal formados, entonces el sistema debe rechazarlo con un mensaje claro.
- **R3** — Cuando alguien pide `GET /public/legal/:slug` y la empresa está activa con la ficha publicada, el sistema debe devolver solo los datos públicos de la ficha: nombre, razón social, RUC, dirección, correo, web, conservación y fecha.
- **R4** — Si la empresa no existe, está inactiva o suspendida, o su ficha no está publicada, entonces la API pública debe responder 404 y la página, una vista "no disponible" con código HTTP 404.
- **R5** — Cuando se abre `/l/:slug/privacidad`, `/l/:slug/terminos` o `/l/:slug/eliminacion-datos`, el servidor debe entregar el HTML ya renderizado. El texto se arma con los datos de la empresa como responsable y Maya CRM como encargado.
- **R6** — Cuando un visitante envía el formulario de eliminación con un teléfono o un correo válidos y el captcha, el sistema debe crear una solicitud `pending` con un código único y devolverlo. Además, debe avisar a la empresa por push y por correo al `privacyEmail`.
- **R7** — Cuando se consulta `/l/:slug/eliminacion-datos/estado/:code`, el sistema debe mostrar el estado de la solicitud sin exponer ningún dato personal.
- **R8** — Cuando el admin aprueba una solicitud, el sistema debe borrar de esa empresa:
  - los contactos con ese teléfono o correo, sus actividades y sus oportunidades;
  - las conversaciones cuyo `contact` coincide con ese teléfono (en dígitos) o correo, con sus mensajes.

  Después la marca como `done`. Si la rechaza, la marca como `rejected` con un motivo.
- **R9** — Cuando el admin abre la configuración de WhatsApp, cada cuenta conectada a mano (sin `tokenExpiresAt`) debe mostrar las 3 URL legales con botón de copiar. Si la ficha no está publicada, debe mostrar en su lugar un aviso con un enlace a la ficha.
- **R10** — Las páginas legales de Maya (`/privacidad`, `/terminos` y `/eliminacion-datos`) deben seguir prerenderizadas y con el mismo texto.

No funcionales:
- **R11** (seguridad) — La API pública tiene límite de peticiones (lectura 60/min, envío 5/15 min por IP) y el envío exige Turnstile cuando está configurado. No expone `_id`, tokens ni otros campos del `Tenant`.
- **R12** (aislamiento) — Las operaciones privadas toman el `tenantId` del JWT y solo el TENANT_ADMIN puede editar la ficha y resolver solicitudes. El borrado nunca toca datos de otra empresa.
- **R13** (privacidad) — Los logs registran ids y códigos, nunca el teléfono ni el correo del solicitante.
- **R14** (accesibilidad) — Formularios con `label`, foco visible y estados de carga, vacío, error y éxito. Feedback con Toast y confirmación con ConfirmService antes de borrar.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1, R9 | Dado un admin con la ficha publicada, cuando abre `/settings/legal` y la configuración de WhatsApp, entonces ve las 3 URL con botón de copiar (en WhatsApp, solo en las cuentas manuales) | prueba unitaria de los componentes (frontend) |
| C2 | R3, R5 | Dada una empresa publicada, cuando se pide `/l/{slug}/privacidad` sin sesión, entonces responde 200 con HTML renderizado en el servidor que trae la razón social, el RUC, la dirección y el correo, y menciona a Maya CRM como encargado | e2e de API (`GET /public/legal/:slug`) + unitaria de `buildTenantLegalDocs` + comprobación manual del HTML del SSR |
| C3 | R4 | Dada una empresa sin publicar, inactiva o inexistente, cuando se piden sus URL, entonces se obtiene 404 | e2e de API |
| C4 | R10 | Dado el cambio, las rutas de Maya siguen con `RenderMode.Prerender` y `LEGAL_DOCS` no cambia | build del frontend (prerender) + diff vacío de `legal.data.ts` |
| C5 | R6, R7 | Dado un visitante, cuando envía la solicitud, entonces recibe un código, la consulta muestra `pending`, la empresa la ve en su bandeja y se envía el correo | e2e de API + unitaria del servicio (correo y push simulados) |
| C6 | R8, R12 | Dada una solicitud de un teléfono que tienen la empresa A y la empresa B, cuando A la aprueba, entonces se borran el contacto, las actividades, las oportunidades, las conversaciones y los mensajes de A, los de B quedan intactos y el estado pasa a `done` | e2e de API |
| C7 | R11, R13 | La respuesta pública no trae `_id` ni campos internos; sin token Turnstile (con clave configurada) el envío se rechaza; los envíos tienen límite de peticiones | e2e de API (respuesta) + unitaria (captcha) + revisión del código (throttle, logs) |
| C8 | R2 | Sin la casilla de aceptación, o con un RUC o correo inválidos, publicar responde 400 | e2e de API + unitaria del formulario |
| C9 | — | **[usuario]** La URL de privacidad generada se acepta en una app de Meta real y la app pasa a Live | manual del usuario |

## Supuestos y decisiones por defecto

- **App propia = cuenta manual.** Se considera "con app propia" toda cuenta de WhatsApp sin `tokenExpiresAt`, porque las de Embedded Signup lo tienen. No hace falta exponer `waAppSecret`.
- **Las páginas de Maya no se refactorizan.** Su texto no cambia (R10). Las plantillas de empresa van en una función nueva, `buildTenantLegalDocs`. Esto se aparta de la HU, que proponía convertir `legal.data.ts`: así se evita cualquier cambio en el texto legal de Maya.
- **RUC.** Se exigen 11 dígitos (Perú). Si la empresa no es peruana, puede dejar el RUC vacío; se valida solo el formato cuando lo hay.
- **Formato del teléfono.** Se normaliza con `normalizePhone` (`shared/phone.ts`): `display` para buscar contactos y `digits` para las conversaciones de WhatsApp.
- **Borrado por correo.** Busca contactos por `email` y conversaciones con `contact` igual a ese correo (canal email).
- **Conversaciones borradas.** Se borran con la misma rutina que la papelera (`ConversationTrashService.destroy`), expuesta como método público `purgeContacts`.
- **Contenido del aviso.** El push va a los usuarios con acceso al módulo `settings`. El correo usa `MailService.sendHtml` sin datos del solicitante; solo dice que hay una solicitud nueva.
- **Código de seguimiento.** 10 caracteres base32 aleatorios, con índice único.
- **Contactos antiguos sin código de país.** También se buscan por el número nacional (ej. `999888777`), con o sin separadores. *(Añadido tras la 1.ª verificación.)*
- **Minimización.** Al completar una solicitud se borran de ella el teléfono, el correo y el comentario. Solo quedan el código, las fechas, quién la resolvió y los conteos. *(Añadido tras la 1.ª verificación.)*
- **Vista previa en la ficha.** Muestra los 3 textos generados con lo que se va escribiendo, antes de marcar la aceptación. *(Corregido tras la 1.ª verificación.)*
- **Sin e2e de navegador.** El flujo se cubre con unitarias de los componentes, e2e de API y una comprobación del SSR con curl. La e2e de Playwright que proponía la HU queda pendiente.
- **Pantalla de configuración.** Página `/settings/legal` (solo admin), enlazada desde Configuración. La ficha se edita en `app-form-page` porque tiene más de 5 campos.

## Preguntas abiertas

- Ninguna que bloquee. Servir las rutas en dominios propios queda como mejora.
