import type { AdReferral } from './ad-referral';

/** Días que un anuncio cuenta como origen de una compra (HU154). */
export const AD_LINK_DAYS = 30;
export const DEFAULT_AD_CAMPAIGN = 'anuncios-meta';
/** `utm_source` de los enlaces que manda el agente. */
export const AGENT_UTM_SOURCE = 'agente_ia';
const AD_KEYS = ['utm_campaign', 'utm_content'];
const AD_ID = /^\d{1,32}$/;
const hasUtm = (u: URL) =>
  [...u.searchParams.keys()].some((k) => k.startsWith('utm_'));
const ASSET = /\.(jpe?g|png|webp|gif|svg|pdf|mp4|mp3|ogg)$/i;

/** ¿Es un anuncio (no una publicación) con un id utilizable? */
export function isAdReferral(r?: AdReferral | null): boolean {
  return (
    r?.sourceType === 'ad' && typeof r.adId === 'string' && AD_ID.test(r.adId)
  );
}

/**
 * Anuncio que va en los enlaces de un chat: el último por el que entró o, en
 * chats anteriores a HU154, el primero. Undefined si pasaron más de 30 días.
 */
export function activeAdId(
  chat: { adReferral?: AdReferral; lastAdReferral?: AdReferral },
  now = new Date(),
): string | undefined {
  const r = isAdReferral(chat.lastAdReferral)
    ? chat.lastAdReferral
    : chat.adReferral;
  if (!isAdReferral(r) || !r?.at) return undefined;
  const age = now.getTime() - new Date(r.at).getTime();
  return age <= AD_LINK_DAYS * 86_400_000 ? r.adId : undefined;
}

/** Ajustes de cada agente (pestaña Tienda). */
export interface AdLinkSettings {
  enabled?: boolean;
  /** `utm_campaign`; vacío = `DEFAULT_AD_CAMPAIGN`. */
  campaign?: string;
  /** Otras webs de la empresa, además de su tienda. */
  domains?: string[];
}

export interface AdLinkOptions {
  /** Sin anuncio solo se quita el que arrastre un enlace anterior del agente. */
  adId?: string;
  campaign?: string;
  channel: string;
  /** Webs de la empresa: ningún otro enlace se toca. */
  hosts: string[];
}

export const hostKey = (host: string) =>
  host.toLowerCase().replace(/^www\./, '');

/** `https://www.Mi-Web.com/x` → `mi-web.com`; undefined si no es un dominio. */
export function domainOf(raw: string): string | undefined {
  const v = raw.trim();
  if (!v) return undefined;
  try {
    const host = hostKey(
      new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`).hostname,
    );
    return /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(host)
      ? host
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Agrega el anuncio de origen a un enlace de la empresa (`utm_campaign` y
 * `utm_content`), sin repetir parámetros. Trabaja sobre el texto original para
 * no reescribir el resto: `fc_pedido=12:1,13:2` no debe acabar en `%3A`.
 */
export function withAdParams(raw: string, o: AdLinkOptions): string {
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return raw;
  }
  if (!o.hosts.includes(hostKey(url.hostname)) || ASSET.test(url.pathname))
    return raw;
  const source = url.searchParams.get('utm_source');
  const ours = source === AGENT_UTM_SOURCE;
  // Enlace que la empresa ya mide con su propia campaña.
  const has = (k: string) => url.searchParams.has(k);
  if (ours ? has('utm_campaign') && !has('utm_content') : hasUtm(url))
    return raw;
  if (!o.adId && !(ours && has('utm_content'))) return raw;

  const hashAt = raw.indexOf('#');
  const hash = hashAt < 0 ? '' : raw.slice(hashAt);
  const noHash = hashAt < 0 ? raw : raw.slice(0, hashAt);
  const queryAt = noHash.indexOf('?');
  let base = queryAt < 0 ? noHash : noHash.slice(0, queryAt);
  const pairs = (queryAt < 0 ? '' : noHash.slice(queryAt + 1))
    .split('&')
    .filter((p) => p && !AD_KEYS.includes(p.split('=')[0]));
  if (o.adId) {
    const add = (k: string, v: string) =>
      pairs.push(`${k}=${encodeURIComponent(v)}`);
    if (!ours) add('utm_source', AGENT_UTM_SOURCE);
    if (!url.searchParams.has('utm_medium')) add('utm_medium', o.channel);
    add('utm_campaign', o.campaign?.trim() || DEFAULT_AD_CAMPAIGN);
    add('utm_content', o.adId);
  }
  if (!base.replace(/^https?:\/\//i, '').includes('/')) base += '/';
  return `${base}${pairs.length ? `?${pairs.join('&')}` : ''}${hash}`;
}

/** Caracteres de una dirección: ni comillas, ni guiones largos, ni emojis. */
const CH = String.raw`[\p{L}\p{N}\-._~:/?#@!$&+,;=%|]`;
/** Con protocolo, o sin él si lleva ruta («mitienda.com» a secas es un nombre). */
const LINKS = new RegExp(
  String.raw`https?:\/\/${CH}+|(?<![\p{L}\p{N}@./-])[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63}){1,5}\/${CH}*`,
  'giu',
);

/** Completa todos los enlaces de la empresa que haya en un texto. */
export function adLinksInText(text: string, o: AdLinkOptions): string {
  if (!text || !o.hosts.length) return text;
  return text.replace(LINKS, (m, at: number) => {
    // Sigue un paréntesis pegado: es parte de la dirección y no se adivina.
    if (/[([{]/.test(text[at + m.length] ?? '')) return m;
    let clean = m.replace(/[.,;:!?]+$/, '');
    // Cierra una cursiva o un tachado de WhatsApp abierto en la misma línea.
    const mark = clean.slice(-1);
    const line = text.slice(text.lastIndexOf('\n', at - 1) + 1, at);
    if (
      (mark === '_' || mark === '~') &&
      (line.split(mark).length - 1) % 2 === 1
    )
      clean = clean.slice(0, -1).replace(/[.,;:!?]+$/, '');
    return withAdParams(clean, o) + m.slice(clean.length);
  });
}
