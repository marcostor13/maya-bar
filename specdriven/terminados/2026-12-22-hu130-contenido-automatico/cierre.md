# HU130 — Contenido automático diario · Cierre

- **Cerrada:** 2026-12-22
- **Estado:** Terminada con pendientes del usuario
- **Verificación:** 12 CUMPLE · 1 [usuario] (autoverificada). `spec-verifier` no se puede lanzar en modo automático.
- **Commits:** ver el log de `develop` del 2026-12-22

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Estado | Evidencia |
|---|---|---|
| C1 | CUMPLE | `backend/src/content-autopilot/autopilot.service.spec.ts` «no pisa un tema escrito a mano» |
| C2 | CUMPLE | ídem «en modo revisión queda lista…» |
| C3 | CUMPLE | `render.spec.ts`: PNG 1080×1350 y 1080×1920, JPEG y MP4 reales con ffmpeg |
| C4 | CUMPLE | `autopilot.service.spec.ts` «si los controles fallan…», `quality.spec.ts` |
| C5 | CUMPLE | «en automático publica primero el blog…» (UTM, una sola vez, pieza `done`) |
| C6 | CUMPLE | «un error pasajero se reintenta…» |
| C7 | CUMPLE | «tope diario de IA» |
| C8 | CUMPLE | «métricas y ranking» |
| C9 | CUMPLE | `frontend/src/app/pages/admin/content-autopilot.spec.ts` (6 pruebas) |
| C10 | CUMPLE | «guarda los secretos cifrados y nunca los devuelve» |
| C11 | CUMPLE | `publishers.spec.ts` «nunca sube a un canal distinto» |
| C12 | CUMPLE | `publishers.spec.ts` (Facebook, Instagram, LinkedIn, TikTok, YouTube, métricas) |
| C13 | [usuario] | `docs/contenido-automatico-redes.md` |

## Qué se implementó

- **Módulo `backend/src/content-autopilot/`:**
  - esquemas;
  - redactor (Claude `claude-opus-5-5`, salida estructurada);
  - controles;
  - render (satori + resvg + ffmpeg);
  - publicadores y métricas;
  - servicio con 4 crons;
  - controlador solo para superadmin.
- **SEO:** la guía acepta un tema asignado; se exportan `SeoDraftsService`, `existingPaths` y `recentQueries`.
- **Panel `/admin/contenido`:** piezas, calendario, redes, resultados y configuración. Entrada «Contenido automático» en el menú de plataforma.
- **Dependencias nuevas del backend:** `satori`, `@resvg/resvg-js`, `@fontsource/poppins` y `@fontsource/inter`.

## Lo que tiene que hacer el usuario

- Encender el piloto en `/admin/contenido` → Configuración. Viene apagado y en modo con revisión.
- Conectar las redes siguiendo `docs/contenido-automatico-redes.md`:
  - Meta: agregar `pages_manage_posts`, `pages_read_engagement` e `instagram_business_content_publish` y pegar el token de la Página;
  - LinkedIn: Community Management API;
  - TikTok: app y auditoría;
  - YouTube: Data API, OAuth, auditoría y verificación del canal.

## Pruebas

- Backend: `npm test` → 185 suites, 2123 pruebas, todas pasan. Las del módulo son 32.
- Frontend: 1221 pruebas, todas pasan.
- Builds de backend y frontend limpios. ESLint limpio en lo tocado.

## Pendientes, riesgos y notas

- No se probó contra las APIs reales de las redes (no hay credenciales conectadas): **NO VERIFICADO** en producción. La primera publicación real de cada red hay que mirarla en el panel.
- `LINKEDIN_API_VERSION` por defecto es `202511`. Si LinkedIn la retira, hay que subirla por variable de entorno.
- **Publicación colgada:** si el proceso se cae a mitad de una publicación, queda en «Publicando». Se resuelve regenerando o reintentando desde el panel.
- **Avisos:** van por correo y no por WhatsApp (decisión D2).
- **Guía semanal:** la de HU104 ya no sale sola mientras haya piezas diarias.
