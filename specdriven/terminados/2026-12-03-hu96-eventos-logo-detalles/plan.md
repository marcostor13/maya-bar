# HU96 — Plan

## Estado actual
- `backend/src/events/event.schema.ts` y `dto/event.dto.ts`: `imageUrl` sin UI.
- `frontend/src/app/shared/event-meta.ts` + `frontend/src/server.ts`: inyectan Open Graph en `/e/:slug`.
- `public-event.ts`: hoja `.pe-details` sin colores del tema.
- `invitation-designer.ts`: pestaña "Registro" con `LandingTheme` (formulario y confirmación).

## Diseño
- Datos: `logoUrl` (string, ≤ 2048) en esquema y DTOs; el endpoint público ya devuelve el documento.
- `LandingTheme` + 6 campos `details*` (vacío = heredar). Sin migración: los diseños viejos heredan.
- `eventMeta`: logo → portada → fondo → logo de empresa → ícono.

## Seguridad
- La subida reutiliza el endpoint autenticado existente; validación de tipo y tamaño en cliente. Texto de la hoja se pinta con interpolación de Angular (sin HTML).

## Pruebas
- Unitarias de frontend (C1–C5); build de backend (C6).
