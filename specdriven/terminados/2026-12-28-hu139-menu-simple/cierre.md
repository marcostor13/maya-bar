# HU139 — Menú simple y buscador global · Cierre

- **Cerrada:** 2026-12-28
- **Estado:** Terminada
- **Verificación (spec-verifier):** una vuelta, solo por lectura. «Autoverificado»: el verificador lo dejó incumplido, parcial o sin verificar; se corrigió o se ejecutó después, sin segunda vuelta.
- **Commits:** el mismo que archiva esta historia

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | A 1440 × 900, con cualquier grupo abierto, todos los grupos se ven sin desplazar el menú | CUMPLE (autoverificado) | e2e `crm` «todas las pantallas del menú» |
| C2 | Conversaciones es la segunda opción y lleva los no leídos en su nombre | CUMPLE | `nav-model.spec.ts` · nombre con no leídos, por lectura (`shell.ts`) |
| C3 | Todas las rutas anteriores siguen en el menú con el mismo permiso; grupo vacío, oculto | CUMPLE | `nav-model.spec.ts` |
| C4 | Ctrl + K, escribir, flechas y Enter abren una página o la ficha de un cliente; Escape cierra y devuelve el foco | CUMPLE (autoverificado) | `command-palette.spec.ts` · e2e `a11y` «el buscador abre un cliente» |
| C5 | En móvil, las cuatro primeras pestañas son los cuatro primeros grupos | CUMPLE | por lectura (`shell.ts`, `tabs`); sin prueba unitaria propia |
| C6 | El primer Tab ofrece «Saltar al contenido» y hay un solo `<h1>` | CUMPLE (autoverificado) | e2e `crm` (menú y «buscador global») |
| C7 | El aviso aparece la primera semana y no vuelve tras cerrarlo | CUMPLE | `nav-model.spec.ts` |

## Qué se implementó

- Siete grupos en vez de la lista larga; se abre uno a la vez y caben sin desplazar.
- Buscador Ctrl + K de páginas, secciones de Configuración y clientes.
- Aviso compacto durante la primera semana.

## Corregido tras la verificación

- El aviso del menú tapaba los últimos grupos.
- El buscador perdía los clientes encontrados al añadir un espacio o borrar una letra.
- Cerrar sesión con cambios sin guardar ahora pregunta antes.
- Un solo `aria-current` por página; el menú del impulsador conserva su orden.

## Pruebas

Comunes a HU139–HU146, 2026-12-28:

- Unitarias del backend: 2298 de 2298 · del frontend: 1322 de 1323; la restante (`events.spec.ts`, sin relación) agotó una espera y pasa sola
- e2e de API: 406 de 406. En 3 de las 4 partes el comando terminó con error al apagar la Mongo de pruebas, no por una prueba
- e2e de navegador: 35 de 35, en dos tandas
- `npm run build` de ambos: correcto

## Pendientes, riesgos y notas

- Sin probar con un lector de pantalla real ni en un teléfono físico.
