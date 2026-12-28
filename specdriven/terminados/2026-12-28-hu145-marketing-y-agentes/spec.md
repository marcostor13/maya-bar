# HU145 — Campañas, plantillas y agentes más claros · Especificación

Historia: `backlog/hu145-marketing-y-agentes.md` · Fecha: 2026-12-28 · Estado: aprobada («comienza y ejecuta todo»)

## Objetivo

Crear una campaña de principio a fin en un solo recorrido.

## Alcance

- Incluye: página de Plantillas con filtro por canal, editor de campañas en cuatro pasos y prueba en vivo del agente junto a su configuración.
- **Fuera de alcance:** cambiar el motor de envío; probar un agente con cambios sin guardar.

## Requisitos (EARS)

- **R1** — El sistema debe tener una sola entrada «Plantillas» con filtro por canal; las rutas anteriores siguen funcionando.
- **R2** — El editor debe mostrar los pasos Canal, Mensaje, Personas y Revisar, y permitir ir a cualquiera.
- **R3** — Cuando se pulsa «Guardar borrador», el sistema debe guardar aunque falten datos, si hay nombre.
- **R4** — Cuando falta una plantilla, el sistema debe permitir crearla sin salir de la campaña.
- **R5** — Antes de enviar, el sistema debe mostrar a cuántas personas llega, el costo estimado y el mensaje.
- **R6** — Si falta algo para enviar, entonces el sistema debe decir qué es y llevar al paso; el servidor también lo rechaza.
- **R7** — Cuando se edita un agente, el sistema debe ofrecer su chat de prueba al lado y avisar si hay cambios sin guardar.

## Criterios de aceptación

| # | Req. | Criterio | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | Una entrada de menú y un filtro por canal | unitaria |
| C2 | R2, R3, R4 | Pasos, borrador a medias y crear plantilla sin salir (correo, texto y WhatsApp) | unitaria |
| C3 | R5, R6 | Personas, costo y vista previa antes de enviar; no deja enviar incompleta | unitaria (frontend y backend) |
| C4 | R7 | Agente por secciones con prueba al lado | unitaria |
| C5 | R2, R7 | Se completa con teclado; axe en 0 | e2e (HU146) |

## Supuestos

- El costo de WhatsApp usa la tarifa de Meta por país y categoría que ya usa el Dashboard, en lugar del precio fijo anterior.
- En SMS y correo se muestra la cantidad: el precio lo fija el proveedor de cada empresa.
- Una plantilla de WhatsApp recién creada debe aprobarla Meta: se puede guardar el borrador y se avisa.

## Preguntas abiertas

- ninguna
