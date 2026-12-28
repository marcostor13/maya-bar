# HU138 — Conversaciones: tres paneles, móvil limpio y accesible · Especificación

Historia: `hu.md` · Fecha: 2026-12-28 · Estado: aprobada (pedido directo)

## Objetivo

Quien atiende chats debe ver de un vistazo con quién habla, quién responde y qué
puede hacer, sin acciones escondidas ni cortadas. Hoy no es así.

## Análisis (medido con datos de ejemplo a 1440, 1280, 1024 y 390 px, y con axe)

| # | Problema | Dónde |
|---|---|---|
| P1 | A 1440 px la cabecera del chat no cabe: el nombre del cliente desaparece y guardar, cerrar, bloquear y eliminar quedan fuera de pantalla | cabecera del hilo |
| P2 | Las mismas acciones están en tres sitios: cabecera, hoja móvil y diálogo «Clasificar» | hilo |
| P3 | Hasta seis filas de controles antes del primer chat; «Con IA» y «No leídos» quedan cortados | cabecera de la lista |
| P4 | Hasta siete insignias por chat, cortadas entre sí | lista |
| P5 | Un chat de hace días muestra solo la hora, sin fecha | lista |
| P6 | En móvil el botón de responder tapa el texto del mensaje | burbuja |
| P7 | En móvil, «Agendar llamada» y «Pendientes» no hacen nada si el chat está bloqueado, es de otro vendedor o pasó la ventana de 24 h | hoja móvil |
| P8 | Al cambiar de chat se pierde lo que se estaba escribiendo | compositor |
| P9 | Los botones no muestran el foco del teclado (`.btn { outline: none }`) | toda la app |
| P10 | Los diálogos no retienen ni devuelven el foco; varios no cierran con Escape ni tienen nombre | bandeja y confirmación |
| P11 | 14 a 28 textos por pantalla no llegan al contraste AA | insignias, IA, horas |
| P12 | Los mensajes nuevos, su autor y su estado no se anuncian a un lector de pantalla | hilo |

## Alcance

- Incluye: lista, hilo, compositor, panel de detalles, filtros y diálogos de la bandeja; foco visible, contraste y movimiento reducido globales; diálogo de confirmación compartido.
- **Fuera de alcance:** cambios de API o de datos, papelera y bloqueados por dentro, llamadas, resto de páginas (van en el plan de plataforma).

## Requisitos (EARS)

- **R1** — Cuando hay un chat abierto y la bandeja mide ≥ 1080 px, el sistema debe mostrar un tercer panel con todas las acciones y datos del chat, que se puede ocultar y recuerda la elección.
- **R2** — Si la bandeja es más estrecha, el panel debe abrirse sobre el hilo desde un botón; en móvil ocupa la pantalla.
- **R3** — La cabecera del hilo debe mostrar siempre el nombre y solo lo esencial: quién responde, llamar y abrir detalles.
- **R4** — El panel debe permitir: IA/manual, asignar, etiquetas, seguimiento y venta, agenda y pendientes, contacto, cerrar, no contactar, bloquear y eliminar. Las etiquetas se guardan con un botón explícito, porque disparan automatizaciones.
- **R5** — La lista debe tener búsqueda, filtros y estados visibles sin recortes; la cuenta y «Con IA» pasan al panel de filtros.
- **R6** — Cada chat muestra como máximo su estado de atención, un origen y una etiqueta con «+N», y la fecha si no es de hoy.
- **R7** — Cuando se cambia de chat, el borrador de texto debe conservarse y verse en la lista.
- **R8** — Agenda y pendientes deben abrir con cualquier estado del chat.
- **R9** — Accesibilidad AA: foco visible, contraste, diálogos con nombre, foco retenido, Escape y retorno del foco; mensajes nuevos anunciados; flechas en la lista y Alt+↑/↓ para cambiar de chat; movimiento reducido.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1, R3 | Dado 1440 px, cuando abro un chat, entonces veo el nombre y el panel, sin contenido cortado | e2e |
| C2 | R1 | Cuando oculto el panel y recargo, entonces sigue oculto | e2e |
| C3 | R2 | Dado 1280 px con el menú abierto, cuando pulso «Detalles», entonces el panel se abre y Escape lo cierra | e2e |
| C4 | R2, R9 | Dado 390 px, cuando abro detalles, entonces es un diálogo que retiene el foco y lo devuelve al cerrar | e2e |
| C5 | R4 | Cuando marco una etiqueta, entonces no se guarda hasta pulsar «Guardar etiquetas» | unitaria |
| C6 | R5, R6 | Dado 390 px, entonces no hay desplazamiento horizontal ni estados cortados | e2e |
| C7 | R7 | Cuando cambio de chat y vuelvo, entonces mi borrador sigue ahí | e2e |
| C8 | R8 | Dado un chat bloqueado, cuando pulso «Agendar llamada», entonces se abre | e2e |
| C9 | R9 | axe (WCAG 2.2 A y AA) da 0 fallos en lista y chat, en 1440 y 390 px | medición con axe |
| C10 | R9 | Flechas y Alt+↑/↓ mueven entre chats | e2e |

## Supuestos y decisiones por defecto

- Los accesos directos que estaban sobre el compositor pasan al panel y al botón «+».
- El aviso «Atiendes tú este chat» se quita: la cabecera ya lo dice.
- La ficha del contacto sigue siendo un diálogo; moverla a pantalla completa va en el plan de plataforma.

## Preguntas abiertas

- Ninguna.
