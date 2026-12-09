# HU108 — Prospección programada · Especificación

Historia: `backlog/hu108-prospeccion-programada.md` · Fecha: 2026-12-09 · Estado: aprobada

## Objetivo

Que una búsqueda de prospección se repita sola cada X horas, días o semanas,
acumulando prospectos nuevos, con control de gasto.

## Usuarios

- Dueño / administrador (roles de gestión): crea, pausa y borra programaciones.
- Vendedor (roles CRM): las ve y abre sus resultados.

## Alcance

- Incluye: programaciones con el mismo perfil que una búsqueda (servicios,
  cliente ideal, zona, canales, fuente, indicaciones), intervalo, tope de gasto
  opcional, pausa, "ejecutar ahora", historial resumido (ejecuciones,
  encontrados, costo acumulado, último error) y pestaña "Programadas".
- **Fuera de alcance:** hora exacta del día o expresiones cron; contactar
  automáticamente a los prospectos; avisos por correo de cada ejecución.

## Requisitos (EARS)

- **R1** — Cuando llega la hora de una programación activa, el sistema debe
  crear una búsqueda con su perfil y dejar la siguiente ejecución a
  `ahora + intervalo`.
- **R2** — Si la búsqueda anterior de la programación sigue en curso, entonces
  el sistema no debe lanzar otra.
- **R3** — Cuando una búsqueda programada termina, el sistema debe sumar a la
  programación los encontrados y el costo.
- **R4** — Si el costo acumulado alcanza el tope, o fallan 3 ejecuciones
  seguidas, entonces el sistema debe pausar la programación y guardar el motivo.
- **R5** — Cuando el usuario pulsa "Ejecutar ahora", el sistema debe lanzar la
  búsqueda sin esperar al intervalo.
- **R6** — El intervalo debe estar entre 1 hora y 12 semanas.
- **R7** (seguridad) — Crear, editar, pausar, ejecutar y borrar exige rol de
  gestión; todo filtrado por el `tenantId` del JWT; máximo 10 programaciones
  por empresa.
- **R8** (concurrencia) — Dos instancias del servidor no deben lanzar la misma
  ejecución (reclamo atómico en Mongo).
- **R9** — Los prospectos ya guardados de la empresa no se repiten entre
  ejecuciones.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R6 | Dado un intervalo de 30 minutos o de 13 semanas, cuando se valida, entonces se rechaza | unitaria `prospecting-schedules.service.spec.ts` |
| C2 | R1, R8 | Dada una programación vencida, cuando corre el worker, entonces crea una búsqueda con `scheduleId` y mueve `nextRunAt` | unitaria |
| C3 | R2 | Dada una programación con búsqueda en curso, cuando corre el worker, entonces no crea otra | unitaria |
| C4 | R4 | Dado un tope alcanzado, cuando corre el worker, entonces la pausa con motivo | unitaria |
| C5 | R4 | Dadas 3 fallas seguidas, cuando se registra la tercera, entonces queda pausada | unitaria |
| C6 | R3 | Dada una búsqueda programada que termina, cuando se registra, entonces suben `totalFound` y `totalCostUsd` y se reinician las fallas | unitaria |
| C7 | R7 | Dado un rol sin gestión, cuando crea una programación, entonces 403; dado el máximo, entonces 400 | unitaria del controlador y del servicio |
| C8 | R5 | Dado "Ejecutar ahora", cuando se llama, entonces se crea la búsqueda | unitaria |
| C9 | R1 | En la pantalla, la pestaña "Programadas" lista, crea, pausa, ejecuta y borra | prueba de componente + manual en producción |
| C10 | R9 | Dada una empresa ya guardada, cuando la devuelve otra ejecución, entonces no se duplica | cubierto por la deduplicación existente (`runSearch`) + unitaria existente |

## Supuestos y decisiones por defecto

- La primera ejecución sale al crear la programación.
- El tope de gasto es opcional y sobre el total acumulado (US$).
- Las búsquedas programadas aparecen también en la pestaña "Búsquedas".

## Preguntas abiertas

- Ninguna.
