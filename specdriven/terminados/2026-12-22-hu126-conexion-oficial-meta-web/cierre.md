# HU126 — Conexión oficial con Meta en la web · Cierre

- **Cerrada:** 2026-12-22
- **Estado:** Terminada con pendientes del usuario
- **Verificación:** 7 CUMPLE (autoverificada). El lanzamiento de `spec-verifier` falla en modo automático porque el hook de context-mode modifica la llamada.
- **Commits:** ver el log de `develop` del 2026-12-22

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Estado | Evidencia |
|---|---|---|
| C1 | CUMPLE | `frontend/src/app/pages/content/integraciones.spec.ts` |
| C2 | CUMPLE | ídem |
| C3 | CUMPLE | `landing.spec.ts` «HU126» |
| C4 | CUMPLE | `integraciones.spec.ts` |
| C5 | CUMPLE | ídem, recorre todas las páginas y `llms.txt` |
| C6 | CUMPLE | `backend/src/seo/seo-analysis.spec.ts` |
| C7 | CUMPLE | `npm run build`: el h1 de la pilar está en `dist/frontend/browser/integraciones/whatsapp-instagram-messenger/index.html` |

## Pruebas

- Frontend: `npx ng test frontend --watch=false` → 156 archivos, 1221 pruebas, todas pasan.
- Backend: `npm test` → 185 suites, 2123 pruebas, todas pasan.
- Builds: limpios. ESLint: limpio en los archivos tocados.

## Lo que tiene que hacer el usuario

- Confirmar que la app de Meta está en modo **Activo** y que los 7 permisos tienen acceso avanzado. La web dice «App aprobada por Meta».
- Fase 5 de `docs/plan-permisos-meta-web.md`:
  - ficha de la app en Meta con la URL de la pilar;
  - directorios (Capterra, G2, comparasoftware);
  - Wikidata;
  - publicación en LinkedIn.

## Pendientes

- La fila de comparativas con cómo se conecta cada competidor (API directa, BSP o WhatsApp Web) necesita revisar sus páginas oficiales.
- El efecto en GEO se mide con q31–q34 de 2 a 6 semanas después del deploy.
