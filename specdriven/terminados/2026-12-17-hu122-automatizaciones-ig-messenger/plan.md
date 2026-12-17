# HU122 · Plan
1. `automation-steps`: `dm_received`, `reply_dm`, `matchesDmTrigger`, validación y `SEND_STEPS`.
2. Bus `dm_received`; motor: inscripción con `conversationId`, `replyDm`, y lo inscrito por el propio mensaje no cuenta como respuesta.
3. `ConversationsService.afterDm` (aviso y fuera de horario) y `sendAutomated` (bloqueo y ventana).
4. `shared/away-message.ts` con su DTO; `awayMessage` en las cuentas de IG y MS; `GET/PUT :id/away`; `awaySentAt` en la conversación.
5. `ensureSocialCustomer` emite `contact_created` (reparto y automatizaciones).
6. Frontend: editor de automatizaciones, modal «Fuera de horario», selector de canal en Reparto y aviso en Campañas.