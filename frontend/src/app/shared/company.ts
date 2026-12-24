import { environment } from '../../environments/environment';

/**
 * Datos del proveedor (HU136). El RUC y la razón social salen del entorno
 * (`COMPANY_RUC`, `COMPANY_LEGAL_NAME`): si faltan, no se inventan ni se muestran.
 */
export const COMPANY = {
  legalName: environment.companyLegalName || 'Maya IA (Maya CRM), Marcos Torres',
  ruc: environment.companyRuc,
  address: 'Av. San Felipe 1035, Of. 1205, Jesús María, Lima 15072, Perú',
  email: 'ceo@marcostorresalarcon.com',
};

export type SocialId = 'linkedin' | 'facebook' | 'instagram' | 'youtube' | 'tiktok';

/** Perfiles oficiales: pie de todas las páginas y `sameAs` del JSON-LD. */
export const SOCIAL_LINKS: { id: SocialId; label: string; url: string }[] = [
  { id: 'facebook', label: 'Facebook', url: 'https://www.facebook.com/profile.php?id=61597195430544' },
  { id: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/mayacrmperu/' },
  { id: 'tiktok', label: 'TikTok', url: 'https://www.tiktok.com/@mayacrmperu' },
  { id: 'youtube', label: 'YouTube', url: 'https://www.youtube.com/@mayacrm' },
  { id: 'linkedin', label: 'LinkedIn', url: 'https://www.linkedin.com/company/mayacrm/' },
];
