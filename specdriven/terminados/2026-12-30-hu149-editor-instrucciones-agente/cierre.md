# HU149 — Editar las instrucciones del agente por secciones · Cierre

- **Cerrada:** 2026-12-30
- **Estado:** Terminada
- **Verificación (spec-verifier):** 2 CUMPLE · 3 PARCIAL · 1 NO VERIFICADO. Se corrigió o se ejecutó después, sin segunda vuelta («autoverificado»).
- **Commits:** el PR que archiva esta historia

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Solo cambia lo que se edita | CUMPLE (autoverificado) | `prompt-sections.spec.ts`; en Chromium, un prompt de 13.000 caracteres guardado con un solo dato cambiado |
| C2 | Buscar, añadir, renombrar, mover y eliminar | CUMPLE (autoverificado) | `prompt-editor.spec.ts` |
| C3 | Insertar archivos y avisar de los que faltan | CUMPLE | `prompt-editor.spec.ts` |
| C4 | Pasar entre secciones y texto completo | CUMPLE | `prompt-editor.spec.ts` |
| C5 | Sin problemas de axe a 1440 y 390 px | CUMPLE (autoverificado) | e2e `a11y` |
| C6 | Foco tras mover, añadir o eliminar | CUMPLE (autoverificado) | `prompt-editor.spec.ts` |

## Corregido tras la verificación

- Al editar durante una búsqueda, la sección desaparecía.
- El enlace a versiones descartaba cambios sin avisar (comprobado en Chromium).
- Espacios tras `#`, saltos de Windows y foco al eliminar con una búsqueda activa.

## Pendientes, riesgos y notas

- Sin probar con un lector de pantalla real ni en un teléfono físico.
- El generador de agentes sigue usando una sola caja de texto.
