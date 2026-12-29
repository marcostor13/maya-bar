# Textos para pegar en la nueva solicitud (en inglés)

> Actualizado el 2026-12-17 (HU123) a la interfaz actual: el selector de Páginas
> está dentro de Maya y la suscripción al webhook es automática (ya no existe el
> botón «Suscribir webhook»). Si se graban videos nuevos, deben mostrar esto.

Reemplaza `<<REVIEWER_EMAIL>>` y `<<REVIEWER_PASSWORD>>` por la cuenta de prueba
de Maya para el revisor.

## Instrucciones generales para revisores

```
Maya CRM (https://mayacrm.site) is a web CRM for small businesses. Each business
connects its own Facebook Page and Instagram professional account and answers
customer messages from a shared inbox, together with an optional AI assistant.

Test account (web app, desktop browser):
  URL: https://mayacrm.site/login
  Email: <<REVIEWER_EMAIL>>
  Password: <<REVIEWER_PASSWORD>>

The app UI is in Spanish; the screencasts include English captions that explain
every screen and button.

Messenger (Video A): Settings > Messenger > "Conectar con Facebook" (Connect with
Facebook) runs Facebook Login; Maya then lists the user's Pages and the user
chooses which ones to connect. Each selected Page is subscribed to our webhook
automatically ("Reactivar la recepción de mensajes" / Re-enable message
delivery repeats the subscription if ever needed). Incoming messages arrive in "Bandeja de entrada" (Inbox),
where the agent replies with the "Enviar" (Send) button. The video shows the
same reply delivered in Messenger.

Instagram (Video B): Settings > Instagram > "Conectar con Instagram" (Connect
with Instagram) runs Instagram Login. The connected account's username is
shown. Direct messages arrive in the Inbox and the reply sent from
Maya is shown delivered in Instagram Direct.

We only read and send messages in conversations that customers start with the
business, and we do not use the data for advertising.
```

## pages_show_list

```
After Facebook Login, Maya calls /me/accounts to list the Pages the user manages
so they can choose which Pages to connect to their Maya inbox. Only the Pages
the user selects are stored. Shown in Video A, scenes 3–5.
```

## pages_manage_metadata

```
When a Page is connected, Maya subscribes it to our webhook
(POST /{page-id}/subscribed_apps with the messaging fields) automatically after
the user selects it, so that new messages sent to the Page are delivered to the
business inbox in real time. Video A shows the subscription (scene 6) and
a webhook event from that same Page arriving in the inbox (scenes 7–8).
```

## pages_messaging

```
Business agents (or the business's AI assistant) reply to customers who wrote
to the Page, from Maya's shared inbox, within the standard messaging window.
Video A shows a reply sent from Maya (scene 9) and the same message delivered in
the customer's Messenger (scene 10).
```

## instagram_business_basic

```
After Instagram Login, Maya reads the professional account's ID and username to
identify the connected account in the settings and in the inbox, and the
sender's username for each conversation. Video B, scenes 2–3
and 5.
```

## instagram_business_manage_messages

```
Maya receives Direct messages sent to the connected Instagram professional
account and lets the business reply from the shared inbox. Video B shows a
customer DM arriving in Maya (scenes 4–5), the reply sent from Maya (scene 6)
and the same reply delivered in Instagram Direct (scene 7).
```

## whatsapp_business_manage_events (Video C)

> En esta solicitud, no pegues la última frase de las instrucciones generales
> («we do not use the data for advertising»): contradice este permiso. Usa el
> bloque «Instrucciones» de aquí abajo en su lugar.

Descripción:

```
Maya CRM is used by small businesses to answer WhatsApp customers and track their
sales. Many of them run Click-to-WhatsApp ads and cannot see which ads bring real
customers.

With whatsapp_business_manage_events, a business can turn on "Enviar conversiones
a Meta Ads" (Send conversions to Meta Ads) for its own connected number. Maya then
gets or creates the dataset of that WhatsApp Business Account and sends three
events through the Conversions API for business messaging, only for chats that
started from the business's own Click-to-WhatsApp ads:
- LeadSubmitted: a chat starts from an ad.
- QualifiedLead: the business marks the opportunity as qualified.
- Purchase: the business marks the sale as won, with its amount and currency.

Each event contains the WhatsApp Business Account ID and the click ID (ctwa_clid).
We do not include message content, names, phone numbers or emails in these events.
The feature is off by default and the business can turn it off at any time.

This lets the business measure and optimize its ads by real leads and sales.
Without this permission Maya cannot access the dataset or send these events.
```

Instrucciones:

```
Video C: Settings > WhatsApp > "Conectar con WhatsApp" (Connect with WhatsApp) runs
Embedded Signup. The business then turns on "Enviar conversiones a Meta Ads" (Send
conversions to Meta Ads) and the dataset ID is shown. When a chat that came from a
Click-to-WhatsApp ad is marked as a sale ("Marcar como venta"), Maya sends the
Purchase event. The video shows the event received in Meta Events Manager.
```
