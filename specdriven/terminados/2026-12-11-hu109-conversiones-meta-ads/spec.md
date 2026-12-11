# HU109 — Conversiones de WhatsApp a Meta Ads · Especificación

Historia: `backlog/hu109-conversiones-meta-ads.md` · Fecha: 2026-12-11 · Estado: implementada

## Objetivo

Que cada empresa que pauta anuncios de Click-to-WhatsApp le devuelva a Meta las
señales de negocio que ocurren dentro de Maya (chat iniciado, lead calificado,
venta), para que Meta las atribuya a la campaña y optimice hacia ellas.

## Usuarios

- Dueño / administrador de la empresa: activar el envío por número y ver si
  funciona.
- Vendedor: no hace nada nuevo; mover la oportunidad en el embudo ya dispara
  el evento.

## Alcance

- Incluye: destino Meta (API de conversiones para mensajería) en la cola de
  conversiones; evento al llegar un chat desde un anuncio; activación por cuenta
  de WhatsApp con obtención o creación del dataset; estado visible en la tarjeta
  de la cuenta; guía para el usuario.
- **Fuera de alcance:** Messenger e Instagram (hoy no se captura su referral);
  conversiones sin `ctwa_clid` (vía hash de email/teléfono); leer gasto o ROAS
  de la cuenta publicitaria; evento de reserva (`Schedule` no es un evento
  admitido por Meta para mensajería); `test_event_code`.

## Requisitos (EARS)

Funcionales:
- **R1** — Cuando llegue el primer mensaje de un chat de WhatsApp con
  `ctwa_clid` (chat nuevo o chat existente sin atribución previa), el sistema
  debe encolar un evento `LeadSubmitted` hacia Meta, una sola vez por chat.
- **R2** — Cuando una oportunidad pase a Calificado, el sistema debe encolar
  `QualifiedLead`; cuando pase a Ganado, `Purchase` con `value` y `currency`.
- **R3** — El envío a Meta debe usar `POST /{dataset_id}/events` con
  `action_source: business_messaging`, `messaging_channel: whatsapp`,
  `user_data.whatsapp_business_account_id` y `user_data.ctwa_clid`, con el
  token de la cuenta de WhatsApp.
- **R4** — Solo se debe encolar hacia Meta si la empresa tiene una cuenta de
  WhatsApp con el envío activado y dataset; se prefiere la cuenta por la que
  entró el chat.
- **R5** — Cuando el administrador active el envío en una cuenta, el sistema
  debe obtener el dataset de la WABA (o crearlo si no existe) y guardarlo; al
  desactivarlo, dejar de encolar eventos nuevos.
- **R6** — Si Meta rechaza la activación o un envío, entonces el sistema debe
  mostrar un mensaje accionable (reconectar WhatsApp para dar el permiso) y
  guardar el último error en la cuenta.
- **R7** — Si un envío falla, entonces se reintenta con espera creciente
  (máximo 6 intentos); si el evento tiene más de 7 días se da por fallido sin
  enviarlo (Meta rechaza el lote entero).
- **R8** — El envío a Ignia debe seguir igual: mismos eventos (`lead`,
  `schedule`, `purchase`), mismo contrato; el evento de chat iniciado no se
  manda a Ignia.

No funcionales:
- **R9** — Seguridad: activar/desactivar solo `MANAGE_ROLES`, con `tenantId`
  del JWT; el token de Meta nunca sale en respuestas ni en logs.
- **R10** — Privacidad: a Meta solo se envían WABA, `ctwa_clid`, valor y
  moneda; ni nombre, ni teléfono, ni email.
- **R11** — Idempotencia: un mismo hecho de negocio no se manda dos veces al
  mismo destino (índice único por destino), también con dos instancias.
- **R12** — Fallar al encolar o enviar nunca rompe la recepción del mensaje ni
  el movimiento de la oportunidad.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1, R12 | Dado un chat nuevo de WhatsApp con referral, cuando se guarda, entonces se llama a `report` con `event: 'conversation'`, la referral y la cuenta; sin referral no se llama | unitaria (conversations) |
| C2 | R1, R11 | Dado un chat ya atribuido, cuando llega otro mensaje con referral, entonces no se vuelve a reportar | unitaria (conversations) |
| C3 | R3, R10 | Dada una cuenta activada con dataset, cuando se entrega un `purchase`, entonces se hace POST a `/{dataset}/events` con el cuerpo de mensajería, `Purchase`, valor y moneda, y sin datos de contacto | unitaria (conversions) |
| C4 | R2 | `conversation`→`LeadSubmitted`, `lead`→`QualifiedLead`, `purchase`→`Purchase`; `schedule` no se encola hacia Meta | unitaria |
| C5 | R4 | Sin cuenta activada, no se crea evento hacia Meta; `conversation` sin cuenta activada no crea nada | unitaria |
| C6 | R8 | Un `lead` con cuenta activada y Ignia configurado crea dos eventos (uno por destino); `conversation` nunca crea evento hacia Ignia; el contrato de Ignia no cambia | unitaria (pruebas actuales + nueva) |
| C7 | R7 | Un evento hacia Meta con más de 7 días queda `failed` sin llamar a Meta; un fallo de red lo deja `pending` con reintento | unitaria |
| C8 | R6 | Un rechazo de Meta guarda `metaConversions.lastError` en la cuenta; un envío correcto lo borra y suma `sent` | unitaria |
| C9 | R5, R6 | Activar con dataset existente lo guarda; sin dataset lo crea; si Meta rechaza, 400 con mensaje que pide reconectar y no se activa | unitaria (whatsapp-accounts) |
| C10 | R9 | El endpoint de activación exige `MANAGE_ROLES` y busca la cuenta por `tenantId` del JWT | revisión + unitaria del servicio (findOne por tenant) |
| C11 | R5, R6 | En la tarjeta de la cuenta hay un interruptor accesible, muestra dataset, enviados y último error, con toast de éxito/error | unitaria frontend |
| C12 | R11 | El índice único incluye el destino; los eventos antiguos se migran a `ignia` y se elimina el índice anterior al arrancar | unitaria (onModuleInit) |
| C13 | — | **[usuario]** Permiso `whatsapp_business_manage_events` con acceso avanzado, reconexión del número y evento visible en el Administrador de eventos | manual, guía `docs/meta-conversiones-whatsapp.md` |

## Supuestos y decisiones por defecto

- "Cliente" = oportunidad en Ganado (`purchase`), que ya existe en el embudo.
- Si la empresa tiene varias WABA y la conversión no viene de un chat concreto,
  se usa la primera cuenta activada (un `ctwa_clid` de otra WABA lo rechazaría
  Meta y quedaría como fallo visible).
- Versión de Graph para estas llamadas: `v23.0` (la misma que el CAPI propio).
- Sin `partner_agent`: Meta no ha asignado nombre de partner.
- Meta no deduplica los eventos de mensajería: la deduplicación es nuestra
  (índice único). Se manda igualmente `event_id`.

## Preguntas abiertas

- Ninguna bloqueante.
