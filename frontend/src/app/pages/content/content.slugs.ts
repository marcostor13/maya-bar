/**
 * Rutas de las páginas de contenido (HU79). Van aparte de los datos para que
 * `app.routes.ts` no cargue todo el texto en el bundle principal; la prueba
 * `content.spec.ts` comprueba que coincidan con `CONTENT_PAGES`.
 */
export const CONTENT_SLUGS = [
  'crm-whatsapp',
  'agentes-ia-whatsapp',
  'campanas-whatsapp',
  'formularios',
  'eventos',
  'bandeja-unificada',
  'integraciones/whatsapp-instagram-messenger',
  'crm-instagram',
  'crm-messenger',
  'industrias/inmobiliarias',
  'industrias/academias',
  'industrias/clinicas',
  'industrias/eventos',
  'industrias/tiendas-online',
  'industrias/agencias',
  'comparar/hubspot',
  'comparar/kommo',
  'comparar/leadsales',
  'comparar/wati',
  'comparar/respondio',
  'guias/costo-mensajes-whatsapp-peru',
  'guias/whatsapp-business-a-api-oficial',
  'guias/mejores-crm-whatsapp-peru',
  'guias/plantillas-whatsapp-aprobadas',
  'guias/ventana-24-horas-whatsapp',
  'guias/limites-envio-whatsapp-api',
  'guias/responder-leads-rapido',
  'guias/agente-ia-whatsapp-ventas',
  'guias/glosario-whatsapp-business',
  'guias/alternativas-kommo',
  'guias/recuperar-clientes-whatsapp',
] as const;
