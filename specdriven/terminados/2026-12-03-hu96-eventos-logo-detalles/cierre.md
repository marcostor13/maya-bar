# HU96 — Cierre (2026-12-03)

| Criterio | Estado | Evidencia |
|---|---|---|
| C1 subir logo | Cumple | `event-general-tab.spec.ts` |
| C2 rechazar no-imagen | Cumple | `event-general-tab.spec.ts` |
| C3 hoja con contenido y colores propios | Cumple | `public-event-hu96.spec.ts` |
| C4 sin personalizar hereda | Cumple | `public-event-hu96.spec.ts` |
| C5 Open Graph con el logo | Cumple | `event-meta.spec.ts` |
| C6 backend guarda `logoUrl` | Cumple | `npm run build` backend; DTO create/update |
| C7 vista previa real en WhatsApp | **[usuario]** | tras deploy |

## Verificación mecánica
- Frontend: 135 archivos, 1.091 pruebas en verde (en la primera corrida completa falló una vez `events.spec.ts` C3 —compartir/QR, ajena a HU96— y pasó sola y en la segunda corrida completa: intermitente).
- Backend: 159 suites, 1.858 pruebas en verde; build OK. Frontend build OK.

## Verificador independiente
NO EJECUTADO: el modo automático rechaza lanzar `spec-verifier` porque el hook de context-mode modifica la llamada.

## Pendiente
- [usuario] Tras deploy: subir un logo a un evento publicado, guardar y pegar el enlace en WhatsApp. WhatsApp guarda en caché la vista previa de un enlace ya compartido: probar en un chat nuevo o con `?v=2` al final.
- El logo no se recorta: conviene cuadrado y ≥ 300 × 300 px.
