# HU131 — Sello «Hecho con Maya CRM» y botón de WhatsApp por página · Cierre

- **Cerrada:** 2026-12-23
- **Estado:** Terminada
- **Verificación (spec-verifier, segunda vuelta):** 6 CUMPLE, 1 PARCIAL (C7). C7 se completó después con la prueba que faltaba (autoverificada).
- **Commits:** sin commit

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| C1 | Sello en la cotización pública | CUMPLE | `frontend/src/app/pages/public-quote/public-quote.spec.ts` |
| C2 | Sello en el evento público, variante oscura | CUMPLE | `public-event.spec.ts`, `shared/made-with.spec.ts` |
| C3 | El enlace solo lleva `utm_*` | CUMPLE | `shared/made-with.spec.ts` |
| C4 | WhatsApp con el h1 de la página | CUMPLE | `pages/content/wa-link.spec.ts`, `content.spec.ts` |
| C5 | Mensaje propio de la calculadora | CUMPLE | `calculator.spec.ts`, `wa-link.spec.ts` |
| C6 | Build con prerender | CUMPLE | `npm run build`: 39 rutas |
| C7 | Sin sello con marca blanca | CUMPLE (autoverificado) | `backend/test/referrals.e2e-spec.ts`, «C12 + HU131 C7»: evento y cotización |

## Qué se implementó

- `MadeWithComponent` y `madeWithUrl` (`frontend/src/app/shared/made-with.ts`), en cotización y evento públicos.
- `showsMayaSeal` (`backend/src/agency/white-label.ts`): la API devuelve `madeWith` en ambas vistas.
- `waDemoUrl` (`pages/content/wa-link.ts`), en las páginas de contenido y la calculadora.

## Lo que tiene que hacer el usuario

- Nada obligatorio. Se verá en producción tras el despliegue.

## Pruebas

- Las mismas de HU132: ver `../2026-12-23-hu132-referidos-y-partners/cierre.md`.

## Pendientes, riesgos y notas

- Ninguna e2e de navegador abre el sello: lo cubren pruebas unitarias y la e2e de API.
