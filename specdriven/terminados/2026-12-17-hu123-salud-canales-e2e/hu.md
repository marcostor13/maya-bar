# HU123 — Salud de los canales y pruebas de punta a punta

## Historia

**Como** superadmin de Maya,
**quiero** ver qué cuentas de Instagram, Messenger y WhatsApp dejaron de recibir o enviar, y tener pruebas automáticas del flujo completo,
**para** enterarme antes que el cliente y no romper los canales en un despliegue.

## Contexto (estado actual)

- En producción, Instagram no registra conversaciones nuevas desde el 28/11/2026, mientras Messenger y WhatsApp sí. Nadie se enteró.
- No hay pruebas de los controladores de webhook, de `handleInstagramInbound` / `handleMessengerInbound`, de los callbacks OAuth ni de `messenger-accounts.service`.
- Los servicios hacen `[MOCK]` en silencio si faltan credenciales: "enviado" sin enviar.
- La documentación para el revisor de Meta (`docs/meta-app-review/notas-revisor.md`) dice cosas que el código no hace: que se guarda solo la Página elegida y que se lee la foto de perfil.

## Propuesta

1. Panel en `/admin`: por cuenta, último mensaje recibido, último envío correcto, fallos de las últimas 24 h, estado del token y si el webhook está suscrito. Alerta si una cuenta activa con tráfico previo lleva más de 48 h sin recibir.
2. Quitar el `[MOCK]` silencioso en producción: sin credenciales, error visible.
3. Pruebas:
   - e2e de API por canal: webhook firmado → mensaje en la Bandeja → respuesta del agente (Graph simulado) → eco → sin duplicar;
   - callbacks OAuth con Graph simulado;
   - Playwright del selector de Páginas y del asistente (HU118);
   - payloads reales anonimizados guardados como fixtures.
4. Alinear `notas-revisor.md`, `docs/instagram-dm-setup.md`, `docs/messenger-setup.md` y `docs/pendientes-usuario.md` con el código y con la aprobación.

## Criterios de aceptación (borrador)

- C1: el panel muestra el estado de cada cuenta y marca la cuenta sin tráfico de más de 48 h.
- C2: en producción, sin `INSTAGRAM_APP_SECRET`, el envío falla con error y no simula.
- C3: hay e2e de Instagram y de Messenger, y corren en el CI.
- C4: la documentación para el revisor coincide con el comportamiento real.
