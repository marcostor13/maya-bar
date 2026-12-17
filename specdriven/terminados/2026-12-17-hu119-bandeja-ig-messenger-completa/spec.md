# HU119 — Bandeja completa para Instagram y Messenger · Especificación

Historia: `backlog/hu119-bandeja-ig-messenger-completa.md` · Fecha: 2026-12-16 · Estado: aprobada

## Alcance

**Incluye:**
- ventana de 24 h en IG y Messenger (interfaz, backend y agente);
- ecos de Instagram;
- estados entregado y leído;
- respuesta a historia, mención, publicación compartida, cita y reacciones;
- "visto" y "escribiendo…" en Instagram;
- contacto automático;
- errores de envío traducidos.

**Fuera de alcance:**
- etiqueta `human_agent`: depende de HU124;
- postbacks y botones: HU120;
- referencias de anuncios: HU121.

## Requisitos (EARS)

- **R1.** Cuando el último mensaje del cliente en IG o Messenger tiene más de 24 h, el sistema debe:
  - bloquear el envío manual con un mensaje que diga el canal (409, igual que en WhatsApp);
  - impedir que el agente IA envíe;
  - mostrar en la cabecera del chat cuánto queda de ventana o que está cerrada.
- **R2.** Cuando llega un eco de Instagram (`is_echo`), el sistema debe:
  - si es de un mensaje que ya envió Maya (mismo `mid`, o mismo texto en los últimos 30 s), ignorarlo;
  - si no, archivarlo como enviado por una persona y apartar al agente.
- **R3.** El sistema debe guardar el `message_id` de lo enviado por Instagram. Con `message_reads` o `messaging_seen` debe marcar como leídos los salientes hasta ese punto, y con `message_deliveries` de Messenger, como entregados.
- **R4.** Cuando el cliente:
  - responde a una historia, el mensaje debe guardar y mostrar la miniatura con "Respondió a tu historia";
  - menciona en una historia, debe mostrarse "Te mencionó en su historia";
  - comparte una publicación o reel, debe mostrarse una tarjeta con enlace;
  - cita un mensaje, debe enlazarse la cita;
  - reacciona, debe verse el emoji sobre la burbuja (y quitarse con `unreact`).

  El agente IA recibe ese contexto en texto.
- **R5.** El sistema debe:
  - mandar "escribiendo…" en Instagram mientras responde el agente;
  - marcar como visto en Instagram al abrir el chat.
- **R6.** Con el primer mensaje de IG o Messenger se debe crear el contacto del CRM (nombre y `instagramId` / `messengerId`) o vincularlo si ya existe, sin duplicar.
- **R7.** Los errores de envío de Meta deben guardarse en español, sin reintentos:
  - ventana vencida;
  - usuario no disponible;
  - cuenta sin acceso.

## Criterios de aceptación

| # | Req. | Verificación |
|---|---|---|
| C1 | R1 | e2e: envío a IG con el último mensaje de hace más de 24 h → 409 con el canal; dentro de la ventana → OK; `GET window` aplica. Unitaria del agente fuera de ventana. Frontend: aviso y bloqueo. |
| C2 | R2 | e2e: eco ajeno archivado como `out`/`human` con `autoReply` en false; eco con el `mid` propio no se duplica. |
| C3 | R3 | e2e: `read` de IG y de Messenger, y `delivery` de Messenger, cambian el estado. |
| C4 | R4 | e2e: respuesta a historia con `context.kind = story_reply` y URL; reacción guardada y quitada. Frontend: miniatura y emoji. |
| C5 | R6 | e2e: el primer mensaje crea el contacto y el segundo no lo duplica. |
| C6 | R2–R6 | e2e: entra un mensaje de IG → responde el agente (simulado) → llega el eco con el mismo `mid` → no se duplica. |
| C7 | R7 | Unitaria `friendlySendError`. |
| C8 | — | **[usuario]** Prueba real con una cuenta de Instagram y una Página. |
