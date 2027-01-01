# HU152 — Plan

- **Marca:** `public/isotipo.svg`, `logo.svg` y `logo-light.svg` son la fuente; `scripts/brand-assets.mjs` genera el resto.
- **Color y tipografía:** variables en `styles.scss`; Gabarito y Figtree (OFL) servidas desde `public/fonts`, precarga de Gabarito.
- **Portada:** `landing.ts` (estructura), `landing.scss` (estilos), `landing.data.ts` (textos).
  Los actos son secciones de 230svh con escenario fijo; `animation-timeline` mueve letras (`transform`) y destapa la escena (`clip-path`).
  Todo va dentro de `@supports` y `prefers-reduced-motion: no-preference`; fuera de ahí los actos se apilan.
- **Rendimiento:** hidratación incremental (`provideClientHydration(withIncrementalHydration())`) y `scripts/prerender-defer.mjs`, que tras el build retrasa el JavaScript de las páginas prerenderizadas hasta el primer pintado. Corre en `npm run build`, `Dockerfile.build` y `ci.yml`.
- **Riesgos:** choque con CLAUDE.md (colores y Poppins/Inter citados ahí): lo decide el usuario. Marca blanca: solo toca `--color-brand`.
- **Datos, API, migraciones:** no aplica. **Seguridad:** menos terceros (se quita Google Fonts).
- **Pruebas:** unitarias de la portada, build, e2e de legales y accesibilidad, Lighthouse y capturas.
- **Vuelta atrás:** revertir el commit; no hay datos que migrar.
