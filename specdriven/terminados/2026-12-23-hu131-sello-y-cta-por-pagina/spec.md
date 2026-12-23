# HU131 — Sello «Hecho con Maya CRM» y botón de WhatsApp por página · Especificación

Historia: `backlog/hu131-sello-y-cta-por-pagina.md` · Fecha: 2026-12-22 · Estado: aprobada

## Objetivo

Cada cotización o evento que un cliente comparte es visto por personas que también tienen
negocios. Un sello discreto con enlace convierte esas visitas en descubrimiento gratis y
medible. Además, el botón de WhatsApp del sitio debe decir desde qué página escribe la
persona, para que el agente de ventas y el dueño sepan qué contenido trae chats.

## Usuarios

- Visitante de una cotización (`/q/:token`) o evento (`/e/:slug`): ve el sello y puede ir a Maya CRM.
- Visitante del sitio de contenido: al pedir demo, el mensaje ya dice qué página leyó.
- Dueño de Maya CRM: mide con UTMs (ya capturadas en el checkout) y lee el origen en el chat.

## Alcance

- Incluye: componente compartido de sello; sello en cotización pública y evento público;
  mensaje de WhatsApp por página en páginas de contenido (`ContentPageComponent`) y calculadora.
- **Fuera de alcance:** quitar el sello por plan (todos lo muestran); formularios incrustados en
  sitios de terceros (no hay página de Maya); landing y cabecera común (mensaje genérico, no
  sabe la página); el código de referido en el sello (HU132).

## Requisitos (EARS)

- **R1** — Cuando se muestra una cotización pública cargada, el sistema debe mostrar un sello
  «Hecho con Maya CRM» que enlace a `siteUrl` con `utm_source=sello`, `utm_medium=referral` y
  `utm_campaign=cotizacion`.
- **R2** — Cuando se muestra un evento público, el sistema debe mostrar el mismo sello con
  `utm_campaign=evento`, legible sobre fondo oscuro.
- **R3** — El enlace del sello debe abrir en otra pestaña con `rel="noopener"` y no debe llevar
  datos del cliente final ni de la empresa (privacidad).
- **R4** — Cuando una página de contenido pinta su botón «Pide tu demo», el texto prellenado de
  WhatsApp debe incluir el título (h1) de esa página.
- **R5** — La calculadora de costo debe prellenar un mensaje que nombre la calculadora.
- **R7** — Si la empresa se ve con la marca blanca de una agencia (HU72), entonces la cotización y el
  evento públicos no deben mostrar el sello.
- **R6** — El sello debe ser accesible (texto legible, foco visible, `aria-label` claro) y no
  debe romper el prerender (sin acceso a `window` en el servidor).

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1, R3 | Dada una cotización cargada, cuando se pinta, entonces hay un enlace con `utm_campaign=cotizacion`, `target=_blank` y `rel` con `noopener` | prueba unitaria `public-quote.spec.ts` |
| C2 | R2 | Dado un evento cargado, cuando se pinta, entonces hay sello con `utm_campaign=evento` y variante oscura | prueba unitaria `made-with.spec.ts` (variante) + revisión de plantilla |
| C3 | R3 | La URL del sello solo lleva `utm_*`; no lleva token, nombre ni slug | prueba unitaria `made-with.spec.ts` |
| C4 | R4 | Dada la página `comparar/wati`, cuando se arma el enlace de demo, entonces el `text` decodificado contiene su h1 | prueba unitaria `wa-link.spec.ts` |
| C5 | R5 | El enlace de la calculadora contiene «calculadora» | prueba unitaria `wa-link.spec.ts` |
| C6 | R6 | Build con prerender termina sin errores | `npm run build` del frontend |
| C7 | R7 | Dada una sub-cuenta con marca blanca, cuando se abre su cotización o evento, entonces la API devuelve `madeWith: false` y no hay sello | unitaria + e2e `referrals.e2e-spec.ts` |

## Supuestos y decisiones por defecto

- El sello no se puede quitar en ningún plan, salvo con marca blanca (usuario, 2026-12-23).
- Mensaje: «Hola, vi «<título>» en mayacrm.site y quiero ver una demo de Maya CRM».

## Preguntas abiertas

- Ninguna.
