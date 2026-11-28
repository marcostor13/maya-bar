# HU92 — Calculadora del costo de WhatsApp · Especificación

Historia: `backlog/hu92-calculadora-whatsapp.md` · Fecha: 2026-11-28 · Estado: aprobada

## Objetivo

Las herramientas gratuitas atraen búsquedas transaccionales ("cuánto cuesta
WhatsApp API"), enlaces y citas de IA que una página de texto no consigue. Maya
ya tiene las tarifas oficiales de Meta por país (`backend/src/dashboard/message-pricing.ts`);
publicarlas como calculadora da un recurso único y siempre al día.

## Usuarios

- Dueño de pyme que evalúa la API de WhatsApp o compara proveedores.
- Buscadores e IA que leen la tabla en el HTML prerenderizado.

## Alcance

- Incluye: página `/herramientas/calculadora-costo-whatsapp`, prerenderizada,
  con tabla de tarifas de Latinoamérica y España, calculadora interactiva
  (país + cantidad de mensajes por categoría), preguntas frecuentes, JSON-LD
  `WebApplication` y `FAQPage`, enlaces desde el blog, recursos, guía de costos
  y landing; sitemap y `llms.txt`.
- **Fuera de alcance:** descuentos por volumen de Meta, tarifas en otras monedas
  (se muestra solo USD, la moneda de Meta), guardar cálculos, captura de correo.

## Requisitos (EARS)

- **R1** — El sistema debe tomar las tarifas del backend (fuente única) a través
  del catálogo generado; si el catálogo no coincide, `npm run catalog:check` debe fallar.
- **R2** — Cuando el visitante elige un país y escribe cantidades de marketing,
  utilidad, autenticación y servicio, el sistema debe mostrar el costo por
  categoría y el total en USD, descontando los primeros 1.000 de servicio.
- **R3** — Si una cantidad es negativa, no numérica o vacía, el sistema debe
  tratarla como 0, sin errores.
- **R4** — El HTML prerenderizado debe traer la respuesta corta, la tabla de
  tarifas, las preguntas y el JSON-LD sin ejecutar JavaScript.
- **R5** — La página debe ofrecer la demo sin registro y la demo por WhatsApp.
- **R6** (no funcional) — Accesible: cada campo con su `label`, resultado
  anunciado con `aria-live`; usable a 360 px de ancho.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | Las tarifas del catálogo son las de `WA_RATES` y la fecha de vigencia | `catalog:check` + prueba unitaria |
| C2 | R2 | Perú, 1.000 marketing + 2.000 servicio → 70,30 + 30,00 = US$ 100,30 | prueba unitaria |
| C3 | R3 | Cantidad "-5" o "abc" → 0 | prueba unitaria |
| C4 | R4 | El HTML de la ruta trae tabla, FAQ y JSON-LD `WebApplication` | build + lectura del HTML |
| C5 | R5 | Enlaces a `/demo` y a WhatsApp | prueba de componente |
| C6 | R6 | Inputs con `label for`, resultado con `aria-live` | prueba de componente |
| C7 | — | La ruta está en sitemap, `llms.txt`, blog/recursos y guía de costos | prueba unitaria |

## Supuestos y decisiones por defecto

- Los 1.000 mensajes de servicio gratis son por número y por mes; la calculadora
  asume un número.
- Se muestra la tarifa de lista; Meta aplica descuentos por volumen en utilidad y
  autenticación que no se incluyen (se avisa).

## Preguntas abiertas

- Ninguna.
