/**
 * Las 3 guías más recientes del blog, para la landing (HU93). Van aparte de los
 * datos para no cargar el texto de todas las guías en el bundle de la landing;
 * `content.spec.ts` comprueba que coincidan con `blogPosts(CONTENT_PAGES)`.
 */
export const LATEST_GUIDES = [
  { slug: 'guias/mejores-crm-whatsapp-peru', title: 'Los mejores CRM con WhatsApp para pymes en Perú en 2026' },
  { slug: 'guias/plantillas-whatsapp-aprobadas', title: 'Plantillas de WhatsApp: categorías, rechazos y cómo hacer que Meta las apruebe' },
  { slug: 'guias/ventana-24-horas-whatsapp', title: 'La ventana de 24 horas de WhatsApp Business explicada' },
] as const;
