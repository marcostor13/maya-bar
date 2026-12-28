# HU142 — Configuración por secciones · Especificación

Historia: `backlog/hu142-configuracion-por-secciones.md` · Fecha: 2026-12-28 · Estado: aprobada («comienza y ejecuta todo»)

## Objetivo

Llegar al ajuste que se busca sin recorrer una página de 8.000 px.

## Alcance

- Incluye: lista de secciones con buscador, una ruta por sección, estado de cada canal y aviso de cambios sin guardar.
- **Fuera de alcance:** cambiar qué se puede configurar o los permisos.

## Requisitos (EARS)

- **R1** — Cada sección debe tener su ruta `/settings/<sección>` y pedir solo sus datos.
- **R2** — Si se abre un enlace antiguo, entonces el sistema debe llevar a la sección que le corresponde.
- **R3** — El sistema debe agrupar las secciones en cinco grupos y filtrarlas al escribir.
- **R4** — Mientras se está en la lista, cada canal debe indicar si está conectado.
- **R5** — Si se intenta salir con cambios sin guardar, entonces el sistema debe preguntar.

## Criterios de aceptación

| # | Req. | Criterio | Cómo se verifica |
|---|---|---|---|
| C1 | R1, R2 | Cada sección tiene su ruta, carga lo suyo y los enlaces antiguos siguen funcionando | unitaria |
| C2 | R3 | Cinco grupos con buscador | unitaria |
| C3 | R4 | Cada canal muestra si está conectado antes de entrar | unitaria |
| C4 | R1 | En móvil, lista de secciones y cada una a pantalla completa | unitaria |
| C5 | R5 | Pregunta antes de perder cambios; axe en 0 en todas las secciones | unitaria + e2e (HU146) |

## Supuestos

- La regla de aviso aplica a las secciones con formulario propio (marca, SMS, correos masivos, chat web y claves).

## Preguntas abiertas

- ninguna
