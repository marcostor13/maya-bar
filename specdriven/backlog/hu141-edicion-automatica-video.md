# HU141 — Edición automática del video grabado

## Historia

**Como** dueño de Maya CRM (superadmin),
**quiero** subir el video que grabo y recibirlo cortado y subtitulado,
**para** publicar videos propios sin editar a mano.

## Contexto

Plan, decisiones, costos y riesgos: `docs/plan-fabrica-contenido.md`. Se construye sobre el piloto automático de
HU130 (`backend/src/content-autopilot`, panel `/admin/contenido`). Depende de: HU140.

## Criterios de aceptación (borrador)

- C1: subir el crudo desde el celular, ligado a su guion, con límite de tamaño y duración.
- C2: transcripción con tiempos por palabra. El modelo actual del proyecto (`gpt-4o-mini-transcribe`) no sirve para eso: usar `whisper-1` o equivalente, comprobándolo en la documentación.
- C3: quita silencios y tomas repetidas; Claude propone los cortes como JSON y el código los valida.
- C4: subtítulos quemados con la marca, rótulos de palabras clave, 1080×1920 y volumen normalizado.
- C5: vista previa, corrección de subtítulos y cortes, y nuevo render antes de aprobar.
- C6: proceso en segundo plano, de uno en uno, sin degradar la API.
