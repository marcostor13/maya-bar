/**
 * Configuración del build empaquetado en la app nativa (Capacitor).
 *
 * A diferencia del build web, aquí el HTML se sirve desde el WebView
 * (`https://localhost`), así que `apiUrl` DEBE ser absoluta y el backend debe
 * aceptar ese origen en CORS.
 */
export const environment = {
  production: true,
  apiUrl: 'https://api.mayacrm.site',
  siteUrl: 'https://mayacrm.site',
  /** Número de WhatsApp al que apunta cada CTA de la landing (E.164 sin +). */
  whatsappNumber: '51991172822',
  /** Clave pública de Cloudflare Turnstile (captcha del registro). Vacía = sin captcha. */
  turnstileSiteKey: '0x4AAAAAAFyRq2FkWFMu0uNq',
  /** Píxel de Meta de la publicidad propia (HU84). Vacío = sin medición ni aviso de cookies. */
  metaPixelId: '',
  /** ID de medición de Google Analytics 4. Vacío = sin GA4. */
  ga4MeasurementId: '',
  /** RUC y razón social del proveedor (HU136): pie, legales y Libro de Reclamaciones. Vacíos = no se muestran. */
  companyRuc: '',
  companyLegalName: '',
};
