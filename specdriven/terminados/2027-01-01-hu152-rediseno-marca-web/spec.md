# HU152 — Rediseño de marca y web · Especificación

Historia: `hu.md` · Fecha: 2027-01-01 · Estado: aprobada (petición del usuario)

## Objetivo

La web habla de «CRM» a seis rubros y se parece a cualquier otro SaaS. Debe decir en un vistazo que Maya atiende
el WhatsApp de una clínica y agenda la cita, con una identidad propia y cargando más rápido que hoy.

## Alcance

- Incluye: logo, iconos, paleta, tipografía, portada, cabecera, pie, acabado de precios, contenido y legales,
  textos de la portada, `llms.txt`, imagen para compartir, y los colores de marca del panel y de los correos.
- **Fuera de alcance:** precios y planes del catálogo, nombre del producto, rutas, estructura del panel,
  las landings de eventos de los clientes y publicar una app nueva en Android.

## Requisitos (EARS)

- **R1** — Cuando alguien abre la portada, el sistema debe decir qué hace Maya y para quién en el primer título.
- **R2** — Cuando se desplaza la portada, cada acto debe cambiar de campo de color con una animación ligada al scroll.
- **R3** — Si el navegador no soporta animaciones por scroll, no ejecuta JavaScript o pide menos movimiento,
  entonces todo el contenido debe verse sin animación.
- **R4** — El sistema debe conservar precios del catálogo, botones de demo y contratación, legales y datos
  estructurados.
- **R5** — La marca nueva debe verse igual en web, panel, correos e iconos; la marca blanca de las agencias no cambia.
- **R6** — No se debe afirmar nada que el producto no haga, ni inventar clientes, cifras o testimonios.
- **R7** (rendimiento) — En Lighthouse móvil la portada debe mejorar a producción (72–74 puntos, LCP 4,0–4,1 s,
  TBT 330–350 ms el 2027-01-01) y llegar a 90 o más, con CLS de 0,1 o menos.
  Resultado, tres corridas alternadas en la misma máquina (mediana, producción → nueva): 80 → 96, LCP 4,2 → 1,7 s,
  CLS 0. El TBT **no** mejora: 160 → 230 ms. Queda como desviación conocida.
- **R8** (accesibilidad y SEO) — Lighthouse de accesibilidad y SEO: 100. Sin fuentes ni scripts de terceros antes del
  consentimiento.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1, R6 | Dada la portada, el único h1 nombra la clínica y la cita | unitaria |
| C2 | R2, R3 | Dado el HTML prerenderizado, los textos de cada acto están en el DOM y el estado base es visible | unitaria + HTML del build |
| C3 | R3 | Con movimiento reducido, la portada se lee completa | captura |
| C4 | R4 | Precios, demo, contratación, legales y JSON-LD siguen igual | pruebas HU56–HU136 existentes |
| C5 | R5 | No queda el rojo anterior en código de marca | búsqueda |
| C6 | R7 | Lighthouse móvil, mediana de 3 sobre el build de producción | medición |
| C7 | R8 | Lighthouse accesibilidad y SEO 100; ninguna petición a Google Fonts | medición |
| C8 | R4 | La portada se lee en menos de 750 palabras | unitaria existente |
| C9 | R2 | Sin desplazamiento horizontal a 360, 390, 768 y 1440 px | captura + medición |

## Supuestos y decisiones por defecto

- El nombre sigue siendo «Maya CRM» en buscadores; el logo dice «maya». Quitar «CRM» del nombre se decide tras validar.
- Los otros rubros conservan su página y un acceso desde la portada.
- Sin librería de animación: CSS ligado al scroll. Se descartó GSAP por peso.
- Los recordatorios automáticos no se prometen: aún no existen.
