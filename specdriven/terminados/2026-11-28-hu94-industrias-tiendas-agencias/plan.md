# HU94 — Tiendas online y agencias · Plan técnico

## Estado actual

Industrias en `frontend/src/app/pages/content/data/industrias.ts` (4). Funciones:
`backend/src/ai-agents/store/store-tools.ts` (buscar_producto, enviar_foto_producto,
generar_link_pago), `backend/src/tenants/tenant.schema.ts:162` (agency, whiteLabel).

## Diseño

Datos en `data/industrias-mas.ts`, registrados en `content.data.ts` y `content.slugs.ts`.
Sin cambios de plantilla: la ruta, el prerender, el sitemap y `llms.txt` salen de los datos.

## Seguridad

No aplica: contenido estático.

## Observabilidad

No aplica.

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Prometer de más | R2/R3 y revisión del verificador |

## Estrategia de pruebas

`content.spec.ts` (estructura, sitemap, FAQ de límites) y build.

## Fases

1. Datos y registro. 2. Verificación.
