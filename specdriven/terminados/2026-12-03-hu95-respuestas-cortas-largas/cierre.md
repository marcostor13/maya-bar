# HU95 — Cierre (2026-12-03)

## Resultado
| Criterio | Estado | Evidencia |
|---|---|---|
| C1 respuesta 25–60 palabras | Cumple | `content.spec.ts` HU95 C1 |
| C2 cuerpo ≥ 1.000 (guías/comparativas) y ≥ 600 (industrias) | Cumple | `content.spec.ts` HU95 C2/C3 (comparativas 1.038–1.282, guías 1.025–1.395, industrias 653–985) |
| C3 ≥ 2 H2 en pregunta | Cumple | `content.spec.ts` |
| C4 afirmaciones con respaldo | Cumple con muestreo propio | Calendario Google/Outlook (`backend/src/calendar`), `ctwa_clid`, cotizaciones (`backend/src/quotes`), `responseMinutes`, entradas de evento, promotores, traspaso por SMS; datos de Meta con fuente oficial en `sources`; precios por `facts.ts` |
| C5 `alternateName` y FAQ "¿Qué es Maya CRM?" | Cumple | `landing.spec.ts` HU95 C5 |
| C6 build y prerender | Cumple | `npm run build` OK; HTML de `comparar/kommo` con los H2 nuevos |
| C7 301 http→https | **[usuario]** | `docs/pendientes-usuario.md` |

## Verificación mecánica
- Frontend: 133 archivos, 1.086 pruebas, todas en verde.
- Build de producción con prerender: OK (avisos previos ajenos: DatePipe en tenants, presupuesto de estilos de inbox).
- Backend: no aplica (sin cambios).

## Verificador independiente
NO EJECUTADO: el lanzamiento de `spec-verifier` lo rechaza el modo automático porque el hook de context-mode modifica la llamada (ver memoria "Subagentes bloqueados"). Se sustituyó por la revisión manual de C4 descrita arriba.

## Pendiente / riesgos
- Sin fuente en `sources`: que Meta puede recategorizar plantillas en los ejemplos de industrias (sí citado en guías) y que las plantillas pertenecen a la cuenta de WhatsApp Business (Wati).
- Tarifa de servicio en Perú tras los 1.000 gratis: no confirmada, no se añadió cifra nueva.
- `guias/whatsapp-business-a-api-oficial` recibió `published: '2026-11-25'` explícito para que la ampliación no la vuelva "nueva" en el blog.
- Las páginas de funciones siguen cortas (fuera de alcance).
