/** Canales por los que se puede contactar a un prospecto (HU106). */
export const CHANNELS = ['email', 'whatsapp', 'instagram', 'phone'] as const;
export type Channel = (typeof CHANNELS)[number];

export interface ContactData {
  email?: string;
  phone?: string;
  whatsapp?: string;
  instagram?: string;
}

/**
 * Número de WhatsApp probable a partir de un teléfono: solo móviles peruanos
 * (+51 9XXXXXXXX), que es donde la regla es fiable. No comprueba que el número
 * tenga WhatsApp.
 */
export function whatsappFromPhone(
  phone?: string,
  national = false,
): string | undefined {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (/^519\d{8}$/.test(digits)) return `+${digits}`;
  // Sin prefijo solo vale si se sabe que el negocio está en Perú: un fijo
  // español (912 345 678) tiene la misma forma.
  if (national && /^9\d{8}$/.test(digits)) return `+51${digits}`;
  return undefined;
}

/** ¿El negocio está en Perú? Por el texto de la zona o por el punto del mapa. */
export function inPeru(
  text?: string,
  geo?: { lat: number; lng: number },
): boolean {
  if (/(^|[^a-zñ])per[uú](?![a-zñ])/i.test(text ?? '')) return true;
  return (
    !!geo &&
    geo.lat > -18.4 &&
    geo.lat < 0 &&
    geo.lng > -81.4 &&
    geo.lng < -68.6
  );
}

/** Número de un enlace `wa.me/…` o `api.whatsapp.com/send?phone=…`. */
export function whatsappFromLink(url?: string): string | undefined {
  const m = (url ?? '').match(/(?:wa\.me\/|phone=)\+?(\d{7,15})/i);
  return m ? `+${m[1]}` : undefined;
}

/** Deja el perfil de Instagram como URL completa, venga como URL o como @usuario. */
export function instagramUrl(raw?: string): string | undefined {
  const value = (raw ?? '').trim();
  if (!value) return undefined;
  const fromUrl = value.match(/instagram\.com\/([A-Za-z0-9_.]+)/i);
  const handle = fromUrl ? fromUrl[1] : value.replace(/^@/, '');
  if (!/^[A-Za-z0-9_.]{1,30}$/.test(handle)) return undefined;
  if (['p', 'reel', 'explore', 'accounts', 'stories'].includes(handle))
    return undefined;
  return `https://www.instagram.com/${handle}`;
}

export function detectChannels(c: ContactData): Channel[] {
  const out: Channel[] = [];
  if (c.email) out.push('email');
  if (c.whatsapp) out.push('whatsapp');
  if (c.instagram) out.push('instagram');
  if (c.phone) out.push('phone');
  return out;
}

/** ¿Sirve para lo pedido? Sin canales pedidos, cualquiera sirve. */
export function matchesChannels(have: Channel[], wanted: string[]): boolean {
  return !wanted.length || wanted.some((w) => have.includes(w as Channel));
}
