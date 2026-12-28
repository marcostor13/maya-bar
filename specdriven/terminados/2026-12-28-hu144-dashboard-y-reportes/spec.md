# HU144 — Dashboard: primero lo que hay que atender · Especificación

Historia: `backlog/hu144-dashboard-y-reportes.md` · Fecha: 2026-12-28 · Estado: aprobada («comienza y ejecuta todo»)

## Objetivo

Ver al entrar qué necesita atención.

## Alcance

- Incluye: bloque «Qué atender ahora», cuatro cifras, detalle en pestañas y estado inicial.
- **Fuera de alcance:** cambiar cómo se calculan los indicadores existentes.

## Requisitos (EARS)

- **R1** — El sistema debe mostrar arriba los chats que esperan a una persona, los seguimientos vencidos y las oportunidades por cerrar, cada uno con enlace ya filtrado.
- **R2** — El sistema debe mostrar como máximo cuatro cifras; el resto, en pestañas que piden sus datos al abrirse.
- **R3** — Si la cuenta aún no tiene actividad, entonces el sistema debe explicar cómo empezar en vez de pintar gráficos.
- **R4** — Cada gráfico debe ofrecer sus datos en una tabla.

## Criterios de aceptación

| # | Req. | Criterio | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | Lo pendiente arriba, con enlaces que filtran | unitaria (frontend y backend) |
| C2 | R2 | Máximo 4 cifras; detalle en pestañas | unitaria |
| C3 | R3 | Sin actividad se explica qué hacer | unitaria |
| C4 | R2, R4 | Cada gráfico tiene tabla; en móvil la página mide menos de 3 pantallas | e2e |

## Supuestos

- «Por cerrar» son oportunidades abiertas con fecha de cierre en los próximos 7 días o ya pasada.

## Preguntas abiertas

- ninguna
