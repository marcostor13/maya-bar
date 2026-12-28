# HU138 — Conversaciones: tres paneles, móvil limpio y accesible · Plan técnico

## Estado actual

`frontend/src/app/pages/inbox/inbox.ts` (4476 líneas) concentra lista, hilo, hoja móvil, clasificar, asignar y contacto. `inbox-actions.ts` vive dentro del compositor, que no se pinta con el chat bloqueado, ajeno o fuera de la ventana de 24 h.

## Diseño

- **Datos / API:** sin cambios.
- **Interfaz:**
  - `pages/inbox/conversation-panel.ts` (nuevo): única lista de acciones del chat, para escritorio y móvil. Sustituye a los botones de cabecera, la hoja móvil y «Clasificar».
  - `inbox.ts`: rejilla de 3 columnas según el ancho real de la bandeja (`ResizeObserver`), porque el menú lateral se puede contraer. `inbox-actions` sale del compositor.
  - `inbox-filters.ts`: la búsqueda entra como contenido junto al botón de filtros; se añaden cuenta y «Con IA».
  - `shared/dialog-focus.ts` (nuevo): directiva para retener el foco, Escape y devolver el foco. Reutilizable en toda la plataforma.
  - `styles.scss`: variables de texto con contraste AA, `.sr-only`, foco visible y movimiento reducido.

## Seguridad

Sin cambios de permisos: el servidor sigue autorizando cada acción. La preferencia del panel se guarda en `localStorage`, sin datos personales. Los borradores quedan solo en memoria.

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Quien usaba los botones de la cabecera no los encuentra | Panel abierto por defecto donde cabe; mismos nombres |
| Guardar etiquetas por error dispara automatizaciones | Guardado explícito |

## Estrategia de pruebas

Unitarias del panel, la directiva y los filtros; e2e en 1440, 1280 y 390 px; axe antes y después.

## Fases

1. Base accesible. 2. Panel. 3. Lista y filtros. 4. Pruebas.
