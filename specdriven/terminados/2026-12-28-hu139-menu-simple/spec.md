# HU139 — Menú simple y buscador global · Especificación

Historia: `backlog/hu139-menu-simple.md` · Fecha: 2026-12-28 · Estado: aprobada («comienza y ejecuta todo»)

## Objetivo

Que lo de cada día esté arriba y a la vista, y que cualquier página o cliente se
encuentre escribiendo, sin recorrer 24 opciones.

## Alcance

- Incluye: menú lateral, barra inferior y hoja «Más» de los roles de empresa; buscador con Ctrl + K; enlace «Saltar al contenido»; un solo `<h1>`.
- **Fuera de alcance:** unificar las tres páginas de plantillas (HU145), cambiar rutas o permisos, reordenar el menú de superadmin o de impulsador.

## Requisitos (EARS)

- **R1** — El menú debe mostrar siete grupos; solo el grupo activo o el que se abra muestra sus opciones.
- **R2** — Cuando se pulsa el nombre de un grupo, el sistema debe abrir su página principal; el botón contiguo despliega las demás sin navegar.
- **R3** — Si el usuario no tiene ninguna opción de un grupo, entonces el grupo no debe aparecer; si tiene una sola, aparece esa opción directamente.
- **R4** — Cuando se pulsa Ctrl + K (o ⌘ + K), el sistema debe abrir un buscador de páginas permitidas y clientes, usable solo con teclado.
- **R5** — La barra inferior del móvil debe usar los mismos grupos, en el mismo orden.
- **R6** — Durante la primera semana de cada persona, el sistema debe avisar del cambio; el aviso se puede cerrar.
- **R7** — Accesibilidad: «Saltar al contenido», un `<h1>` por página, página actual con `aria-current`, avisos sin leer en el nombre del enlace.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | A 1440 × 900, con cualquier grupo abierto, todos los grupos se ven sin desplazar el menú | e2e |
| C2 | R1 | Conversaciones es la segunda opción y lleva los no leídos en su nombre | unitaria + e2e |
| C3 | R3 | Todas las rutas anteriores siguen en el menú con el mismo permiso; grupo vacío, oculto | unitaria |
| C4 | R4 | Ctrl + K, escribir, flechas y Enter abren una página o la ficha de un cliente; Escape cierra y devuelve el foco | unitaria + e2e |
| C5 | R5 | En móvil, las cuatro primeras pestañas son los cuatro primeros grupos | unitaria |
| C6 | R7 | El primer Tab ofrece «Saltar al contenido» y hay un solo `<h1>` | e2e |
| C7 | R6 | El aviso aparece la primera semana y no vuelve tras cerrarlo | unitaria |

## Supuestos y decisiones por defecto

- Se hace de una vez y sin cambiar enlaces, como se recomendó y el usuario aceptó.
- El aviso se cuenta desde la primera vez que cada navegador ve el menú nuevo y deja de mostrarse a todos el 2027-02-15.
- El buscador usa `GET /customers?search=`, que ya respeta permisos y empresa.

## Preguntas abiertas

- ninguna
