# HU141 — Clientes: lista y ficha · Especificación

Historia: `backlog/hu141-clientes-lista-y-ficha.md` · Fecha: 2026-12-28 · Estado: aprobada («comienza y ejecuta todo»)

## Objetivo

Encontrar un cliente y ver su ficha sin perder la lista.

## Alcance

- Incluye: cabecera, búsqueda con filtros, lista compacta en móvil, ficha al lado en escritorio y accesos a chat, llamada y correo.
- **Fuera de alcance:** cambiar los campos de la ficha o los permisos; importación de contactos.

## Requisitos (EARS)

- **R1** — El sistema debe ofrecer búsqueda y un botón «Filtros», con lo aplicado en píldoras que se quitan una a una.
- **R2** — Cuando la ventana mide 1200 px o más, la ficha debe abrirse al lado de la lista; si es menor, a pantalla completa.
- **R3** — Cuando se abre `/customers?view=<id>`, el sistema debe mostrar esa ficha, aunque ya haya otra abierta.
- **R4** — Cuando se pulsa «Abrir chat», el sistema debe ir a la conversación más reciente del cliente si existe.

## Criterios de aceptación

| # | Req. | Criterio | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | Una búsqueda, «Filtros» y píldoras de lo aplicado | unitaria |
| C2 | R1 | A 390 × 844 se ve al menos un cliente sin desplazarse | e2e |
| C3 | R2, R3, R4 | Ficha al lado en escritorio y a pantalla completa en móvil; el enlace directo y «Abrir chat» funcionan | unitaria + e2e de API |
| C4 | R2 | La ficha del chat y la de Clientes comparten las piezas de seguimiento y de tienda, y la del chat enlaza a la completa | lectura |
| C5 | R1, R2 | axe en 0 en la lista, la ficha y el alta, a 1440 y 390 px | e2e (HU146) |

## Supuestos

- La ficha del chat es un resumen de 340 px: comparte piezas (`app-contact-care`, `app-store-orders`) en vez de incrustar la ficha completa.
- CLAUDE.md pide fichas a pantalla completa; manda el plan aprobado por el usuario después, que las pide al lado en escritorio.

## Preguntas abiertas

- ninguna
