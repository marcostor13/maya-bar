# HU126 — Conexión oficial con Meta en la web · Especificación

Historia: `hu.md` · Fecha: 2026-12-22 · Estado: aprobada

## Objetivo

Publicar contenido verificable sobre la conexión oficial con Meta, para posicionar en búsquedas e IA, sin prometer nada que Meta no aprobó.

## Alcance

- Incluye:
  - página pilar `/integraciones/whatsapp-instagram-messenger`;
  - `/crm-instagram` y `/crm-messenger`;
  - línea de confianza, pregunta frecuente y datos estructurados en la landing;
  - `llms.txt`, glosario y enlaces internos;
  - 4 preguntas nuevas en el monitor GEO.
- **Fuera de alcance:**
  - la fila de cómo se conecta cada competidor en las comparativas, porque necesita datos de la competencia verificados;
  - la fase 5 del plan (directorios, Wikidata, ficha de la app en Meta, LinkedIn), que hace el usuario.

## Requisitos (EARS)

- **R1** — La página pilar debe:
  - listar los 7 permisos aprobados, con lo que hacen y lo que no;
  - explicar cómo se conecta cada canal, la diferencia con WhatsApp Web y quién cobra;
  - incluir preguntas frecuentes y la nota de marcas de Meta;
  - generarse desde un solo archivo de datos.
- **R2** — Las páginas de Instagram y Messenger deben decir sus límites reales (sin comentarios, solo dentro de 24 h) y enlazar a la pilar.
- **R3** — La landing debe mostrar «Conexión oficial… · App aprobada por Meta» con enlace a la pilar, una pregunta frecuente, el `featureList` ampliado y `knowsAbout` en Organization.
- **R4** — `llms.txt` debe nombrar Messenger y tener la sección «Conexión oficial con Meta» con los permisos, los límites y el enlace.
- **R5** — Ninguna página debe usar «Meta Business Partner», «socio oficial», «certificado», «avalado» ni «recomendado por Meta».
- **R6** — El monitor GEO debe preguntar por API oficial, DMs de Instagram con IA, bandeja de los tres canales y riesgo de bloqueo, con ids nuevos.

## Criterios de aceptación

| # | Req. | Criterio | Verificación |
|---|---|---|---|
| C1 | R1 | Tabla de 7 permisos, límites y 6 o más preguntas frecuentes | `integraciones.spec.ts` |
| C2 | R2 | Límites y enlace a la pilar; crm-whatsapp, bandeja y el pie enlazan la pilar | `integraciones.spec.ts` |
| C3 | R3 | Hero, JSON-LD y pregunta frecuente | `landing.spec.ts` «HU126» |
| C4 | R4 | `llms.txt` con Messenger, permisos y la URL | `integraciones.spec.ts` |
| C5 | R5 | Sin frases prohibidas en ninguna página ni en `llms.txt` | `integraciones.spec.ts` |
| C6 | R6 | q31–q34 en la rotación | `seo-analysis.spec.ts` |
| C7 | R1–R3 | Prerender de las páginas nuevas | `npm run build` + `dist/.../index.html` |

## Supuestos

- La app de Meta está en modo Activo, con los 7 permisos con acceso avanzado (fuente: `specdriven/backlog/hu124-permisos-meta-adicionales.md`). Si no fuera así, hay que corregir el texto «aprobada por Meta».
- Las páginas de canal van en la raíz (`/crm-instagram`), como `/crm-whatsapp`, y no en `/funciones/…` como decía el plan.
