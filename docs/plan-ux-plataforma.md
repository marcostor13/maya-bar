# Plan de mejora UX/UI y accesibilidad de Maya CRM

Fecha: 2026-12-28 · Punto de partida: HU138 (Conversaciones), ya implementada.

## Objetivo

Que cualquier persona del equipo encuentre lo que necesita sin buscarlo, en
computadora o en celular, con teclado o con lector de pantalla.

**Meta medible:** 0 fallos de axe (WCAG 2.2 A y AA) en todas las páginas, ningún
control cortado y las tareas diarias a un clic del menú.

## Qué se midió

Se recorrieron 29 páginas del CRM con datos de ejemplo, a 1440 × 900 y 390 × 844,
con axe-core 4.10, y se revisó el código. No se midieron las páginas de
superadmin, las de impulsador, las públicas ni los formularios abiertos. axe
detecta solo una parte de los problemas: falta probar con un lector de pantalla
real y con usuarios.

| Hallazgo | Dato |
|---|---|
| Mediciones con algún fallo de axe | 28 de 58 al empezar; 15 de 58 tras corregir el contraste del menú en HU138 |
| El menú tiene demasiadas opciones | 24 para un administrador; «Conversaciones» es la 19 y no se ve sin desplazarse a 900 px de alto |
| Configuración es una sola página larguísima | 8.042 px en escritorio y 11.421 px en móvil, 108 controles, 8 botones sin nombre |
| Dashboard muy largo | 3.948 px en escritorio y 7.264 px en móvil |
| Clientes: filtros sin agrupar | 3 filas de botones antes de la tabla; en móvil la lista queda bajo la primera pantalla |
| Campos sin etiqueta accesible | Clientes 6, Configuración 10, Seguimiento 2; 451 `<label>` sin `for` en el código (algunas envuelven su campo y están bien) |
| Diálogos que no retienen ni devuelven el foco | 42 archivos aún sin la directiva nueva |
| Dos `<h1>` por página | todas |
| Colores escritos a mano | 551 apariciones, 62 en el diseñador de invitaciones (parte es contenido legítimo) |
| Barras de consumo sin nombre | 7 en «Mi plan» |

## Principios

1. **Una acción, un sitio.** Nada repetido en cabecera, menú y diálogo.
2. **Lo diario primero.** Lo de una vez al mes va detrás de un clic.
3. **Mismo patrón en todas partes:** cabecera, búsqueda + botón «Filtros», lista y detalle al lado (pantalla completa en móvil).
4. **Accesible por construcción:** los componentes compartidos ya lo traen resuelto.

## Fases

El orden es por impacto diario entre esfuerzo. Cada historia sale por separado.

| Orden | HU | Qué cambia | Esfuerzo | Depende de |
|---|---|---|---|---|
| 1 | HU139 — Menú simple | De 24 opciones a 7 grupos; Conversaciones arriba; buscador global (Ctrl + K) | Medio | — |
| 2 | HU140 — Piezas compartidas accesibles | Diálogo, cabecera de página, barra de filtros, estado vacío y campo; los 42 archivos con diálogos migrados | Medio | — |
| 3 | HU141 — Clientes | Filtros en un panel y ficha al lado de la lista | Medio | HU140 |
| 4 | HU142 — Configuración por secciones | Menú lateral y una sección por pantalla, con su enlace | Medio | HU140 |
| 5 | HU143 — Seguimiento | Embudo usable en móvil y con teclado | Medio | HU140 |
| 6 | HU144 — Dashboard y reportes | Primero «qué atender hoy»; el resto en pestañas | Medio | HU140 |
| 7 | HU145 — Campañas, plantillas y agentes | Un solo lugar para plantillas; editores con pasos claros | Grande | HU139, HU140 |
| 8 | HU146 — Control automático | axe y «nada cortado» en cada cambio (CI) | Pequeño | HU140 |

HU146 se puede adelantar: evita que lo ya corregido vuelva a romperse.

## Cómo se comprueba

- axe en las páginas tocadas, a 1440 y 390 px, antes y después.
- e2e del flujo principal de cada página, en escritorio y móvil.
- Prueba con NVDA y VoiceOver al cerrar HU140, HU141 y HU143.
- Cinco tareas cronometradas con usuarios reales antes de HU139 y al terminar HU144: responder un chat, encontrar un cliente, crear una oportunidad, programar una campaña y conectar un canal.

## Decisión que te toca

Agrupar el menú (HU139) cambia dónde está cada cosa para clientes que ya lo usan.
Recomendación: hacerlo de una vez, conservando los enlaces y con un aviso la
primera semana, en vez de mantener dos menús.
