# HU145 — Campañas, plantillas y agentes más claros

## Historia

**Como** responsable de marketing, **quiero** crear una campaña de principio a fin en un solo recorrido, **para** no saltar entre secciones.

## Contexto

Las plantillas están en tres opciones del menú (correo, texto y WhatsApp). `campaign-editor.ts` y `ai-agents.ts` superan las 1.300 líneas.

## Criterios de aceptación (borrador)

- C1: una sola página de Plantillas con filtro por canal.
- C2: el editor de campañas muestra los pasos, guarda el borrador y permite crear la plantilla sin salir.
- C3: antes de enviar se ve a cuántas personas llega, el costo estimado y una vista previa.
- C4: el agente IA se configura por secciones, con prueba en vivo al lado.
- C5: los recorridos se completan con teclado. axe en 0.
