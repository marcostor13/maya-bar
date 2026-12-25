# Plan: fábrica de contenido con Claude (2026-12-25)

Origen: reel de Soy Enrique Rocha, «Sistema de creación de contenido con Claude»
(https://www.facebook.com/reel/1485769886397287, 71 s). Propone cinco piezas:

| # | Pieza del reel | Qué hace |
|---|---|---|
| 1 | `last30days` + Apify | Lee qué comenta la gente sobre tu tema en redes → ideas |
| 2 | Matriz de Viralidad + Apify | Analiza 2 o 3 creadores, saca el patrón de sus videos que superan su mediana → guiones |
| 3 | Video Editor Architect (Remotion + Whisper) | Edita el video que grabas: quita silencios, corta, subtitula, aplica tu estilo |
| 4 | Zernio | Programa y publica en todas las redes desde Claude |
| 5 | Zernio + memoria de Claude | Trae métricas, separa lo que funcionó y guarda lo aprendido para la vuelta siguiente |

## Qué ya existe (HU130, `backend/src/content-autopilot`)

| Pieza | Estado | Falta |
|---|---|---|
| 1. Ideas | Parcial: `planWeek` usa pilares, Search Console y temas previos | Señales de redes |
| 2. Guiones | No: se derivan textos y láminas, no guiones hablados | Matriz y guion |
| 3. Edición | No: `storyVideo` solo encadena láminas, sin voz | Todo el flujo de video grabado |
| 4. Publicación | Construida para 5 redes; al cerrar HU130 no se había probado contra las API reales | Prueba real y aprobaciones |
| 5. Aprendizaje | Parcial: `ranking()` compara pilares; sin métricas de TikTok, y en Instagram solo likes y comentarios | Aprender por gancho y formato |

## Decisiones propuestas

- **Dentro de Maya CRM, en el piloto automático**, solo para el superadmin. Ofrecerlo a los clientes sería otra etapa.
- **Reimplementar las piezas 2 y 3**, no instalar los repositorios del reel: son agentes de escritorio para Claude Code y aquí debe correr en el servidor. Su código no se revisó.
- **ffmpeg antes que Remotion**: ya está en la imagen del backend y cubre cortes, subtítulos y rótulos. Remotion solo si hacen falta animaciones como las del reel.
- **Zernio solo como puente** para las redes que sigan sin aprobación. Los publicadores propios siguen siendo el camino principal.
- **Siempre con revisión humana** en los videos con tu cara. Nada de publicación automática en esta etapa.

## Historias

### Fase 0 — Encender lo que ya hay

**HU138 — Publicación real verificada**
- C1 [usuario]: `CLAUDE_API_KEY` de producción válida (dio 401 desde el 15/12; confirmar si ya se cambió).
- C2: una pieza publicada de verdad en cada red conectada, con su enlace en el panel.
- C3: cada red pendiente muestra qué aprobación le falta.
- C4 (opcional): publicador `zernio` elegible por red, con la clave cifrada como las demás.

### Fase 1 — Ideas y guiones

**HU139 — Radar de ideas**
- C1: colección `content_signals`: red, enlace, texto, métricas, fecha y tema.
- C2: corrida semanal, antes del plan del domingo, con Apify y temas configurables en el panel.
- C3: Claude agrupa los comentarios en preguntas, quejas y deseos; cada idea enlaza a sus fuentes.
- C4: `planWeek` recibe las ideas; el panel permite usar, descartar o fijar una.
- C5: tope mensual de gasto en Apify; al llegar, se detiene y avisa.
- C6: no se guardan nombres ni usuarios de quienes comentan, y el texto se borra a los 90 días.

**HU140 — Matriz de creadores y guiones**
- C1: lista de 2 o 3 creadores de referencia, editable.
- C2: por video: vistas frente a la mediana del creador, gancho, formato, duración, estructura y cierre.
- C3: Claude resume los patrones de los que superan su mediana; con pocos videos lo dice.
- C4: guion de 30 a 60 s por idea: gancho, desarrollo, cierre y qué mostrar en pantalla.
- C5: se imita la estructura, nunca las frases (`similarity()` contra las transcripciones) y pasa las reglas de `quality.ts`.

### Fase 2 — Video

**HU141 — Edición automática del video grabado**
- C1: subir el crudo desde el celular, ligado a su guion, con límite de tamaño y duración.
- C2: transcripción con tiempos por palabra. El modelo actual del proyecto (`gpt-4o-mini-transcribe`) no sirve para eso: usar `whisper-1` o equivalente, comprobándolo en la documentación.
- C3: quita silencios y tomas repetidas; Claude propone los cortes como JSON y el código los valida.
- C4: subtítulos quemados con la marca, rótulos de palabras clave, 1080×1920 y volumen normalizado.
- C5: vista previa, corrección de subtítulos y cortes, y nuevo render antes de aprobar.
- C6: proceso en segundo plano, de uno en uno, sin degradar la API.

**HU142 — Estilos de edición**
- C1: perfil de estilo: ritmo, tipografía, posición y colores de subtítulos, rótulos.
- C2: Claude propone un perfil a partir de fotogramas de un video de referencia subido por ti.
- C3: elegir perfil por video.

### Fase 3 — Aprender

**HU143 — Métricas completas y aprendizaje**
- C1: vistas, alcance, guardados y retención donde la API los dé, a las 24 h, 7 y 28 días.
- C2: cada pieza guarda gancho, formato, duración, tema y estilo.
- C3: informe semanal: qué superó la mediana propia, qué no y la hipótesis.
- C4: `content_learnings`: aprendizajes con evidencia y tamaño de muestra, editables, que entran al plan y al guion.
- C5: el puntaje prioriza registros y contactos de WhatsApp sobre vistas.
- C6: un aprendizaje con menos de 5 piezas se marca como hipótesis y no manda sobre el plan.

Orden: HU138 → HU139 → HU140 → HU141 → HU143 → HU142.

## Papel de Claude

- **Claude Code** construye cada historia con la skill `specdriven`.
- **API de Claude, en el servidor**: agrupar señales, matriz, guion, cortes, informe. Siempre con salida JSON validada, como `ContentWriter`.
- **Código normal**: descargas, medianas, ffmpeg, publicación y topes. Claude decide; no ejecuta.
- El tope actual de 12 llamadas de IA al día queda corto: separar un presupuesto para video y otro para análisis.
- Modelo: probar Sonnet para agrupar y extraer, y reservar Opus para guion y aprendizaje. Decidir comparando resultados.

## Costos externos por confirmar

- **Apify**: en la búsqueda del 25/12, los extractores de comentarios iban de unos US$0.25 a US$10 por 1,000 resultados. El reel muestra un crédito gratis de US$5 al mes.
- **Zernio**: dos cuentas gratis y luego US$6 por cuenta al mes, según su web; otras fuentes muestran precios distintos.
- **Transcripción y API de Claude**: medir en la primera corrida real.

## Riesgos

- Extraer datos de Instagram o TikTok puede ir contra sus términos. Usar solo contenido público, poco volumen y nunca las cuentas de Maya.
- «24/7» exagera: el video hay que grabarlo y revisarlo.
- Con pocas publicaciones los patrones son ruido; por eso C6 de HU143.
- El render consume mucha CPU en el servidor de producción; medirlo en HU141 antes de decidir un worker aparte.

## Lo que haces tú

1. Confirmar la clave de Claude en producción y las redes conectadas.
2. Crear la cuenta de Apify y poner su token en el panel.
3. Elegir 2 o 3 creadores y 5 a 10 temas.
4. Grabar un video de prueba de 60 s con el celular.
5. Zernio, solo si quieres adelantar redes sin aprobación.
