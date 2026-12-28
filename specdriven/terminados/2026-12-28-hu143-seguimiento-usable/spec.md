# HU143 — Seguimiento usable en móvil y con teclado · Especificación

Historia: `backlog/hu143-seguimiento-usable.md` · Fecha: 2026-12-28 · Estado: aprobada («comienza y ejecuta todo»)

## Objetivo

Mover oportunidades desde el celular o con el teclado.

## Alcance

- Incluye: tablero, lista y ficha de la oportunidad.
- **Fuera de alcance:** cambiar las etapas o los permisos.

## Requisitos (EARS)

- **R1** — Cada tarjeta debe ofrecer «Mover» además de arrastrar; el cambio se anuncia.
- **R2** — Mientras la pantalla es de móvil, el sistema debe mostrar una etapa a la vez, con su selector.
- **R3** — Las cifras deben ocupar una sola tira compacta sobre el embudo.
- **R4** — Cuando se abre una oportunidad en escritorio, debe quedar al lado del tablero, con «Abrir chat» como primera acción.

## Criterios de aceptación

| # | Req. | Criterio | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | «Mover» en cada tarjeta y en la lista; el cambio se anuncia | unitaria |
| C2 | R2 | En móvil, una etapa a la vez con selector | unitaria |
| C3 | R3 | A 1440 × 900 el embudo empieza por encima de los 450 px | e2e |
| C4 | R4 | La oportunidad se abre al lado con acceso al chat; axe en 0 | e2e (HU146) |

## Supuestos

- El filtro «Puntaje» no hacía nada porque el tablero no lo aceptaba: se corrige aquí.

## Preguntas abiertas

- ninguna
