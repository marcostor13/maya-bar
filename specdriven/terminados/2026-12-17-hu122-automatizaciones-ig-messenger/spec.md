# HU122 — Automatizaciones y seguimiento con Instagram y Messenger · Spec

## Requisitos
- R1: disparador «Escribe por Instagram o Messenger» (`dm_received`) con canal, palabras clave (sin tildes ni mayúsculas), «solo la primera vez» y «solo si vino de un anuncio».
- R2: paso «Responder por Instagram o Messenger» (`reply_dm`) por el mismo chat, solo dentro de la ventana de 24 h. Si está cerrada se salta y el motivo queda en la bitácora.
- R3: los contactos de Instagram y Messenger entran al reparto automático (regla «Canal del contacto»).
- R4: respuesta fuera de horario por cuenta de Instagram o Messenger, una sola vez por conversación y por periodo cerrado.
- R5: Campañas explica por qué no hay envíos masivos por mensaje directo.

## Criterios
- C1: disparador de Instagram con «precio» responde y etiqueta. Otro texto no dispara.
- C2: con la ventana cerrada, el envío no se hace y queda en la bitácora con el motivo.
- C3: una regla de reparto por canal asigna los chats de Messenger.
- C4: la respuesta fuera de horario se envía una sola vez por conversación y periodo.