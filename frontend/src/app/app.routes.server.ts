import { RenderMode, ServerRoute } from '@angular/ssr';
import { CONTENT_SLUGS } from './pages/content/content.slugs';

/**
 * Se prerenderizan solo las páginas públicas e indexables: la landing, las
 * legales, `/recursos` y las páginas de contenido (HU79). El resto de la
 * aplicación vive detrás del login y depende de `localStorage`, así que se
 * entrega como CSR — renderizarla en el servidor no aportaría SEO y sí
 * rompería la sesión.
 */
export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Prerender },
  // Legales: Meta y sus revisores deben leerlas sin ejecutar JavaScript.
  { path: 'privacidad', renderMode: RenderMode.Prerender },
  { path: 'terminos', renderMode: RenderMode.Prerender },
  { path: 'eliminacion-datos', renderMode: RenderMode.Prerender },
  { path: 'cambios-y-devoluciones', renderMode: RenderMode.Prerender },
  { path: 'libro-de-reclamaciones', renderMode: RenderMode.Prerender },
  { path: 'precios', renderMode: RenderMode.Prerender },
  // Contenido indexable (HU79): buscadores e IA lo leen sin JavaScript.
  // Índices: se pintan al pedirlos para incluir las guías publicadas desde el panel.
  { path: 'recursos', renderMode: RenderMode.Server },
  { path: 'blog', renderMode: RenderMode.Server },
  { path: 'herramientas/calculadora-costo-whatsapp', renderMode: RenderMode.Prerender },
  // Programa de partners (HU132).
  { path: 'partners', renderMode: RenderMode.Prerender },
  ...CONTENT_SLUGS.map((path) => ({ path, renderMode: RenderMode.Prerender as const })),
  // Guías publicadas desde el panel SEO (HU104): se pintan en el servidor al pedirlas.
  { path: 'guias/:slug', renderMode: RenderMode.Server },
  // Legales de cada empresa (HU105): Meta las lee sin JavaScript.
  { path: 'l/:slug/privacidad', renderMode: RenderMode.Server },
  { path: 'l/:slug/terminos', renderMode: RenderMode.Server },
  { path: 'l/:slug/eliminacion-datos', renderMode: RenderMode.Server },
  { path: 'l/:slug/eliminacion-datos/estado/:code', renderMode: RenderMode.Server },
  { path: '**', renderMode: RenderMode.Client },
];
