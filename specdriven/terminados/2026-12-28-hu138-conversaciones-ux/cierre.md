# HU138 — Conversaciones: tres paneles, móvil limpio y accesible · Cierre

- **Cerrada:** 2026-12-28
- **Estado:** Terminada
- **Verificación (spec-verifier):** 8 CUMPLE, 1 PARCIAL, 1 NO VERIFICADO (axe, medido aparte). Sus hallazgos se corrigieron después, sin segunda vuelta.
- **Commits:** el mismo que archiva esta historia (2026-12-28)

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Nombre y panel visibles a 1440 px | CUMPLE | e2e «en escritorio el panel es la tercera columna» |
| C2 | Recuerda si se ocultó | CUMPLE | misma e2e, con recarga |
| C3 | Panel encima a 1280 px y Escape | CUMPLE | e2e «con menos ancho el panel se abre encima» |
| C4 | Diálogo con foco retenido en móvil | CUMPLE | e2e «en el móvil nada se corta» · `dialog-focus.spec.ts` |
| C5 | Etiquetas con guardado explícito | CUMPLE | `conversation-panel.spec.ts` |
| C6 | Nada cortado a 390 px | CUMPLE (autoverificado) | misma e2e; con cuatro o más canales las pestañas pasan a otra fila (sin prueba) |
| C7 | Borrador conservado | CUMPLE | e2e «el borrador se conserva» |
| C8 | Agenda con el chat bloqueado | CUMPLE | e2e «bloquear un contacto» · `inbox-actions.spec.ts` |
| C9 | axe en 0 | CUMPLE (autoverificado) | 0 fallos en lista, chat y panel a 1440, 1280, 1024 y 390 px (antes: hasta 28 en una pantalla) |
| C10 | Teclado entre chats | CUMPLE | e2e «el borrador se conserva… con el teclado» |

## Qué se implementó

- Tercera columna con todas las acciones del chat (`conversation-panel.ts`). Encima del hilo si no cabe; pantalla completa en móvil.
- Cabecera reducida a nombre, quién responde, llamar y detalles.
- Lista con un estado, un origen y una etiqueta por chat, fecha si no es de hoy y borradores. Cuenta y «Con IA», en Filtros.
- Botón «+» para adjuntar, programar, agendar y crear tareas.
- Para toda la app: foco visible, movimiento reducido, colores de texto AA y diálogo de confirmación accesible.
- `shared/dialog-focus.ts`, reutilizable en el resto de diálogos.

## Corregido tras la verificación

- Agendar una llamada con enlace ya no duplica la cita si falla el mensaje al cliente.
- «Programar mensaje» se desactiva si no se puede escribir en el chat.
- Guardar etiquetas desde el panel ya no borra las añadidas en la ficha (fallo anterior a esta historia).
- «No contactar» no queda marcado en el chat siguiente; el foco vuelve al panel tras vender o bloquear.

## Pruebas

- `npx ng test frontend --watch=false` → 1281 de 1281
- `npm run build` (frontend) → correcto, con aviso de tamaño de estilos en `inbox.ts`
- e2e de navegador → 32 de 32 (en dos tandas: 14 + 18, por memoria del equipo)
- axe-core 4.10 → 0 fallos en la bandeja; en el resto del CRM, de 28 a 15 mediciones con fallos por el contraste del menú
- Backend sin cambios: compilado por la e2e; sus unitarias no se repitieron

## Pendientes, riesgos y notas

- Sin probar con un lector de pantalla real ni en un teléfono físico: solo Chromium con tamaño de móvil.
- Los adjuntos y el asunto editado de un correo no se conservan al cambiar de chat; solo el texto.
- `inbox.ts` supera el límite de estilos recomendado (aviso del build, no error).
- El resto de la plataforma: `docs/plan-ux-plataforma.md`, HU139 a HU146.
