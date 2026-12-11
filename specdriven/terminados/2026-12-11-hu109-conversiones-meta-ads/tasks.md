# HU109 — Conversiones de WhatsApp a Meta Ads · Tareas

Tareas pequeñas (≤ medio día), por orden de dependencia. Marcar `[x]` solo
con la prueba en verde.

- [x] T1 — Esquemas: `destination`, `waAccountId`, evento/ref `conversation`, índice; `metaConversions` en la cuenta → C12 · prueba: build
- [x] T2 — `ConversionsService`: destinos por evento, cuenta activada, migración en `onModuleInit` → C4, C5, C6, C12 · prueba: unitaria
- [x] T3 — Entrega a Meta: payload, 7 días, estado en la cuenta; barrido por destino → C3, C7, C8 · prueba: unitaria
- [x] T4 — Disparo de `conversation` desde `upsertConversation` → C1, C2 · prueba: unitaria
- [x] T5 — Activación: `PATCH /whatsapp-accounts/:id/meta-conversions` con dataset → C9, C10 · prueba: unitaria
- [x] T6 — Interfaz en la tarjeta de la cuenta → C11 · prueba: unitaria frontend
- [x] T7 — Guía `docs/meta-conversiones-whatsapp.md` y actualizar `docs/conversiones-atribucion.md` → C13
- [x] T8 — Verificación mecánica (comandos de `config.md`)
- [x] T9 — Verificación independiente (`spec-verifier`)
- [x] T10 — Archivar en `terminados/` y actualizar el índice
