export const environment = {
  production: true,
  apiUrl: 'https://api.mayacrm.site',
  siteUrl: 'https://mayacrm.site',
  /** Número de WhatsApp al que apunta cada CTA de la landing (E.164 sin +). */
  whatsappNumber: '51991172822',
  /** Clave pública de Cloudflare Turnstile (captcha del registro). Vacía = sin captcha. */
  turnstileSiteKey: '0x4AAAAAAFyRq2FkWFMu0uNq',
  /** Píxel de Meta de la publicidad propia (HU84). Vacío = sin medición ni aviso de cookies. */
  metaPixelId: '1379074650817335',
  /** ID de medición de Google Analytics 4 (flujo "Maya CRM Web"). Vacío = sin GA4. */
  ga4MeasurementId: 'G-ZPK7NNCWMM',
  /** RUC y razón social del proveedor (HU136): pie, legales y Libro de Reclamaciones. Vacíos = no se muestran. */
  companyRuc: '',
  companyLegalName: '',
};
