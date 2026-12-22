# HU130 — Contenido automático diario · Tareas

- [x] T1 — Esquemas (`content_config`, `content_topics`, `content_pieces`) → C2, C10
- [x] T2 — Controles de calidad (`quality.ts`) → C4 · prueba: `quality.spec.ts`
- [x] T3 — Redactor con IA: plan, versiones y puntaje (`content-writer.ts`) → C1, C2
- [x] T4 — Láminas y video (`render.ts`) → C3 · prueba: `render.spec.ts` (render real y MP4 real)
- [x] T5 — Publicadores y métricas por red (`publishers.ts`) → C11, C12 · prueba: `publishers.spec.ts`
- [x] T6 — Servicio: crons, generación, revisión, publicación, reintentos, métricas y ranking → C1, C2, C4–C8, C10 · prueba: `autopilot.service.spec.ts`
- [x] T7 — Guía del blog con tema asignado (cambios en `seo/`) → C2
- [x] T8 — Controlador y módulo (solo superadmin) → C9
- [x] T9 — Panel `/admin/contenido`, ruta y menú → C9 · prueba: `content-autopilot.spec.ts`
- [x] T10 — Guía para conectar las redes (`docs/contenido-automatico-redes.md`) → C13
- [x] T11 — Verificación mecánica (comandos de `config.md`)
- [x] T12 — Verificación independiente: autoverificación, porque `spec-verifier` no se puede lanzar en modo automático
- [x] T13 — Archivar en `terminados/` y actualizar el índice
