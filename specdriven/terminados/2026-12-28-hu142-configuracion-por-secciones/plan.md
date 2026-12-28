# HU142 — Plan

`settings-sections.ts` es la única lista de secciones: de ella salen las rutas, el menú y los resultados del buscador global. Un `canDeactivate` común consulta `hasUnsavedChanges()`.

Riesgo: rutas hijas que tapen `/settings/plan` o `/settings/legal`; se declaran después.
