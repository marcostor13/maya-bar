# HU130 — Contenido automático diario · Especificación

Historia: `hu.md` · Fecha: 2026-12-22 · Estado: aprobada (el usuario pidió implementar todo)

## Objetivo

Publicar cada día, sin intervención, una guía en el blog y sus versiones para cinco redes, con controles que impidan publicar datos falsos o frases que Meta no permite, y medir qué funciona para planificar mejor.

## Usuarios

- Superadmin de la plataforma: configura, revisa, aprueba o rechaza y conecta las redes.

## Alcance

- Incluye:
  - plan semanal con IA;
  - pieza diaria: guía del blog (reutiliza HU104), textos por red, láminas JPEG/PNG y video MP4;
  - controles de calidad, modos «con revisión» y «automático», publicación por red a su hora;
  - reintentos, avisos por correo, métricas y ranking por pilar, panel `/admin/contenido`.
- **Fuera de alcance:**
  - OAuth guiado dentro del panel: los tokens se pegan como JSON;
  - agregadores pagos (Ayrshare/Zernio);
  - voz/TTS en el video;
  - métricas de TikTok;
  - X/Twitter;
  - aviso por WhatsApp: se usa correo, decisión D2.

## Requisitos (EARS)

- **R1** — Cuando llega el domingo 5:00 (Lima) y el piloto está encendido, el sistema debe planificar con IA un tema por día de la semana siguiente, sin pisar los temas escritos a mano.
- **R2** — Cuando llega las 6:00 de un día activo, el sistema debe generar una sola pieza: guía del blog con el tema del día, textos para LinkedIn, Facebook, Instagram (con hashtags), título y descripción del video, 3–10 láminas.
- **R3** — Al generar la pieza, el sistema debe dibujar las láminas con la marca (1080×1350 JPEG y 1080×1920 PNG) y un video vertical MP4, y subirlos a S3.
- **R4** — Al generar la pieza, el sistema debe programar una publicación por red a su hora. Las redes sin conectar quedan como «sin conectar» con el texto disponible para copiar. El sábado solo publican las redes elegidas y el domingo ninguna.
- **R5** — Antes de publicar, el sistema debe revisar:
  - precios fuera del catálogo y porcentajes sin fuente;
  - frases prohibidas por la marca de Meta;
  - límites de cada red;
  - parecido con piezas de los últimos 90 días;
  - un puntaje de IA de al menos 7.

  Si falla, pide una versión nueva una vez y, si sigue fallando, la pieza queda «en revisión» y no se publica.
- **R6** — En modo «con revisión» solo se publica lo aprobado; en «automático» se publica salvo que se rechace.
- **R7** — Cuando una publicación vence, el sistema debe publicar primero el blog y luego cada red, enlazando a la guía con UTM (`utm_source=<red>`, `utm_campaign=maya-auto-<día>`), sin publicar dos veces lo mismo.
- **R8** — Si una red falla por un error pasajero, el sistema debe reintentar hasta 3 veces con espera creciente. Si falla por credenciales, debe marcar la red, avisar por correo y no reintentar.
- **R9** — El sistema debe respetar un tope diario de llamadas a la IA configurable.
- **R10** — Cada día a las 4:00 el sistema debe traer métricas de las publicaciones de 14 días y contar empresas registradas por UTM, y armar un ranking de pilares que usa el plan.
- **R11** — El superadmin debe poder, desde `/admin/contenido`:
  - ver y editar las piezas;
  - aprobar, rechazar, regenerar y publicar ya;
  - editar temas;
  - conectar redes;
  - ver resultados;
  - configurar.
- **R12** (seguridad) — Los secretos de cada red se guardan cifrados (SecretBox) y nunca se devuelven al navegador. Todos los endpoints son solo para superadmin.
- **R13** (seguridad) — YouTube no debe subir nunca a un canal distinto del configurado.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | Dado un tema manual, cuando se planifica, entonces solo se piden a la IA los días libres | `autopilot.service.spec.ts` «no pisa un tema escrito a mano» |
| C2 | R2, R4 | Dado modo revisión, cuando se genera, entonces queda «lista», blog pendiente, redes sin conectar para copiar, una sola pieza por día | spec «en modo revisión…» |
| C3 | R3 | Dadas láminas, cuando se dibujan, entonces salen PNG del tamaño correcto, JPEG y un MP4 real | `render.spec.ts` |
| C4 | R5 | Dado un texto con precio inventado y «socio oficial», entonces se pide otra versión y queda en revisión sin publicarse | spec «si los controles fallan…»; `quality.spec.ts` |
| C5 | R6, R7 | Dado modo automático y Facebook conectado, cuando vence la hora, entonces publica blog y luego Facebook con UTM, una sola vez | spec «en automático publica…» |
| C6 | R8 | Dado un error pasajero, se reprograma; dado un token vencido, falla, marca la red y avisa | spec «un error pasajero…» |
| C7 | R9 | Dado un tope bajo, la pieza falla con aviso | spec «tope diario» |
| C8 | R10 | Registros por UTM y ranking por pilar | spec «métricas y ranking» |
| C9 | R11 | El panel lista, edita, rechaza con confirmación, guarda redes y configuración | `content-autopilot.spec.ts` |
| C10 | R12 | El secreto no aparece en la vista ni en la base en claro | spec «guarda los secretos cifrados» |
| C11 | R13 | Si el token es de otro canal no se sube nada | `publishers.spec.ts` «nunca sube a un canal distinto» |
| C12 | R7 | Cada publicador arma la llamada correcta de su API | `publishers.spec.ts` |
| C13 | — | **[usuario]** Conectar cada red y pasar las revisiones (LinkedIn, TikTok, YouTube) | `docs/contenido-automatico-redes.md` |

## Supuestos y decisiones por defecto

- **D1:** el piloto viene **apagado** y en modo **con revisión**. Lo enciende el superadmin.
- **D2:** los avisos van por correo (`MailService`, el destino del monitor SEO por defecto), no por WhatsApp. No hay una plantilla de WhatsApp aprobada para eso, y fuera de la ventana de 24 h no llegaría.
- **D3:** TikTok queda por defecto en «borrador en la app» y privacidad `SELF_ONLY` hasta la auditoría.
- **D4:** las imágenes salen de plantillas propias (satori + resvg), no de un generador de imágenes. Así se leen bien y no inventan texto.
- **D5:** la guía semanal de HU104 deja de salir sola cuando hay piezas diarias, porque su cron se salta si hubo un borrador en los últimos 6 días.
- **D6:** las métricas de clics se miden por UTM en los registros de empresas, no con links cortos, que exigen una empresa y un usuario.

## Preguntas abiertas

- Ninguna que bloquee.
