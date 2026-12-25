# HU138 — Publicación real verificada · Cierre

- **Cerrada:** 2026-12-25
- **Estado:** Terminada con pendientes del usuario
- **Verificación (spec-verifier):** 2.ª vuelta: 11 CUMPLE, 2 NO VERIFICADO ([usuario]). Sus tres hallazgos nuevos (N1–N3) se corrigieron después, sin tercera vuelta.
- **Commits:** 6136d8e (código) en `claude/clever-cori-3uzyhm`; sin pasar a `main`

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

Backend en `backend/src/content-autopilot/`; panel en `frontend/src/app/pages/admin/content-autopilot.ts`.

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Comprobar conexión sin publicar | CUMPLE | `verify.ts` `checkConnection`; `verify.spec.ts` |
| C2 | Confirmada con enlace | CUMPLE | `verify.ts` `verifyPost`; `autopilot.service.ts` `verifyOne` |
| C3 | Rechazo posterior: «Falló», motivo y correo | CUMPLE | `verifyOne`; `verify.spec.ts`, `autopilot.service.spec.ts` |
| C4 | Avisar del paso que falta | CUMPLE | `verify.ts` (estado `limited`) |
| C5 | Corte y aviso a las 24 h | CUMPLE | `VERIFY_FOR_MS`; `autopilot.service.spec.ts` |
| C6 | Reintentar una sola red | CUMPLE | `publishNow` y `publishDue({ id, channel })` |
| C7 | Token de TikTok rotado guardado antes de subir | CUMPLE | `publishers.ts` `tiktokToken`; `publishers.spec.ts` |
| C8 | Clave de Claude rechazada | CUMPLE | `content-writer.ts` `check()`; `content-writer.spec.ts` |
| C9 | 403 a otros roles y sin secretos | CUMPLE | `autopilot.controller.spec.ts`; `frontend/e2e/content.e2e.ts` |
| C10 | Resultados y avisos en el panel | CUMPLE | `content-autopilot.spec.ts` |
| C13 | Red sin conectar: qué necesita | CUMPLE | `REQUIREMENTS` del panel; unitaria y e2e |
| C11 | [usuario] Clave de Claude válida en producción | NO VERIFICADO | Botón listo |
| C12 | [usuario] Pieza real confirmada en cada red | NO VERIFICADO | Flujo listo |

## Qué se implementó

- «Comprobar conexión» por red y «Comprobar clave de Claude», solo con lecturas.
- Estado de confirmación por red, revisado cada 15 minutos aunque el piloto esté apagado.
- Rechazos posteriores marcados como fallidos, con motivo y correo.
- Reintento de una pieza en una sola red, con aviso de posible duplicado.
- Requisitos de cada red mientras no está conectada.
- Panel: variables de color inexistentes sustituidas por las del design system.

## Lo que tiene que hacer el usuario

En `docs/contenido-automatico-redes.md`, «Comprobar que todo publica de verdad»:

- Comprobar la clave de Claude y la conexión de cada red en producción.
- Revisar, aprobar y publicar la primera pieza real.

## Pruebas

- Backend `npm test` → 200 suites, 2322 pruebas
- Frontend `ng test` → 165 archivos, 1268 pruebas
- e2e de API en 4 tandas → 405 pruebas
- e2e de navegador → 30 pruebas
- Builds de backend y frontend → correctos

## Pendientes, riesgos y notas

- Nada se ha probado contra las APIs reales: las respuestas de las redes están simuladas.
- LinkedIn como perfil personal nunca queda «Confirmada»: su permiso no deja leer publicaciones.
- Zernio (opcional) queda fuera hasta que el usuario lo decida.
- Los e2e de API en una sola corrida fallaron en este entorno con timeouts y conexiones a Mongo rechazadas; en tandas, como en el CI, pasan.
