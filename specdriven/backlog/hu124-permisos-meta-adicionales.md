# HU124 — Permisos de Meta adicionales (decisión del usuario)

## Historia

**Como** dueño de Maya CRM,
**quiero** decidir qué permisos extra pedir a Meta,
**para** ofrecer respuestas tardías, comentarios y Lead Ads sin arriesgar la aprobación actual.

## Contexto

Aprobados: `instagram_business_basic`, `instagram_business_manage_messages`, `pages_show_list`, `pages_manage_metadata`, `pages_messaging`, `whatsapp_business_messaging`, `whatsapp_business_management`.

Lo que el código ya usa o asume y **no** está en la lista:

- `leads_retrieval` + `pages_read_engagement`: Lead Ads (HU60), solo si `META_LEAD_ADS_ENABLED=true`.
- `whatsapp_business_manage_events`: conversiones de WhatsApp (HU109). Funcionó con el número 991 el 15/12; verificar si está aprobado o si funciona por rol en la app.
- `ads_management`: público de compradores (HU113).

## Opciones (pedir por separado, con video)

| Permiso | Habilita |
|---|---|
| `human_agent` (Messenger e Instagram) | Responder hasta 7 días después, solo una persona y no el agente de IA |
| `instagram_business_manage_comments` | Ver y responder comentarios de Instagram en la Bandeja, y responder en privado por DM a quien comenta ("comenta INFO y te escribo") |
| `pages_read_engagement` + `pages_manage_engagement` | Lo mismo con los comentarios de Facebook |
| `leads_retrieval` | Lead Ads (ya construido) |
| `ads_read` / `ads_management` | Resultados y públicos con cualquier cuenta de cliente |

## Criterios de aceptación (borrador)

- C1 **[usuario]**: decidir qué permisos pedir y en qué orden.
- C2: por cada permiso aprobado, una HU con su implementación (comentarios → HU nueva).
