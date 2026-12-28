# HU146 — Control automático de accesibilidad y diseño · Cierre

- **Cerrada:** 2026-12-28
- **Estado:** Terminada
- **Verificación (spec-verifier):** una vuelta, solo por lectura. «Autoverificado»: el verificador lo dejó incumplido, parcial o sin verificar; se corrigió o se ejecutó después, sin segunda vuelta.
- **Commits:** el mismo que archiva esta historia

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Recorre todas las páginas del menú con axe y falla con un problema nuevo | CUMPLE (autoverificado) | e2e `a11y`; rotura provocada en /links: falla |
| C2 | Falla con un control cortado o desplazamiento horizontal | CUMPLE (autoverificado) | la misma rotura: control cortado y desplazamiento horizontal |
| C3 | La lista de pendientes solo puede bajar | CUMPLE (autoverificado) | rotura provocada: un pendiente ya resuelto hace fallar la prueba |
| C4 | Menos de 2 minutos | CUMPLE (autoverificado) | 1,5 min la revisión completa |

## Qué se implementó

- Revisa con axe las páginas del menú, Configuración y los formularios principales, a 1440 y 390 px.
- Lista de pendientes: vacía.
- Dependencia de desarrollo nueva: `axe-core`.

## Corregido tras la verificación

- `A11Y_UPDATE` solo quita lo resuelto; antes podía añadir problemas.
- Cubre también campaña de WhatsApp y SMS, secciones del agente, pestañas del Dashboard y tablero en móvil.
- Detecta controles que solo se pueden usar con el ratón.

## Pruebas

Comunes a HU139–HU146, 2026-12-28:

- Unitarias del backend: 2298 de 2298 · del frontend: 1322 de 1323; la restante (`events.spec.ts`, sin relación) agotó una espera y pasa sola
- e2e de API: 406 de 406. En 3 de las 4 partes el comando terminó con error al apagar la Mongo de pruebas, no por una prueba
- e2e de navegador: 35 de 35, en dos tandas
- `npm run build` de ambos: correcto

## Pendientes, riesgos y notas

- El tiempo se midió en este equipo, no en GitHub. La prueba corta a los 3 minutos, no a los 2.
- No cubre páginas de administración de la plataforma ni las públicas.
- Sin probar con un lector de pantalla real ni en un teléfono físico.
