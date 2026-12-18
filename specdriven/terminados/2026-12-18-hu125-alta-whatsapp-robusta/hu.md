# HU125 — Alta de WhatsApp robusta y guiada

## Historia

**Como** dueño de una empresa que conecta su WhatsApp en Maya,
**quiero** que el alta con Meta termine siempre en un estado claro y me guíe en lo que falta,
**para** no quedarme con un número "conectado" que no recibe mensajes ni saber qué hacer después.

## Contexto

Prueba real del 2026-12-18: la pantalla final del Embedded Signup v4 de Meta no tiene botón
«Finalizar», solo «Agregar método de pago» e «Ir a la configuración de la función». Si el usuario
cierra con la X, Meta da el alta por hecha pero el código no llega a Maya y Maya no dice nada.

## Qué incluye

1. Indicar antes de abrir Meta qué botón pulsar al final.
2. Avisar de cancelación (con el paso) y de error de Meta; registrar en el servidor cada evento del alta.
3. Si Meta terminó pero no llegó el código: aviso «Falta un paso» persistente con botón para terminar.
4. Webhook `account_update` (PARTNER_APP_INSTALLED / PARTNER_ADDED): registrar el alta confirmada por Meta.
5. No ocultar fallos de registro del número ni de suscripción del webhook: estado visible y botón Reintentar.
6. Estado de Meta: revisión de la empresa, nombre visible, calidad, límite, método de pago; avisos por
   webhook (`account_review_update`, `phone_number_name_update`, `phone_number_quality_update`).
7. PIN de verificación en dos pasos distinto por cuenta, cifrado y visible para el admin; pedir el PIN si
   el número ya tenía otro.
8. Tras conectar, asistente de puesta en marcha (agente IA + mensaje de prueba) como en IG/Messenger.
9. Recomendación sobre la casilla de eventos automáticos de Meta en la guía.
