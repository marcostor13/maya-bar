# HU141 — Clientes: lista y ficha

## Historia

**Como** vendedor, **quiero** encontrar un cliente y ver su ficha sin perder la lista, **para** atender más rápido.

## Contexto

Hay 3 filas de botones de filtro antes de la tabla y, en móvil, la lista queda bajo la primera pantalla. `pages/customers/customers.ts` tiene 1.984 líneas.

## Criterios de aceptación (borrador)

- C1: búsqueda y un botón «Filtros» con píldoras de lo aplicado, como en Conversaciones.
- C2: a 390 × 844 se ve al menos un cliente sin desplazarse.
- C3: en escritorio la ficha se abre al lado; en móvil, a pantalla completa. Desde ella se abre el chat.
- C4: la ficha del contacto de Conversaciones usa la misma pieza.
- C5: axe en 0 (hoy: 5 de contraste y 5 de etiquetas en escritorio).
