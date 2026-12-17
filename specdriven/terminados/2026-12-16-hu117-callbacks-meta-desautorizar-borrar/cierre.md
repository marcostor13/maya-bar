# HU117 — Desautorizar y borrar datos desde Meta · Cierre

Fecha: 2026-12-16 · Verificación independiente: spec-verifier.

## Resultado

3 CUMPLE · 1 PARCIAL (C2, ya corregido) · 1 [usuario] (C5).

## Qué se hizo

- **Rutas públicas.** Se añadieron dos:
  - `POST /meta/deauthorize?platform=instagram|facebook`
  - `POST /meta/data-deletion?platform=instagram|facebook`

  Ambas validan el `signed_request`:
  - HMAC-SHA256 comparado en tiempo constante;
  - `user_id` obligatorio;
  - `issued_at` de menos de 24 h.

  Si la solicitud no es válida, responden 400.
- **Desautorizar** desactiva en todas las empresas las cuentas de ese usuario de Meta, borra su token, las marca "Reconectar" y avisa a los administradores por push y por correo.
- **Borrado de datos.** Además de lo anterior:
  - borra el `username` y el nombre de la Página;
  - pone `label = "Cuenta desconectada"`;
  - registra la solicitud en `meta_data_deletions` y responde `{url, confirmation_code}`. Si Meta repite el aviso en menos de 24 h, devuelve el mismo código;
  - la página pública de estado está en `GET /meta/data-deletion/:code` (404 si el código no existe).
- **Usuario de Meta en la cuenta.** Al conectarse por OAuth, cada cuenta guarda `oauthUserId`. Si `/me` falla, queda registrado en el log.
- **Eliminar una cuenta en Maya** cancela su suscripción en Meta (`DELETE subscribed_apps`), salvo que otra cuenta activa use la misma Página o cuenta. El diálogo explica que las conversaciones se conservan.
- **Páginas legales** (`legal.data.ts`). Ahora explican:
  - cómo quitar el acceso desde Facebook y desde Instagram;
  - el borrado pedido a través de Meta;
  - la política de conversaciones.

## Pruebas

- `backend/src/shared/meta-signed-request.spec.ts` (3 casos, incluido un aviso viejo).
- `backend/test/meta-compliance.e2e-spec.ts` (4 casos: solicitud inválida, desautorizar en Instagram, borrado en Facebook con página de estado y 404, y desuscripción al eliminar).

## Decisiones

- **Instagram acepta los dos secretos.** Con `platform=instagram` se acepta la firma con `INSTAGRAM_APP_SECRET` y también con `FACEBOOK_APP_SECRET`. Motivo: las cuentas de Instagram conectadas por Facebook Login firman con el secreto de la app de Facebook. Que un `user_id` de Facebook coincida con un id de Instagram es improbable, y solo desactivaría una cuenta.
- **Desautorizar alcanza a todas las empresas** donde ese usuario de Meta conectó cuentas, tal como pide R1. Una agencia que conectó varias empresas las pierde todas a la vez.

## Pendientes

- Las cuentas conectadas antes de HU117 no tienen `oauthUserId`. En Facebook no se encontrarán al desautorizar hasta que se reconecten.
- Las rutas públicas no tienen límite de frecuencia. Lo atenúa que exigen la firma de Meta y un `issued_at` reciente.
- Faltan pruebas de:
  - el aviso a los administradores;
  - la desuscripción en Instagram;
  - el caso de varias empresas.
- **[usuario] T7.** En el panel de la app de Meta, poner las URL:
  - `https://api.mayacrm.site/meta/deauthorize?platform=instagram` y `...?platform=facebook`;
  - `https://api.mayacrm.site/meta/data-deletion?platform=instagram` y `...?platform=facebook`.

  Hay que ponerlas en Instagram → Configuración de la API y en Facebook Login → Configuración, y después pasar la prueba de Meta.
