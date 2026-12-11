# HU109 — Conversiones de WhatsApp a Meta Ads

## Historia

**Como** dueño de una empresa que pauta anuncios de Click-to-WhatsApp,
**quiero** que Maya le avise a Meta Ads cuando llega un chat desde un anuncio,
cuando la oportunidad se califica y cuando el lead se convierte en cliente,
**para** ver en el Administrador de anuncios qué campaña trae ventas y que Meta
optimice la entrega hacia esos clientes.

## Contexto (estado actual)

- El `ctwa_clid` del anuncio ya se guarda en `conversations.adReferral` y pasa
  a `customers.adReferral`.
- `ConversionsService` ya reporta `lead` / `schedule` / `purchase` con cola
  persistente y reintentos, pero solo a Ignia (`CONVERSIONS_URL`), no a Meta.
- La llegada del chat no se reporta a nadie.
- No hay dataset de Meta por empresa ni pantalla para activarlo.

## Propuesta

1. Destino "Meta" en la cola de conversiones: API de conversiones para
   mensajería (`action_source: business_messaging`, `messaging_channel:
   whatsapp`, `user_data.ctwa_clid`), contra el dataset de la WABA de la empresa.
2. Eventos: chat desde anuncio → `LeadSubmitted`; Calificado → `QualifiedLead`;
   Ganado → `Purchase` con valor y moneda.
3. En Configuración → WhatsApp, por número: interruptor "Enviar conversiones a
   Meta Ads", que obtiene o crea el dataset y muestra enviados, fallos y el
   último error.
4. **[usuario]** Añadir el permiso `whatsapp_business_manage_events` a la
   configuración de Facebook Login for Business y pedir acceso avanzado.
