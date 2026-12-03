# HU95 — Plan

## Estado actual
- Datos: `frontend/src/app/pages/content/data/*.ts`; modelo `content.model.ts`; plantilla `content-page.ts` (pinta `answer`, secciones y FAQ con JSON-LD Article/FAQPage).
- Landing: `landing/landing.ts` (JSON-LD `SoftwareApplication` y `FAQPage`) y `landing/landing.data.ts` (FAQ).

## Diseño
- Solo datos: sin cambios de modelo ni de plantilla.
- Pruebas nuevas en `content.spec.ts` (C1–C3) y en el spec de la landing (C5).
- Contenido nuevo reutiliza `facts.ts` (precios, límites, tarifas de Meta) para que no se desactualice.

## Seguridad / privacidad
- No aplica: contenido público, sin datos de usuarios.

## Riesgos
- Afirmaciones falsas en texto largo → R4 y revisión del verificador.
- Contenido de relleno → cada sección debe responder una pregunta concreta de búsqueda.

## Fases
1. Pruebas (fallan). 2. Recorte de respuestas y ampliación por archivo de datos. 3. Landing. 4. Verificación.
