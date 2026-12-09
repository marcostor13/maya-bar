# HU107 — Costo de cada búsqueda e informe de prospección · Especificación

Historia: `backlog/hu107-costo-prospeccion.md` · Fecha: 2026-12-09 · Estado: aprobada

## Objetivo

Mostrar el costo estimado en US$ de cada búsqueda y de cada informe
(investigación y material) de prospección, desglosado por IA y fuentes.

## Usuarios

- Dueño / administrador: controla el gasto.

## Alcance

- Incluye: contador por ejecución (llamadas y tokens de IA, llamadas a Google
  Places, Serper, Hunter, OpenStreetMap y páginas web leídas), costo estimado,
  acumulado en la búsqueda si se relanza, visible en tarjetas, detalle y ficha.
- **Fuera de alcance:** facturar ese costo; leer el gasto real de las consolas
  de Google o del proveedor de IA; cambiar los créditos de IA (HU43).

## Requisitos (EARS)

- **R1** — Cuando una búsqueda termina (bien o mal), el sistema debe sumar a
  `cost` las llamadas hechas y su costo estimado.
- **R2** — Cuando termina una investigación o un material, el sistema debe
  guardar su costo en `research.cost` / `material.cost`.
- **R3** — El costo de IA se calcula con los tokens reales de la respuesta y la
  tarifa del modelo (`ai-cost.ts`), también con API key propia.
- **R4** — OpenStreetMap y la lectura de webs cuestan US$ 0 y se cuentan.
- **R5** — La interfaz debe mostrar el total y el desglose, con la palabra
  "estimado".
- **R6** (privacidad) — El costo solo lo ve quien ya puede ver la búsqueda.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1, R3, R4 | Dado un contador con 2 llamadas de IA, 3 de Places, 1 de OSM, cuando se pide el resumen, entonces el total es la suma de tarifas y OSM vale 0 | unitaria `prospecting-cost.spec.ts` |
| C2 | R3 | Dada una llamada a la IA con `onUsage`, cuando responde, entonces el llamador recibe proveedor, modelo y tokens | unitaria `ai.service.spec.ts` |
| C3 | R1 | Dada una búsqueda que corre, cuando termina, entonces se guarda `cost` con `$inc` | unitaria `prospecting-research.service.spec.ts` |
| C4 | R1 | Dada una búsqueda que falla, cuando lanza el error, entonces el costo gastado igual se guarda | unitaria `prospecting-research.service.spec.ts` |
| C5 | R2 | Dada una investigación, cuando termina, entonces `research.cost` queda guardado | unitaria `prospecting-research.service.spec.ts` |
| C6 | R5 | En la tarjeta y el detalle de la búsqueda aparece "Costo estimado" con el desglose | prueba de componente + manual |

## Supuestos y decisiones por defecto

- Tarifas estimadas (revisables en `prospecting-cost.ts`): Google Places Text
  Search US$ 0.040, Place Details US$ 0.025, Serper US$ 0.001 por llamada;
  Hunter se cuenta sin precio (va por plan). PageSpeed, OSM y webs: US$ 0.
- Se muestra en US$ porque así cobran los proveedores.

## Preguntas abiertas

- Ninguna.
