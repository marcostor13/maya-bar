# HU149 — Editar las instrucciones del agente por secciones · Especificación

Fecha: 2026-12-30 · Estado: pedida por el usuario

## Objetivo

El prompt se editaba en una caja de 7 líneas dentro de «General», con textos de
más de 12.000 caracteres y marcas técnicas. Cambiar un precio exigía buscarlo a
ojo y era fácil romper algo.

## Alcance

- Incluye: pestaña «Instrucciones» con secciones, búsqueda, orden, archivos y
  botones, y la vista de texto completo.
- **Fuera de alcance:** cambiar cómo se guarda o se envía el prompt, el
  generador de agentes, comparar versiones.

## Requisitos (EARS)

- **R1** — El editor debe partir el prompt por sus títulos y guardar un texto
  idéntico salvo en lo que la persona cambió.
- **R2** — Debe permitir buscar, añadir, renombrar, mover y eliminar secciones;
  eliminar pide confirmación.
- **R3** — Debe insertar archivos por su nombre y avisar de los que no existen.
- **R4** — Debe ofrecer el texto completo y pasar de una vista a otra sin perder
  cambios.
- **R5** — Accesibilidad: WCAG 2.2 AA, manejable solo con teclado, foco
  conservado y cambios anunciados; usable a 390 px.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | Separar y unir devuelve el mismo texto; editar una sección solo cambia esa | unitaria y navegador |
| C2 | R2 | Buscar sin tildes, añadir, mover y eliminar con confirmación | unitaria |
| C3 | R3 | El archivo entra donde está el cursor; se avisa del que no existe | unitaria |
| C4 | R4 | Lo escrito en texto completo aparece en las secciones | unitaria |
| C5 | R5 | Sin problemas de axe ni controles cortados a 1440 y 390 px, con todo abierto | e2e `a11y` |
| C6 | R5 | Tras mover, añadir o eliminar, el foco va a un lugar lógico | unitaria |

## Supuestos y decisiones por defecto

- Un título es una línea que empieza con `#`. Se corta por el nivel más alto que
  se repite; los subtítulos quedan dentro de su sección.
- Un prompt sin títulos se ve como una sola sección abierta.
- Los saltos de línea de Windows se guardan como saltos normales al editar.
- Editar abre primero «General», como antes.

## Preguntas abiertas

- Ninguna.
