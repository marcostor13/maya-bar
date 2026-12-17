# Configurar Instagram DM como canal del agente de IA

Guía para conectar cuentas de Instagram (Business/Creator) al canal de IA de MAYA Platform. Usa el flujo **"Instagram API with Instagram Login"** de Meta, vigente a julio 2026 — no requiere vincular una Página de Facebook. La plataforma soporta **N cuentas de Instagram por tenant**, cada negocio conecta la suya con un click (OAuth), sin pegar tokens a mano.

---

## Parte A — Configuración única de la plataforma (una sola vez, la hace el admin de MAYA)

### A.1. Crear la app en Meta for Developers

1. Entra a [developers.facebook.com/apps](https://developers.facebook.com/apps) → **Crear app** → tipo **"Otro"** → **"Empresa"**.
2. Agrega el producto **"Instagram"** → **"API setup with Instagram login"** (no el "Instagram Graph API" clásico ligado a Páginas).

### A.2. Configurar el redirect URI de OAuth

En el producto Instagram → **Business login settings** → **Valid OAuth Redirect URIs**, agrega exactamente:

```
{PUBLIC_API_URL}/instagram-accounts/oauth/callback
```

(reemplaza `{PUBLIC_API_URL}` por la URL pública real del backend, ej. `https://api.mayacrm.site`).

### A.3. Configurar el webhook (uno solo para toda la app)

> Los datos del webhook (URL y token de verificación) solo los ve el superadmin, en **/admin/channels → Canales de Meta**. Las empresas no los ven ni los necesitan.

Meta permite **una única URL de webhook por app** — no una distinta por cuenta conectada. Todas las cuentas de Instagram de todos los tenants comparten esta misma URL; el backend distingue la cuenta usando el ID que Meta manda en cada evento.

1. App Dashboard → producto Instagram → **Webhooks**.
2. **Callback URL**: `{PUBLIC_API_URL}/ig/webhook`
3. **Verify Token**: cualquier string secreto (ej. `maya-ig-2026-xyz`) — debe coincidir con la variable de entorno del paso A.4.
4. Suscribite al campo **`messages`**.

### A.4. Variables de entorno del backend

```env
INSTAGRAM_APP_ID=<App ID de developers.facebook.com>
INSTAGRAM_APP_SECRET=<App Secret>
INSTAGRAM_VERIFY_TOKEN=<el mismo string del paso A.3>
```

`PUBLIC_API_URL` y `FRONTEND_URL` ya deberían estar configuradas (se reutilizan para armar el redirect URI y para volver a la app tras conectar).

### A.5. Permisos y modo de la app

Se solicitan automáticamente al conectar cada cuenta (Parte B):

- `instagram_business_basic`
- `instagram_business_manage_messages`

Mientras la app esté en modo **Desarrollo**, solo cuentas agregadas como *testers*/roles en el dashboard pueden conectarse (hasta 25). Para producción con cuentas de clientes/terceros hay que enviar la app a **App Review** solicitando `instagram_business_manage_messages` con "Advanced Access" — Meta pide un video demo del flujo de mensajería.

---

## Parte B — Conectar una cuenta (self-service, cada negocio/tenant)

1. En MAYA: **Configuración → Instagram**.
2. Click en **"Conectar con Instagram"**.
3. Se abre la pantalla de autorización de Instagram — el dueño de la cuenta se loguea y acepta los permisos.
4. Vuelve automáticamente a MAYA con la cuenta ya creada, el token guardado y el webhook suscripto — no hay que copiar ni pegar nada.
5. Repetir el proceso para cada cuenta adicional que se quiera conectar (n cuentas por tenant).
6. Si esa cuenta ya estaba conectada en otra empresa de Maya, se pide confirmar **«Mover a esta empresa»**: una cuenta recibe mensajes en una sola empresa.

### Renovación del token

El token dura ~60 días y **Maya lo renueva sola** cada madrugada (03:15, hora de Lima) cuando le quedan pocos días. La tarjeta muestra «Acceso renovado automáticamente · vence …» y el botón **«Renovar acceso ahora»** lo hace en el momento. Si Meta revoca el acceso, la cuenta pasa a **«Reconectar»** y se avisa al equipo: basta con volver a pulsar «Conectar con Instagram».

### Sin alta manual

Ya no existe «Añadir manualmente» ni se pegan tokens: la única vía es «Conectar con Instagram». Si una cuenta deja de recibir mensajes, el botón **«Reactivar la recepción de mensajes»** la vuelve a suscribir al webhook (campos `messages`, `messaging_seen`, `message_reactions`, `messaging_postbacks` y `messaging_referral`). Las cuentas conectadas antes de que se agregaran campos nuevos necesitan pulsarlo una vez.

---

## Parte C — Vincular el agente de IA al canal

1. En **Agentes IA**, edita el agente que va a responder por Instagram.
2. Pestaña **Canales** → sección **Instagram (DM)** → marca la(s) cuenta(s) conectadas por las que debe responder.
3. Activa **Publicado** y guarda.

## Parte D — Probar

- Desde una cuenta personal de Instagram (agregada como tester si la app sigue en modo Desarrollo), envía un DM a la cuenta profesional conectada.
- MAYA recibe el evento por el webhook único, identifica la cuenta y el tenant, genera la respuesta con IA y contesta.
- Restricción de Meta: solo se puede responder dentro de las **24 horas** posteriores al último mensaje del usuario (ventana de mensajería estándar).

## Funciones del canal (en la tarjeta de cada cuenta)

- **Preguntas frecuentes** (ícono de pregunta): hasta 4 botones que el cliente ve al abrir el chat por primera vez (ice breakers).
- **Mensaje de ausencia** (ícono de luna): respuesta automática fuera del horario elegido (hora de Lima), una vez por periodo de cierre.
- **Automatizaciones → «Llega un mensaje directo»**: disparador por canal, palabras clave, primer mensaje o mensaje que viene de un anuncio; el paso «Responder por mensaje directo» solo envía dentro de la ventana de 24 h.
- **Links** → destino «Instagram · @usuario» (`https://ig.me/m/<usuario>?ref=maya-…`): los chats que llegan por ese link se atribuyen al link en la Bandeja y en Resultados de anuncios.
- Los chats que vienen de un anuncio guardan el anuncio y salen en **Reportes → Resultados de anuncios** con el filtro por canal. (Instagram no envía conversiones a Meta Ads: está pendiente, ver HU124.)
- En producción, si una cuenta perdió el acceso, el envío **falla con un aviso** en vez de simularse.
- El superadmin ve en **/admin/channels → Salud de las cuentas** el último mensaje recibido y enviado de cada cuenta; se marca la activa que lleva más de 48 h sin recibir.

---

## Parte E — Pasar a producción (modo Live, cualquier cuenta puede conectarse)

Mientras la app esté en modo **Desarrollo**, solo las cuentas agregadas a mano como *tester* pueden usar "Conectar con Instagram". Para que cualquier negocio/tenant conecte la suya sin que vos la agregues manualmente, hay que pasar por **App Review** de Meta:

### E.1. Completar la configuración básica de la app

En App Dashboard → **Settings → Basic**:
- **App Icon** (1024×1024).
- **Privacy Policy URL** y **Terms of Service URL** (pueden ser páginas simples de MAYA).
- **Categoría** de la app (ej. "Business").
- **Data Deletion**: una URL de callback o, más simple, una página con instrucciones de cómo un usuario puede pedir que se borren sus datos.

### E.2. Generar evidencia de uso real

Meta exige al menos **una llamada exitosa a la API con cada permiso solicitado** dentro de los 30 días previos al envío. Como ya usaste "Conectar con Instagram" con tu cuenta de prueba (Parte D), esto ya debería estar cubierto — si pasó más de un mes, repetí el flujo antes de enviar.

### E.3. Solicitar Advanced Access

App Dashboard → **App Review → Permissions and Features** → buscá cada permiso y click **"Request Advanced Access"**:
- `instagram_business_basic`
- `instagram_business_manage_messages`

Para cada uno, Meta pide:
- **Descripción del caso de uso**: explicá que es un agente de atención al cliente con IA que responde DMs de Instagram para negocios (bares/restaurantes) usando MAYA Platform.
- **Video demo**: grabación de pantalla mostrando el flujo completo — click en "Conectar con Instagram", autorización, vuelta a MAYA con la cuenta conectada, un DM de prueba llegando y el agente respondiendo automáticamente.

### E.4. Business Verification (puede ser requerida)

Para permisos sensibles como mensajería, Meta a veces exige verificar la identidad del negocio en **Meta Business Manager** (razón social, documentos). Se puede completar en paralelo al App Review — un desarrollador puede pasar el review sin esto en algunos casos, pero si Meta lo pide, hay que completarlo para que la aprobación avance.

### E.5. Enviar y esperar

No hay un SLA fijo (puede ser desde días hasta un par de semanas). Motivos comunes de rechazo: caso de uso vago, falta de video demo, falta de Privacy Policy. Si rechazan, corregís lo señalado y reenviás.

### E.6. Activar modo Live

Una vez aprobados los permisos, arriba del App Dashboard hay un switch **Development / Live** — cambialo a **Live**. A partir de ahí, cualquier cuenta profesional de Instagram puede usar "Conectar con Instagram" en MAYA sin que la agregues como tester.

> Meta puede pedir periódicamente un **"Data Use Checkup"** para mantener el acceso avanzado — es un cuestionario corto de re-confirmación, no un nuevo review completo.

---

## Notas y limitaciones

- No hace falta Página de Facebook vinculada con este flujo (a diferencia del método clásico "Instagram Graph API" de años anteriores).
- El webhook es **único a nivel de app**, compartido por todas las cuentas/tenants — cada cuenta debe estar *suscripta* individualmente (`subscribed_apps`), lo cual el flujo OAuth hace automáticamente.
- El token de larga duración expira a los ~60 días; Maya lo renueva sola. Si la renovación falla, la cuenta pasa a «Reconectar».
- Documentación oficial de referencia: [Instagram API with Instagram Login — Messaging](https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/messaging-api/) y [Webhooks](https://developers.facebook.com/docs/instagram-platform/webhooks).
