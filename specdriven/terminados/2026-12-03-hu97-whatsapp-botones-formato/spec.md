# HU97 — Spec

## Problema (evidencia: 78 mensajes reales de Factor Élite Academy)
- El agente pegaba tablas Markdown (`| a | b |`, `|---|`) que WhatsApp muestra crudas.
- Hacía 2–3 preguntas por mensaje y opciones numeradas que el padre tenía que escribir.
- Decía "solo puedo enviar texto" y no conocía la fecha: no podía saber si la preventa (hasta el 15-dic) seguía vigente.
- El prompt guardado era solo un bloque de reemplazo de la sección 3.1, con notas internas "[CONFIRMAR]": faltaban identidad, tono, flujo, pagos y ficha.

## Criterios de aceptación
- C1: En WhatsApp, la marca `[[OPCIONES: a | b | c]]` sale del texto y viaja como opciones; el prompt lleva reglas de formato de WhatsApp.
- C2: En otros canales (Instagram, Messenger, web, playground) las opciones van como lista numerada y no se añaden las reglas de WhatsApp (salvo el playground, que sí las recibe para probar).
- C3: Tablas Markdown, `**negrita**`, títulos `#` y viñetas `-` se convierten a formato de WhatsApp.
- C4: Hasta 3 opciones de ≤20 caracteres se envían como botones de respuesta (Cloud API `interactive.button`).
- C5: Más de 3, o más largas, se envían como lista (`interactive.list`, títulos ≤24, descripción con el texto completo).
- C6: Si el texto supera 1024 caracteres, se manda aparte y los botones van con un cuerpo corto.
- C7: El prompt de todo agente incluye la fecha de hoy en su zona horaria.
- C8: La bandeja muestra las opciones que envió el agente; el historial de la IA las incluye.
- C9: Nuevo prompt de Katherin (Factor Élite) aplicado en producción, con la versión anterior guardada en el historial.
