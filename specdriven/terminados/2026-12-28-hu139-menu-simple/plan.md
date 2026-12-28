# HU139 — Plan

- `layout/shell/nav-model.ts`: catálogo del menú como función pura `buildNav(role, can, agency)` → grupos con opciones. Lo usan el lateral, la barra inferior, «Más» y el buscador.
- `layout/shell/command-palette.ts`: diálogo con patrón combobox/listbox (`aria-activedescendant`), clientes con espera de 250 ms y mínimo 2 letras.
- `layout/shell/shell.ts`: acordeón, activo calculado por ruta, enlace de salto, aviso.
- Sin cambios de backend, rutas ni permisos. Reversión: un commit.
- Riesgo: quien memorizó la posición de una opción; lo cubren el aviso y el buscador.
- Pruebas: unitarias del modelo, del buscador y del aviso; e2e de menú y buscador.
