# HU139 — Menú simple y buscador global

## Historia

**Como** persona del equipo, **quiero** un menú corto con lo de cada día arriba, **para** no buscar entre 24 opciones.

## Contexto

Conversaciones es la opción 19 y no se ve sin desplazarse a 900 px de alto. Menú en `frontend/src/app/layout/shell/shell.ts`. Ver `docs/plan-ux-plataforma.md`.

Grupos propuestos: Inicio · Conversaciones (Llamadas) · Clientes (Listas, Formularios, No contactar) · Ventas (Seguimiento, Prospección, Visitas) · Marketing (Campañas, Automatizaciones, Recuperar, Plantillas, Links, Eventos) · Agentes IA · Ajustes (Usuarios, Integraciones, Locales, Reportes en Inicio).

## Criterios de aceptación (borrador)

- C1: a 1440 × 900 se ven todos los grupos sin desplazar el menú.
- C2: Conversaciones es la segunda opción y muestra los no leídos.
- C3: las rutas y los permisos por módulo no cambian; un grupo sin opciones permitidas no aparece.
- C4: Ctrl + K abre un buscador de páginas y clientes que se usa entero con teclado.
- C5: la barra inferior del móvil refleja los mismos grupos.
- C6: hay un enlace «Saltar al contenido» y un solo `<h1>` por página.
