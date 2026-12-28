# HU140 — Piezas compartidas accesibles · Cierre

- **Cerrada:** 2026-12-28
- **Estado:** Terminada
- **Verificación (spec-verifier):** una vuelta, solo por lectura. «Autoverificado»: el verificador lo dejó incumplido, parcial o sin verificar; se corrigió o se ejecutó después, sin segunda vuelta.
- **Commits:** el mismo que archiva esta historia

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Todo `aria-modal="true"` del CRM lleva nombre y `appDialogFocus`; `app-form-page` conserva su gestión propia | CUMPLE (autoverificado) | `dialogs.spec.ts`; las claves de un solo uso ya no se cierran con Escape |
| C2 | Las cuatro piezas existen con pruebas | CUMPLE | `ui.spec.ts`, `dialog-focus.spec.ts` |
| C3 | axe `label`, `select-name` y `button-name` en 0 en Clientes, Seguimiento y Configuración | CUMPLE (autoverificado) | e2e `a11y`; importar contactos y el token de WhatsApp, por lectura |
| C4 | `docs/kitui.md` documenta cada pieza con un ejemplo | CUMPLE | `docs/kitui.md` §12 |

## Qué se implementó

- Cabecera, estado vacío, campo y barra de filtros compartidos.
- Todos los diálogos con nombre, foco retenido y Escape.

## Corregido tras la verificación

- Contraseña temporal y claves de API: Escape ya no las hace perder.
- Nombres en los controles de importar contactos, listas, formularios, roles, cambio de contraseña y token de WhatsApp.

## Pruebas

Comunes a HU139–HU146, 2026-12-28:

- Unitarias del backend: 2298 de 2298 · del frontend: 1322 de 1323; la restante (`events.spec.ts`, sin relación) agotó una espera y pasa sola
- e2e de API: 406 de 406. En 3 de las 4 partes el comando terminó con error al apagar la Mongo de pruebas, no por una prueba
- e2e de navegador: 35 de 35, en dos tandas
- `npm run build` de ambos: correcto

## Pendientes, riesgos y notas

- Sin probar con un lector de pantalla real ni en un teléfono físico.
