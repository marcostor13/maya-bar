# Verificación de Google para Google Calendar

Proyecto de Google Cloud: **Maya CRM** (`maya-crm-519302`). Con la app verificada,
cualquier cliente conecta su Google Calendar sin el aviso «app no verificada» ni el
límite de 100 usuarios. Configuración general: [calendario-agentes.md](calendario-agentes.md).

## Configuración

| Campo | Valor |
|---|---|
| Nombre | Maya CRM |
| Página principal | `https://mayacrm.site` |
| Privacidad | `https://mayacrm.site/privacidad` |
| Términos | `https://mayacrm.site/terminos` |
| Dominio autorizado | `mayacrm.site` (verificado en Search Console por la misma cuenta) |
| URI de redirección | `https://api.mayacrm.site/calendar/oauth/google/callback` |
| URI de redirección (Gmail) | `https://api.mayacrm.site/email-accounts/oauth/gmail/callback` |
| Permisos | `calendar.events`, `calendar.freebusy`, `openid`, `email`, `profile` |

No declares `https://mail.google.com/` (Gmail) en esta solicitud: es un permiso
restringido y normalmente exige una auditoría de seguridad externa.

## Justificación de los permisos (para pegar, en inglés)

```
Maya CRM is a CRM where small businesses answer their customers and schedule
appointments with them. A business connects its own Google Calendar from
Settings > Calendar.

calendar.freebusy: we read only busy/free time blocks of the connected calendar, so
the business and its AI assistant offer customers only times that are available. We
do not read titles, descriptions or attendees of existing events.

calendar.events: when the business or its assistant confirms an appointment, we
create that event in the calendar, with an optional Google Meet link and an
invitation to the customer. A read-only or free/busy scope cannot create events.

Tokens are stored encrypted and deleted when the business disconnects the calendar.
Google user data is not sold, not used for advertising and not used to train AI models.
```

## Video (inglés o con subtítulos, enlace de YouTube no listado)

1. `https://mayacrm.site`: inicio de sesión en Maya (contraseña oculta).
2. Configuración > Calendario > **Conectar Google Calendar**.
3. Ventana de Google completa, en inglés: se ve el nombre **Maya CRM**, los permisos y,
   en la barra de direcciones, el `client_id`. Aceptar.
4. De vuelta en Maya: la cuenta aparece conectada.
5. `calendar.freebusy`: se piden horarios al agente y ofrece solo los libres (enseñar
   al lado el calendario con un hueco ocupado que no se ofrece).
6. `calendar.events`: se confirma la cita y aparece en Google Calendar.
7. Desconectar el calendario en Maya.
