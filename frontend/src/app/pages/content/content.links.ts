/** Enlaces internos a las páginas de funciones (pie de la landing y del contenido). */
export const FUNCTION_LINKS = [
  { slug: 'crm-whatsapp', label: 'CRM para WhatsApp' },
  { slug: 'agentes-ia-whatsapp', label: 'Agentes de IA en WhatsApp' },
  { slug: 'campanas-whatsapp', label: 'Campañas de WhatsApp' },
  { slug: 'bandeja-unificada', label: 'Bandeja unificada' },
  { slug: 'crm-instagram', label: 'CRM para Instagram' },
  { slug: 'crm-messenger', label: 'Messenger para empresas' },
  { slug: 'integraciones/whatsapp-instagram-messenger', label: 'Conexión oficial con Meta' },
  { slug: 'formularios', label: 'Formularios' },
  { slug: 'eventos', label: 'Eventos con registro' },
] as const;

/**
 * Industrias, comparativas y guías principales. Van en el pie para que Google
 * llegue a ellas desde la portada: sin enlaces internos quedaban como
 * "Descubierta: actualmente sin indexar".
 */
export const SOLUTION_LINKS = [
  { slug: 'industrias/inmobiliarias', label: 'CRM para inmobiliarias' },
  { slug: 'industrias/clinicas', label: 'CRM para clínicas' },
  { slug: 'industrias/academias', label: 'CRM para academias' },
  { slug: 'comparar/kommo', label: 'Maya CRM vs Kommo' },
  { slug: 'comparar/leadsales', label: 'Maya CRM vs Leadsales' },
  { slug: 'comparar/wati', label: 'Maya CRM vs Wati' },
  { slug: 'comparar/respondio', label: 'Maya CRM vs Respond.io' },
  { slug: 'guias/alternativas-kommo', label: 'Alternativas a Kommo' },
  { slug: 'guias/alternativas-leadsales', label: 'Alternativas a Leadsales' },
  { slug: 'guias/alternativas-wati', label: 'Alternativas a Wati' },
  { slug: 'guias/costo-mensajes-whatsapp-peru', label: 'Costo de WhatsApp en Perú' },
  { slug: 'guias/whatsapp-business-a-api-oficial', label: 'De WhatsApp Business a la API' },
] as const;
