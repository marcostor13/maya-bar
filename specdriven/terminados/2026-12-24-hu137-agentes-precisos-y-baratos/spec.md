# HU137 — Agentes más precisos y más baratos · Especificación

Historia: `backlog/hu137-agentes-precisos-y-baratos.md` · Fecha: 2026-12-24 · Estado: aprobada

## Objetivo

Menos datos falsos y menos costo por respuesta en todos los agentes, sin que la empresa configure nada.

## Requisitos (EARS)

- **R1** — Cuando el agente usa Claude y llega un mensaje, un modelo rápido debe clasificarlo (sencillo o delicado) y decir qué productos buscar.
- **R2** — Cuando hay productos que buscar, el sistema debe buscarlos antes de llamar al modelo y entregarle los resultados.
- **R3** — Cuando el mensaje es sencillo y la búsqueda no deja dudas, debe responder el modelo rápido; en cualquier otro caso, el modelo elegido por la empresa.
- **R4** — Si la clasificación o el modelo rápido fallan, entonces debe responder el modelo elegido, sin que el cliente lo note.
- **R5** — Cuando la respuesta trae un enlace (todos los agentes) o un precio (agentes con tienda) sin respaldo, el sistema debe pedir una corrección y, si persiste, quitar esa línea.
- **R6** — El agente debe conocer la fecha y la hora; `{{FECHA_HORA…}}` en el prompt no debe llegar al modelo sin resolver.
- **R7** — Las instrucciones fijas deben guardarse en la caché de Claude 1 hora.
- **R8** — Los cambios recientes de la tienda deben entrar en la copia cada 15 minutos, además de la lectura completa de 6 horas.
- **R9** — El consumo debe registrar los tokens de caché y su costo; la clasificación no descuenta créditos.
- **R10** — La empresa debe poder apagar el modelo rápido en cada agente.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1, R3 | Dado un mensaje sencillo, entonces la respuesta se pide al modelo rápido | unitaria |
| C2 | R3 | Dado un mensaje delicado o un producto sin coincidencia exacta, entonces responde el modelo elegido | unitaria |
| C3 | R2 | Dados dos productos, entonces se buscan los dos y van en el prompt | unitaria |
| C4 | R4 | Dado un fallo del clasificador o del modelo rápido, entonces responde el elegido | unitaria |
| C5 | R5 | Dado un precio inventado, entonces se corrige; si persiste, la línea no se envía | unitaria |
| C6 | R5 | Dado un total que es suma o múltiplo de precios reales, entonces no se marca | unitaria |
| C7 | R6 | Dado un prompt con `{{FECHA_HORA_LIMA}}`, entonces no llega al modelo y sí la hora | unitaria |
| C8 | R7, R9 | Dada una llamada a Claude, entonces lo fijo lleva `ttl: 1h` y se registran los tokens de caché | unitaria |
| C9 | R8 | Dado un producto nuevo o cambiado, entonces aparece sin releer todo el catálogo | unitaria |
| C10 | R10 | Dado el interruptor apagado, entonces siempre responde el modelo elegido | unitaria |
| C11 | R1–R5 | Dadas 20 preguntas reales de farmacia, entonces ninguna respuesta trae precio o enlace sin respaldo | prueba con modelos reales |

## Supuestos y decisiones por defecto

- Encendido por defecto, también en los agentes existentes. Solo con Claude: el modelo pequeño de OpenAI probado inventó una equivalencia. En los demás proveedores se busca antes solo si el mensaje coincide exactamente.
- El control no detecta afirmaciones falsas sin precio ni enlace (p. ej. llamar equivalente a otro medicamento): eso se cubre con instrucciones y con el modelo elegido cuando no hay coincidencia exacta.

## Fuera de alcance

- Responses API de OpenAI (GPT-6), búsqueda semántica.
