# Conversiones de WhatsApp a Meta Ads

Maya avisa a Meta Ads de lo que pasa con los chats que llegan desde un anuncio
de Click-to-WhatsApp. Así el Administrador de anuncios muestra qué campaña trae
leads y ventas, y Meta puede optimizar la entrega hacia ellos.

| Qué pasa en Maya | Evento que recibe Meta |
| --- | --- |
| Llega un chat desde un anuncio | `LeadSubmitted` |
| La oportunidad pasa a **Calificado** | `QualifiedLead` |
| La oportunidad pasa a **Ganado** (el lead es cliente) | `Purchase`, con el valor de la oportunidad |

Se envía lo que ocurre **después** de activar la función: el chat iniciado,
solo para chats nuevos; Calificado y Ganado, también para clientes que llegaron
antes por un anuncio, si Maya guardó su identificador de clic (`ctwa_clid`).
Los anuncios en Estados de WhatsApp no traen ese identificador y no cuentan.
Meta solo acepta eventos de hasta 7 días de antigüedad. No se le manda a Meta ni el
nombre, ni el teléfono, ni el correo del cliente.

## 1. Una sola vez, en la app de Meta (plataforma)

Lo hace quien administra la app "Maya IA Prod" en developers.facebook.com:

1. **Revisión de la app**: pide **acceso avanzado** a
   `whatsapp_business_manage_events`. Meta pide una descripción, un video y
   confirmar el uso permitido: guion y textos en
   [`meta-app-review/guion-conversiones.md`](meta-app-review/guion-conversiones.md).
2. **Cuando esté aprobado**, en **Facebook Login for Business → Configuraciones**
   abre la configuración cuyo id es `FACEBOOK_LOGIN_CONFIG_ID` y añade el permiso
   (debe seguir también `whatsapp_business_management`). No lo dejes puesto antes:
   podría impedir que se conecten los clientes sin rol en la app.
3. Meta exige además el nivel de acceso de la **Marketing API** en la app.

Hasta que el permiso esté aprobado, activar la función responde con un error
que pide reconectar: es lo esperado.

## 2. Cada empresa, en Maya

1. **Configuración → WhatsApp**. Si el número se conectó antes de añadir el
   permiso, pulsa **Conectar con WhatsApp** otra vez con el mismo número y
   acepta el permiso nuevo ("Renovar token" no basta: no pide permisos).
2. En la tarjeta del número, activa **Enviar conversiones a Meta Ads**. Maya
   busca el dataset de tu cuenta de WhatsApp Business o lo crea, y lo muestra.
3. La tarjeta muestra cuántos eventos aceptó Meta y el último error, si lo hay.

No hace falta conectar la cuenta publicitaria ni pegar ningún id.

## 2b. Registrar las ventas (HU110)

Meta solo aprende de las ventas que Maya conoce. Cuando cierres una venta por chat, en la
Bandeja abre **Clasificar → Marcar como venta** y escribe el monto cobrado. La oportunidad
del cliente queda en **Ganado** con ese monto (se crea si no existía) y, si el chat vino de
un anuncio, Meta recibe la compra. El aviso al guardar dice si la venta irá a Meta.

## 2c. Ventas del checkout de Maya CRM (HU111, solo la plataforma)

Las compras pagadas en el checkout de mayacrm.site se reportan como compra en la empresa
que atiende los anuncios de Maya CRM, buscando el chat del anuncio por el teléfono del
comprador. Para activarlo, en Coolify (backend) añade:

```
PLATFORM_SALES_TENANT_ID=6a99b637fa54dd576e1b0c41
```

(el id de la empresa IGNIA, admin@ignia.site) y vuelve a desplegar. Sin la variable no se
reporta nada. Las renovaciones, subidas de plan y add-ons no se reportan: no son clientes
nuevos de un anuncio. Si el cliente pagó con otro número distinto del chat, márcalo a mano
con "Marcar como venta".

## 2d. Público de compradores (HU113)

La API de conversiones solo acepta ventas de los últimos 7 días que salieron de un anuncio.
Para que Meta conozca a **todos** tus compradores, en **Configuración → WhatsApp** activa
**Público de compradores en Meta Ads** en el número conectado y elige la cuenta
publicitaria. Maya crea el público «Compradores — Maya CRM» y sube los teléfonos de los
contactos con una oportunidad ganada. Solo sube el hash SHA-256 del número, nunca el número,
el nombre ni el correo. Se vuelve a subir cada día a las 4:30 (hora de Lima) y con
**Sincronizar ahora**.

En el Administrador de anuncios úsalo para:

- crear un **público similar** (1–3 %) y usarlo en campañas de captación;
- **excluirlo** de las campañas de captación, para no pagar por quien ya compró.

Paso tuyo, una vez por cuenta publicitaria: Meta exige aceptar los **términos de
públicos personalizados**. Si no están aceptados, la tarjeta muestra el aviso con el
enlace (`https://business.facebook.com/ads/manage/customaudiences/tos/?act=<id>`). Ábrelo
con un administrador de la cuenta, acepta y pulsa **Sincronizar ahora**.

Meta necesita al menos ~100 personas reconocidas para usar el público en anuncios.

## 3. Comprobar que llega

1. Escribe al número desde un anuncio de Click-to-WhatsApp (puede ser con
   presupuesto mínimo) y mueve la oportunidad a Calificado y a Ganado.
2. En el **Administrador de eventos** de Meta, abre el dataset que muestra la
   tarjeta: los eventos aparecen en unos 20 minutos.
3. En el Administrador de anuncios, añade las columnas de **Leads calificados**
   y **Compras** a la campaña.

## Errores frecuentes

| Mensaje en la tarjeta | Qué hacer |
| --- | --- |
| Permissions error / Requires whatsapp_business_manage_events | Reconectar el número (paso 2.1) o esperar la aprobación del permiso (paso 1.1) |
| Tiene más de 7 días: Meta ya no lo acepta | Nada: Meta solo acepta eventos de los últimos 7 días |
| Envío a Meta desactivado o cuenta de WhatsApp sin conectar | El envío se apagó o el número se desconectó |
