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

1. **Casos de uso / Facebook Login for Business → Configuraciones**: abre la
   configuración cuyo id es `FACEBOOK_LOGIN_CONFIG_ID` y añade el permiso
   **`whatsapp_business_manage_events`** (debe seguir también
   `whatsapp_business_management`).
2. **Revisión de la app**: pide **acceso avanzado** a
   `whatsapp_business_manage_events`. Meta pide un video del flujo: conectar
   WhatsApp, activar "Enviar conversiones a Meta Ads" y ver el evento en el
   Administrador de eventos.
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
| Permissions error / Requires whatsapp_business_manage_events | Reconectar el número (paso 2.1) o esperar la aprobación del permiso (paso 1) |
| Tiene más de 7 días: Meta ya no lo acepta | Nada: Meta solo acepta eventos de los últimos 7 días |
| Envío a Meta desactivado o cuenta de WhatsApp sin conectar | El envío se apagó o el número se desconectó |
