# HU140 — Piezas compartidas accesibles

## Historia

**Como** usuario de teclado o lector de pantalla, **quiero** que todos los diálogos y formularios se comporten igual, **para** trabajar sin quedarme atascado.

## Contexto

HU138 dejó `shared/dialog-focus.ts`, los colores de texto AA y el foco visible. Quedan 42 archivos con diálogos sin la directiva.

## Criterios de aceptación (borrador)

- C1: todos los diálogos tienen nombre, retienen el foco, cierran con Escape y lo devuelven.
- C2: existen componentes de cabecera de página, barra de búsqueda y filtros, estado vacío y campo con etiqueta y error asociados.
- C3: los campos de Clientes, Seguimiento y Configuración tienen etiqueta accesible (axe `label`, `select-name` y `button-name` en 0).
- C4: `docs/kitui.md` documenta cada pieza con un ejemplo.
