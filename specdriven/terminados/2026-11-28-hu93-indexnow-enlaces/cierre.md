# HU93 — IndexNow y enlaces internos al blog · Cierre

- **Cerrada:** 2026-11-28
- **Estado:** Terminada con pendientes del usuario
- **Verificación (spec-verifier):** 4 CUMPLE · 1 [usuario]
- **Commits:** sin commit

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Clave en la raíz | CUMPLE | `frontend/public/89d3bef2f317ec2509ea6d827a9a2e58.txt` |
| C2 | Script con `--dry-run` | CUMPLE | `frontend/scripts/indexnow.mjs` |
| C3 | Rechaza URL ajenas | CUMPLE | exit 2 |
| C4 | Guías recientes en la landing | CUMPLE | `landing.ts`, `content.latest.ts` (prueba contra `blogPosts`; HTML de dist) |
| C5 | Envío real | [usuario] | Tras el deploy, con permiso |

## Lo que tiene que hacer el usuario

`docs/indexnow.md`.

## Pendientes, riesgos y notas

- La prueba de C4 compara datos; el render se comprobó en el HTML prerenderizado.
