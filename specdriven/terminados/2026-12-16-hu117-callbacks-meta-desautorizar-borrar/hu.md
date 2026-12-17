# HU117 — Desautorización y borrado de datos que exige Meta

## Historia

**Como** usuario que quita el acceso de Maya desde Instagram o Facebook, o que pide borrar sus datos,
**quiero** que Maya deje de usar mi cuenta al instante y borre lo que corresponde,
**para** cumplir las reglas de Meta y mantener la app en modo Activo.

## Contexto (estado actual)

- La app de Meta en modo Activo debe tener una URL de devolución de llamada para desautorizar y una URL de solicitud de eliminación de datos (Instagram Login y Facebook Login).
- En Maya solo existe la eliminación por empresa de las páginas legales (`legal-pages`, HU105). No hay un endpoint de Maya que reciba el `signed_request` de Meta.
- Al eliminar una cuenta en Maya no se desuscribe el webhook en Meta (`subscribed_apps`).

## Propuesta

1. `POST /meta/deauthorize` y `POST /meta/data-deletion` públicos.
   - Validan el `signed_request` (HMAC-SHA256 con el secreto de la app que corresponda: Instagram o Facebook).
   - Rechazan los que no validen.
2. Desautorizar:
   - desactiva las cuentas de Instagram o Messenger de ese usuario o Página en todas las empresas;
   - borra los tokens;
   - marca la cuenta `needs_reconnect`;
   - avisa a los admin de la empresa.
3. Borrado de datos:
   - responde `{ url, confirmation_code }` con una página pública de estado;
   - borra los tokens y los datos de perfil del usuario de Meta (nombre, foto);
   - las conversaciones quedan según la política descrita en las páginas legales, y eso se documenta.
4. Al eliminar una cuenta en Maya, llamar a `DELETE /{id}/subscribed_apps` y confirmar en el diálogo qué pasa con las conversaciones.
5. **[usuario]** Poner las dos URL en el panel de la app de Meta (Instagram → Configuración de la API y Facebook Login → Configuración).

## Criterios de aceptación (borrador)

- C1: un `signed_request` válido de desautorización desactiva la cuenta y borra el token; uno inválido responde 400.
- C2: el borrado devuelve `url` y `confirmation_code`, y la URL muestra el estado.
- C3: eliminar una cuenta en Maya desuscribe la Página o la cuenta de Instagram en Meta.
- C4 **[usuario]**: las URL quedan configuradas en Meta y la prueba de Meta pasa.
