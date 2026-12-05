# HU103 — Monitoreo diario de SEO y GEO · Cierre

- **Cerrada:** 2026-12-04
- **Estado:** Terminada con pendientes del usuario
- **Verificación (spec-verifier):** 9 CUMPLE (C9 [usuario]); 3 hallazgos altos corregidos después (ver notas)
- **Commits:** sin commit

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Una corrida por día (reclamo atómico) | CUMPLE | `backend/src/seo/seo.service.ts` `run()`; e2e `seo.e2e-spec.ts` C1–C6 |
| C2 | Chequeo técnico (estado, título, descripción, canonical, noindex, JSON-LD, robots, llms) | CUMPLE | `seo-analysis.ts`; unitaria y e2e |
| C3 | IndexNow solo con URL nuevas o cambiadas | CUMPLE | `seo.service.ts` `indexNow()`; e2e |
| C4 | Panel GEO en Claude y ChatGPT con mención, cita y competidores | CUMPLE | `geo.client.ts`, `analyzeAnswer`; e2e |
| C5 | Search Console con cuenta de servicio cifrada | CUMPLE | `gsc.client.ts`; e2e con token simulado |
| C6 | Correo solo cuando algo cambia | CUMPLE | `diffAlerts`; unitarias y e2e |
| C7 | Solo superadmin; credencial nunca devuelta; manual cada 10 min | CUMPLE | `seo.controller.ts`; e2e |
| C8 | Panel `/admin/seo` | CUMPLE | `frontend/src/app/pages/admin/seo-admin.ts`; `seo-admin.spec.ts` |
| C9 [usuario] | Cuenta de servicio creada y pegada | Pendiente del usuario | `docs/pendientes-usuario.md` |

## Qué se implementó

- Módulo `backend/src/seo/` (`SeoModule`): cron 07:00 Lima (solo en producción o con `SEO_MONITOR_ENABLED`), reclamo atómico del día, retoma de corridas colgadas (> 45 min), tiempo máximo por parte y presupuesto de 15 min para el GEO.
- Revisión técnica del sitemap con concurrencia 4, `robots.txt` frente a 5 bots de IA y `llms.txt`; IndexNow por diferencia de `lastmod`.
- GEO: banco de 30 preguntas en rotación (6/día) a Claude `claude-opus-5-5` (web search, fallbacks del servidor, effort low) y a OpenAI `SEO_GEO_OPENAI_MODEL` (por defecto `gpt-5-mini`).
- Search Console: JWT RS256 propio, credencial cifrada con SecretBox; 28 días con top 10 consultas y páginas.
- Alertas: problema técnico nuevo, empieza/deja de mencionar o citar, caída de impresiones > 30 %, parte fallida.
- Panel `/admin/seo` (resumen, GEO, técnico, Search Console, tendencia de 14 días, configuración) y entrada en el menú del superadmin.

## Lo que tiene que hacer el usuario

- Crear la cuenta de servicio de Search Console y pegar su JSON en `/admin/seo → Configuración` ([pasos](../../../docs/pendientes-usuario.md)).

## Pruebas

- `backend npx jest src/seo` → 10/10 (incluye HU104)
- `backend npm run test:e2e -- seo.e2e` → 4/4; e2e completo de API → 332/332 (antes de los últimos arreglos; el de SEO se repitió después)
- `backend npm test` → 1867/1871: 4 fallos de `rag.service.spec.ts` (import dinámico de PDF bajo Jest) ajenos a esta historia
- `frontend ng test` → 1108/1108; `npm run build` OK

## Pendientes, riesgos y notas

- Corregido tras el verificador: tiempos máximos por parte (R8), corrida colgada en `running`, alerta "dejó de citar", falsos "problemas nuevos" si ayer falló lo técnico, confirmación al desconectar Search Console.
- Sin probar contra Google, OpenAI ni Anthropic reales: la primera corrida en producción lo confirma.
- La corrida manual es síncrona (minutos): si el proxy corta, el panel da error aunque la corrida siga; recargar muestra el resultado.
- IndexNow no reintenta URL si su envío falló ese día.
- Costo estimado: US$ 0,5–1 al día con 6 preguntas y dos asistentes.
