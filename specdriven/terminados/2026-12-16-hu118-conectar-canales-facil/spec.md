# HU118 — Conectar Instagram y Messenger en un minuto · Especificación

Historia: `backlog/hu118-conectar-canales-facil.md` · Fecha: 2026-12-16 · Estado: aprobada

## Objetivo

Que una empresa conecte Instagram y sus Páginas de Facebook en pocos clics, elija qué conecta y sepa al momento si funciona, sin ver datos técnicos.

## Alcance

**Incluye:**
- tarjeta "Canales";
- selector de Páginas;
- asistente de 3 pasos con detección en vivo;
- errores en lenguaje claro;
- unicidad entre empresas, con "Mover a esta empresa";
- webhook y alta manual solo para SUPERADMIN (`/admin/channels`);
- accesibilidad y variables de color.

**Fuera de alcance:**
- **OAuth en la app móvil (Capacitor).** Al volver de Meta, el navegador del sistema no regresa a la app; hacen falta enlaces profundos. Queda anotado como pendiente.
- Selector de Páginas para Lead Ads (usa las mismas cuentas).

## Requisitos (EARS)

- **R1.** El sistema debe permitir el alta manual (`POST /instagram-accounts`, `POST /messenger-accounts`) y la consulta de los datos del webhook solo a SUPERADMIN.
  - Al editar, una empresa solo puede cambiar el nombre: ids y tokens se ignoran.
  - En Configuración no se muestran la caja del webhook ni el alta manual.
  - Esos datos están en `/admin/channels`.
- **R2.** Cuando vuelve Facebook Login, el sistema debe:
  - guardar las Páginas concedidas cifradas durante 15 minutos;
  - mostrar un selector y conectar solo las marcadas.
  - Otra empresa no puede leer ese paso.
- **R3.** El estado de cada cuenta y de cada canal debe verse sin pulsar nada, con texto e icono. La tarjeta "Canales" muestra el último mensaje y la acción: Conectar, Reconectar o Gestionar.
- **R4.** Si una Página o cuenta de Instagram está activa en otra empresa:
  - se pide confirmar "Mover a esta empresa" (409 con la lista);
  - al confirmar, se desactiva en la otra empresa (sin token, `needs_reconnect`) y se avisa a sus admin.
- **R5.** Tras conectar, un asistente debe:
  1. confirmar la conexión;
  2. permitir asignar un agente de IA;
  3. detectar en vivo el primer mensaje entrante (`GET /channels/first-message`), con enlace a la Bandeja.
- **R6.** Los errores conocidos de Meta deben mostrarse en español con la acción a seguir:
  - cancelación;
  - cuenta personal;
  - sin rol en la Página;
  - permisos;
  - app no disponible;
  - código vencido;
  - ninguna Página elegida.
- **R7.** Accesibilidad:
  - `aria-label` en los botones de icono;
  - iconos distintos por acción;
  - estados con texto;
  - Esc y foco en los modales;
  - colores de canal como variables de `styles.scss`.

## Criterios de aceptación

| # | Req. | Verificación |
|---|---|---|
| C1 | R1 | e2e: TENANT_ADMIN recibe 403 en alta manual y en `webhook-url`. Frontend: Configuración no muestra el webhook. |
| C2 | R2 | e2e: lista sin tokens, otra empresa recibe 404, se conecta solo la marcada y el paso se consume. Frontend: el selector se abre al volver y conecta solo las marcadas. |
| C3 | R3 | e2e: `/channels/overview` sin tokens y con la última actividad. Frontend: tarjeta "Canales" e insignias. |
| C4 | R4 | e2e: 409 y luego `move` (Messenger); `confirm` (Instagram). La cuenta anterior queda desactivada. Frontend: confirmación "Mover a esta empresa". |
| C5 | R5 | e2e: webhook firmado simulado y `first-message` pasa a `received: true`. Frontend: el asistente asigna el agente y detecta el mensaje. |
| C6 | R6 | Unitaria `meta-errors.spec`, un caso por error. |
| C7 | R7 | Pruebas de frontend del selector, el asistente y los estados; sin colores fijos en `instagram-settings` ni `messenger-settings`. |
| C8 | — | **[usuario]** Conectar una cuenta real de Instagram y una Página real desde una empresa nueva en menos de 2 minutos. |
