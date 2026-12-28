# HU142 — Configuración por secciones · Cierre

- **Cerrada:** 2026-12-28
- **Estado:** Terminada
- **Verificación (spec-verifier):** una vuelta, solo por lectura. «Autoverificado»: el verificador lo dejó incumplido, parcial o sin verificar; se corrigió o se ejecutó después, sin segunda vuelta.
- **Commits:** el mismo que archiva esta historia

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Cada sección tiene su ruta, carga lo suyo y los enlaces antiguos siguen funcionando | CUMPLE | `settings.spec.ts` |
| C2 | Cinco grupos con buscador | CUMPLE | `settings.spec.ts` |
| C3 | Cada canal muestra si está conectado antes de entrar | CUMPLE (autoverificado) | `settings.spec.ts`; correo con error, por lectura (`channel-states.ts`) |
| C4 | En móvil, lista de secciones y cada una a pantalla completa | CUMPLE | por lectura (`settings.ts`) y e2e `a11y` a 390 px; sin prueba unitaria propia |
| C5 | Pregunta antes de perder cambios; axe en 0 en todas las secciones | CUMPLE (autoverificado) | `settings.spec.ts` · e2e `a11y` |

## Qué se implementó

- Cada sección con su enlace, en cinco grupos con buscador.
- Estado de cada canal antes de entrar.
- Aviso al salir con cambios sin guardar.

## Corregido tras la verificación

- Un buzón con error figuraba como «Conectado»; ahora dice «Reconectar».
- Con la sesión caducada ya no se queda atrapado en la página.
- Tienda online también avisa de claves sin guardar.

## Pruebas

Comunes a HU139–HU146, 2026-12-28:

- Unitarias del backend: 2298 de 2298 · del frontend: 1322 de 1323; la restante (`events.spec.ts`, sin relación) agotó una espera y pasa sola
- e2e de API: 406 de 406. En 3 de las 4 partes el comando terminó con error al apagar la Mongo de pruebas, no por una prueba
- e2e de navegador: 35 de 35, en dos tandas
- `npm run build` de ambos: correcto

## Pendientes, riesgos y notas

- Sin probar con un lector de pantalla real ni en un teléfono físico.
