# HU151 — Construir las imágenes en GitHub y no en el servidor de producción

## Historia

**Como** dueño de Maya CRM,
**quiero** que las imágenes se construyan en GitHub y el servidor solo las descargue,
**para** que un despliegue no deje a los clientes sin servicio.

## Contexto

- 31/12/2026: al desplegar HU149, la web, la API y Coolify dejaron de responder
  de 13:05 a 13:21 mientras el servidor construía el frontend.
- 04/09/2026: dos construcciones a la vez agotaron el mismo servidor.
- El 31/12 el workflow quedó en rojo aunque la versión sí llegó a producción:
  `deploy.js` se rinde al primer corte de red.

Requisitos y criterios: `spec.md`.
