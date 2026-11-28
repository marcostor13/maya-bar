# HU91 — Blog con guías que traen clientes · Cierre

- **Cerrada:** 2026-11-28
- **Estado:** Terminada con pendientes del usuario
- **Verificación (spec-verifier):** 1.ª vuelta 6 CUMPLE · 1 PARCIAL · 1 NO VERIFICADO · 1 [usuario]; 2.ª vuelta 6 CUMPLE · 2 PARCIAL (C2, C8) · 1 [usuario]. Los dos PARCIAL se corrigieron después (sin 3.ª vuelta, máximo del proceso).
- **Commits:** sin commit

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | `/blog` ordenado por fecha | CUMPLE | `content/blog.ts`, `content.model.ts` `blogPosts`, HTML prerenderizado |
| C2 | 6 guías con estructura y fuentes | CUMPLE tras corrección | `data/guias-ventas.ts`; se quitaron 4 datos de Meta sin respaldo en la fuente |
| C3 | Precios del catálogo y revisión fechada | CUMPLE | `facts.ts` `COMPETITORS`; prueba de precios iguales en comparativas y listado |
| C4 | RSS 2.0 solo en el dominio de la plataforma | CUMPLE | `seo-files.ts` `buildRss`, `server.ts`; SSR local 200/404 |
| C5 | Enlace a `/demo` | CUMPLE | `content-page.ts` |
| C6 | `datePublished` y JSON-LD `Blog` | CUMPLE | `content-page.ts`, `blog.ts` |
| C7 | `/blog` en sitemap, llms, cabecera y pie | CUMPLE | `seo-files.ts`, `content-shell.ts`, `landing.ts` |
| C8 | Reglas de cobro de Meta vigentes (1-oct-2026) | CUMPLE tras corrección | Página oficial de Meta (FEP hasta 7 días; 1.000 de servicio gratis); `guias-ventas.ts` "Cuánto pagarías" completado |
| C9 | Indexación real | [usuario] | Medir en 4–6 semanas |

## Qué se implementó

- Blog `/blog` con 8 guías, RSS `/blog/rss.xml`, JSON-LD `Blog`, `published`/`datePublished`.
- 6 guías nuevas: mejores CRM con WhatsApp en Perú, plantillas aprobadas, ventana de 24 h, límites de envío, responder leads rápido, agente de IA para vender.
- CTA "Explora la demo sin registrarte" en todas las páginas de contenido.
- Corrección fuera del alcance original pero necesaria: se ofrecía la conexión por QR (eliminada en `ce12291`) en landing, funciones, comparativas y guías.

## Lo que tiene que hacer el usuario

- Tras el deploy: IndexNow (`docs/indexnow.md`) y "Solicitar indexación" en Search Console (`docs/pendientes-usuario.md`).

## Pruebas

- `npx ng test frontend --watch=false` → 133 archivos, 1082 pruebas en verde.
- `npm run build` → 31 rutas prerenderizadas. Backend: build OK, 1858/1858 (sin cambios).

## Pendientes, riesgos y notas

- Precios de la competencia: revisar cada trimestre en `facts.ts` y `data/comparativas.ts` (una prueba avisa si divergen los importes clave).
- Al principio "corregí" las reglas de Meta con datos de 2025 y lo revertí al leer la página oficial (memoria `meta-pricing-2026`).
