# HU136 — Legales INDECOPI, precios y menos texto · Cierre

- **Cerrada:** 2026-12-23
- **Estado:** Terminada con pendientes del usuario
- **Verificación (spec-verifier):** 13 CUMPLE · 2 [usuario]; sus hallazgos se corrigieron después y se comprobaron con las suites, sin segunda pasada del verificador
- **Commits:** sin commit

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Estado | Evidencia |
|---|---|---|
| C1–C6 | CUMPLE | `backend/src/complaints/`, `backend/test/complaints.e2e-spec.ts` |
| C7 | CUMPLE | `frontend/src/app/shared/site-footer.ts`, `landing.spec.ts` |
| C8 | CUMPLE | `pages/legal/complaints-book.ts` y su spec, `frontend/e2e/legal.e2e.ts` |
| C9 | CUMPLE | `pages/legal/legal.data.ts`, `legal.spec.ts` |
| C10 | CUMPLE | `pages/pricing/`, `pricing.spec.ts`; el e2e compara el primer pago con el del checkout |
| C11 | CUMPLE | Palabras visibles en `<main>`: portada publicada 2.660, nueva 582 (−78 %) |
| C12 | CUMPLE | `pricing.spec.ts` y build: 42 rutas prerenderizadas |
| C13 | CUMPLE | `pages/admin/complaints-admin.ts` y su spec |
| C14 | [usuario] | Falta el RUC y la razón social en Coolify |
| C15 | [usuario] | Falta aprobar la política de devoluciones |

## Qué se implementó

- Libro de Reclamaciones propio: correlativo, copia por correo, impresión y panel para responder.
- Términos y Condiciones reescritos y política de cambios y devoluciones nueva.
- Cabecera y pie comunes con legales, aviso del libro y 5 redes.
- `/precios`: planes, primer pago, implementación, comparativa, complementos y preguntas, con totales con IGV en soles.
- Portada recortada; en las páginas que no son guías, las secciones desde la tercera van plegadas.

## Lo que tiene que hacer el usuario

- Ver `docs/libro-de-reclamaciones.md`, «Antes de publicar».

## Pruebas

- Frontend unitarias: 1265/1265. Build de producción correcto.
- e2e de navegador: 28/28.
- Backend: build y lint de `complaints` correctos. Unitarias: 2209 de 2210.
- e2e de API: 405/405, en dos mitades. Jest salió con código 1 porque el Mongo de pruebas no se apagó a tiempo.

## Pendientes, riesgos y notas

- La unitaria que falló (`conversions.service.spec.ts:327`) es ajena: busca «991» en un JSON que
  incluye la hora Unix y falla cuando la hora lo contiene. Sola pasó 28/28. No se tocó.
- `events.spec.ts` esperaba 8 s con un límite de 5 s; se le dio un límite de 10 s.
- `leads.spec.ts` (HU70) agotó una vez los 5 s con la máquina cargada; pasó al repetir.
- El panel solo reembolsa pagos completos: las devoluciones parciales y su nota de crédito son manuales.
- Dos respuestas simultáneas a la misma hoja por API enviarían dos correos; la web lo impide.
