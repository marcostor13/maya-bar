/**
 * Entorno de las pruebas de navegador: el backend aislado que levanta
 * `backend/test/support/e2e-server.js`, en puertos distintos a los de desarrollo
 * para poder correrlas con `ng serve` y la API local abiertos.
 */
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3100',
  siteUrl: 'http://localhost:4300',
  /** Número de WhatsApp al que apunta cada CTA de la landing (formato E.164 sin +). */
  whatsappNumber: '51991172822',
  /** Clave pública de Cloudflare Turnstile (captcha del registro). Vacía = sin captcha. */
  turnstileSiteKey: '',
  /** Píxel de Meta de la publicidad propia (HU84). Vacío = sin medición ni aviso de cookies. */
  metaPixelId: '',
  /** ID de medición de Google Analytics 4. Vacío = sin GA4. */
  ga4MeasurementId: '',
  /** RUC y razón social del proveedor (HU136): pie, legales y Libro de Reclamaciones. Vacíos = no se muestran. */
  companyRuc: '',
  companyLegalName: '',
};
