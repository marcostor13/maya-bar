# HU95 — Respuestas cortas y largas (AEO) · Especificación

Historia: pedida en chat el 2026-12-03 ("sí, hazlos todos") tras el análisis del
export de Search Console · Fecha: 2026-12-03 · Estado: aprobada

## Objetivo

Search Console (3 meses) solo muestra consultas de marca: 13 impresiones, 1 clic.
Las 26 páginas de contenido ya tienen respuesta directa, FAQ y JSON-LD, pero:
19 respuestas pasan de 60 palabras (no caben en un fragmento destacado) y ningún
cuerpo llega a 600 palabras (104–511), demasiado delgado para posicionar por
consultas genéricas. La marca está en posición 3 y "crm maia" en 44.

## Alcance

- Respuesta directa de las 26 páginas en 25–60 palabras.
- Guías (10) y comparativas (4): cuerpo ≥ 1.000 palabras, ≥ 2 subtítulos en forma de pregunta.
- Industrias (6): cuerpo ≥ 600 palabras, ≥ 2 subtítulos en forma de pregunta.
- Landing: `alternateName` ("Maia CRM", "MayaCRM") en el JSON-LD y FAQ "¿Qué es Maya CRM?".
- **Fuera de alcance:** ampliar las 6 páginas de funciones (solo se recorta su
  respuesta); cambiar la redirección http→https de 302 a 301, que la hace el
  proxy Traefik de Coolify y no el código (www→apex ya es 301 en `server.ts`):
  queda como indicación para el usuario.

## Requisitos (EARS)

- **R1** — Cada página debe abrir con una respuesta directa de 25 a 60 palabras
  cuya primera frase responde la pregunta del H1.
- **R2** — Las guías y comparativas deben tener un cuerpo de al menos 1.000 palabras;
  las industrias, de al menos 600.
- **R3** — Esas páginas deben tener al menos 2 subtítulos H2 formulados como pregunta.
- **R4** — El contenido nuevo solo debe afirmar funciones que existen en el código,
  precios y límites tomados de `facts.ts`/catálogo, y datos de terceros con fuente
  oficial en `sources` o ya presentes en la página. Si algo no se verificó, se dice.
- **R5** — La landing debe declarar `alternateName` en el JSON-LD de la aplicación
  y responder "¿Qué es Maya CRM?" en su FAQ (y por tanto en `FAQPage`).

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | Toda página tiene respuesta de 25–60 palabras | `content.spec.ts` |
| C2 | R2 | Guías/comparativas ≥ 1.000 palabras de cuerpo; industrias ≥ 600 | `content.spec.ts` |
| C3 | R3 | ≥ 2 H2 con "?" en guías, comparativas e industrias | `content.spec.ts` |
| C4 | R4 | Cada función o dato nuevo tiene evidencia en código, `facts.ts` o fuente | revisión del verificador |
| C5 | R5 | JSON-LD con `alternateName` y FAQ "¿Qué es Maya CRM?" (la FAQ ya existía; se prueba que sea la primera del `FAQPage`) | `landing.spec.ts` |
| C6 | — | Build y prerender correctos | `npm run build` |
| C7 | — | 301 de http→https en Coolify | **[usuario]** |

## Supuestos

- "Palabras de cuerpo" = texto de H2, párrafos, listas, pasos y celdas de tabla (sin FAQ ni respuesta).

## Preguntas abiertas

- Ninguna.
