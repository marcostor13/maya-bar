# HU97 — Respuestas del agente IA con formato y botones nativos de WhatsApp · Cierre

- **Cerrada:** 2026-12-03
- **Estado:** Terminada con pendientes del usuario
- **Verificación (spec-verifier):** no ejecutado (el hook de context-mode bloquea su lanzamiento); verificación manual con pruebas y simulación
- **Commits:** ver `git log` (HU97)

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Opciones aparte + reglas de WhatsApp en el prompt | CUMPLE | `ai-agents.service.spec.ts` "HU97 C1" |
| C2 | Otros canales: lista numerada, sin reglas | CUMPLE | "HU97 C2" |
| C3 | Tablas, negrita, títulos y viñetas a formato WhatsApp | CUMPLE | "HU97 C3" |
| C4 | ≤3 opciones cortas → botones | CUMPLE | `whatsapp.service.spec.ts` "HU97 C4" |
| C5 | >3 o largas → lista con títulos ≤24 | CUMPLE | "HU97 C5" |
| C6 | Texto >1024 aparte | CUMPLE | "HU97 C6" |
| C7 | Fecha de hoy en el prompt | CUMPLE | "HU97 C7" |
| C8 | Bandeja e historial con las opciones | CUMPLE (sin prueba automática) | `inbox.ts` `.msg-options`; `conversations.service.ts` `buildAiHistory` |
| C9 | Prompt de Katherin en producción con versión anterior guardada | CUMPLE | `agentpromptversions` del agente 6afe592b3e0e63a199f4dd26 |

## Qué se implementó

- Plataforma (todos los agentes): reglas de formato de WhatsApp, botones de respuesta y listas nativas con la marca `[[OPCIONES: …]]`, limpieza de tablas Markdown y fecha de hoy en el prompt.
- Factor Élite Academy (agente Katherin): prompt reescrito completo — identidad, estilo de WhatsApp, flujo de 8 pasos con botones, productos, temarios, recomendación, pagos, ficha, objeciones, casos especiales y límites. Las notas "[CONFIRMAR]" pasaron a reglas seguras ("lo consulto con la academia").

## Lo que tiene que hacer el usuario

- Confirmar con la academia los datos de pago y RUC (se tomaron de respuestas que daba el prompt anterior; no había otra fuente).
- Activar la derivación a una persona (número de la asesora) para que "lo consulto con la academia" llegue a alguien.
- Subir los afiches como archivos del agente para que pueda enviarlos.
- Después del 15-dic, el agente cotiza solo precio regular (usa la fecha de hoy); si la academia extiende la preventa, editar el prompt.

## Pruebas

- `backend: npm run build` → OK; `npm test` → 159 suites, 1864 pruebas OK (+ C7 después: ai-agents 66/66).
- `frontend: npx ng test frontend --watch=false` → 135 archivos OK; `npm run build` → OK.
- Simulación del prompt nuevo con DeepSeek (deepseek-v4-flash), 13 turnos: flujo feliz y casos reales que fallaban (✖, "solo tengo 100", "empecemos de cero", multiplicar).

## Pendientes, riesgos y notas

- El envío de botones por Cloud API no tiene prueba e2e; se verifica con un chat real.
- Una reacción de WhatsApp llega como texto (el emoji) y el agente la contesta; el prompt nuevo lo maneja, la plataforma no la filtra.
