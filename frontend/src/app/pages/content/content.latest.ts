/**
 * Las 3 guías más recientes del blog, para la landing (HU93). Van aparte de los
 * datos para no cargar el texto de todas las guías en el bundle de la landing;
 * `content.spec.ts` comprueba que coincidan con `blogPosts(CONTENT_PAGES)`.
 */
export const LATEST_GUIDES = [
  { slug: 'guias/alternativas-leadsales', title: 'Mejores alternativas a Leadsales en 2026' },
  { slug: 'guias/alternativas-wati', title: 'Alternativas a Wati para pymes de Latinoamérica' },
  { slug: 'guias/recuperar-clientes-whatsapp', title: 'Cómo recuperar clientes antiguos por WhatsApp' },
] as const;
