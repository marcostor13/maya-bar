# HU145 — Campañas, plantillas y agentes más claros · Cierre

- **Cerrada:** 2026-12-28
- **Estado:** Terminada
- **Verificación (spec-verifier):** una vuelta, solo por lectura. «Autoverificado»: el verificador lo dejó incumplido, parcial o sin verificar; se corrigió o se ejecutó después, sin segunda vuelta.
- **Commits:** el mismo que archiva esta historia

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Una entrada de menú y un filtro por canal | CUMPLE | `nav-model.spec.ts`, `template-channels.spec.ts` |
| C2 | Pasos, borrador a medias y crear plantilla sin salir (correo, texto y WhatsApp) | CUMPLE | `campaign-editor.spec.ts`; alta de plantilla de WhatsApp, por lectura |
| C3 | Personas, costo y vista previa antes de enviar; no deja enviar incompleta | CUMPLE (autoverificado) | `campaign-editor.spec.ts` · `campaigns.service.spec.ts` |
| C4 | Agente por secciones con prueba al lado | CUMPLE | `agent-playground.spec.ts`, `ai-agents.spec.ts` |
| C5 | Se completa con teclado; axe en 0 | CUMPLE (autoverificado) | e2e `a11y`: correo, WhatsApp y SMS en sus 4 pasos, y todas las secciones del agente |

## Qué se implementó

- Una entrada «Plantillas» con filtro por canal.
- Campaña en cuatro pasos, con revisión de personas, costo y vista previa.
- Crear plantillas sin salir de la campaña.
- Costo de WhatsApp por país y categoría.
- Chat de prueba junto a la configuración del agente.

## Corregido tras la verificación

- «Por listas» o «Por etiquetas» sin elegir nada enviaba a todos los clientes (fallo anterior a esta historia). Ahora lo rechazan el editor y el servidor.
- No se envía sin saber a cuántas personas llega ni con una plantilla que Meta no aprobó.
- Quitar la imagen de un borrador ahora la quita de verdad.
- Elegir listas y subir archivos funciona con el teclado.

## Pruebas

Comunes a HU139–HU146, 2026-12-28:

- Unitarias del backend: 2298 de 2298 · del frontend: 1322 de 1323; la restante (`events.spec.ts`, sin relación) agotó una espera y pasa sola
- e2e de API: 406 de 406. En 3 de las 4 partes el comando terminó con error al apagar la Mongo de pruebas, no por una prueba
- e2e de navegador: 35 de 35, en dos tandas
- `npm run build` de ambos: correcto

## Pendientes, riesgos y notas

- Cambio para integraciones: una campaña creada por API sin `targeting` queda «por etiquetas» y ya no se envía hasta elegir a quién.
- SMS y correo muestran cantidades, no importe: la tarifa es del proveedor de cada empresa.
- La prueba del agente usa la versión guardada; avisa si hay cambios sin guardar.
- Sin probar con un lector de pantalla real ni en un teléfono físico.
