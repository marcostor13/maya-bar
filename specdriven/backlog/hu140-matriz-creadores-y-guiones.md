# HU140 — Matriz de creadores y guiones

## Historia

**Como** dueño de Maya CRM (superadmin),
**quiero** entender qué hace funcionar los videos de 2 o 3 creadores de referencia y recibir guiones propios,
**para** grabar videos con más opciones de funcionar.

## Contexto

Plan, decisiones, costos y riesgos: `docs/plan-fabrica-contenido.md`. Se construye sobre el piloto automático de
HU130 (`backend/src/content-autopilot`, panel `/admin/contenido`). Depende de: HU139.

## Criterios de aceptación (borrador)

- C1: lista de 2 o 3 creadores de referencia, editable.
- C2: por video: vistas frente a la mediana del creador, gancho, formato, duración, estructura y cierre.
- C3: Claude resume los patrones de los que superan su mediana; con pocos videos lo dice.
- C4: guion de 30 a 60 s por idea: gancho, desarrollo, cierre y qué mostrar en pantalla.
- C5: se imita la estructura, nunca las frases (`similarity()` contra las transcripciones) y pasa las reglas de `quality.ts`.
