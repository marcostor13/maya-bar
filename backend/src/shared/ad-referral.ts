/**
 * Anuncio del que salió un chat (Click-to-WhatsApp).
 *
 * Meta manda estos datos en `messages[0].referral` y SOLO en el primer mensaje
 * que el cliente escribe tras pulsar el anuncio. Si no se guardan en ese
 * instante se pierden para siempre, y sin `ctwaClid` ninguna conversión
 * posterior se puede atribuir a la campaña que la pagó.
 */
export interface AdReferral {
  /** Identificador del clic. Es lo que Meta necesita para atribuir la conversión. */
  ctwaClid?: string;
  /** Id del anuncio o de la publicación de origen (`source_id`). */
  adId?: string;
  /** 'ad' o 'post'. */
  sourceType?: string;
  sourceUrl?: string;
  /** Titular y cuerpo del anuncio: sirven para reconocerlo sin abrir Meta. */
  headline?: string;
  body?: string;
  /** Cuándo entró el chat por ese anuncio. */
  at?: Date;
  /** `ref` de un link m.me / ig.me (HU121): atribuye el chat a un link corto. */
  ref?: string;
}

/** `referral` que mandan los webhooks de Instagram y Messenger (HU121). */
export interface MetaDmReferral {
  ref?: string;
  ad_id?: string | number;
  source?: string;
  type?: string;
  ads_context_data?: {
    ad_title?: string;
    photo_url?: string;
    post_id?: string;
  };
}

/**
 * Anuncio o link de origen de un chat de Instagram o Messenger. Meta lo manda
 * en `message.referral`, `postback.referral` o en un evento `referral`
 * suelto (el cliente ya tenía chat). Sin anuncio ni `ref` no hay nada.
 */
export function referralFromDm(
  r?: MetaDmReferral | null,
  at?: Date,
): AdReferral | undefined {
  if (!r) return undefined;
  // Como número pierde precisión y apuntaría a otro anuncio (HU154).
  const adId =
    typeof r.ad_id === 'string' || Number.isSafeInteger(r.ad_id)
      ? String(r.ad_id).slice(0, 64) || undefined
      : undefined;
  const ref = r.ref ? String(r.ref).trim().slice(0, 200) : undefined;
  if (!adId && !ref) return undefined;
  return {
    adId,
    ref: ref || undefined,
    sourceType: adId ? 'ad' : (r.source || 'link').toLowerCase(),
    headline: r.ads_context_data?.ad_title,
    sourceUrl: r.ads_context_data?.photo_url,
    at: at ?? new Date(),
  };
}

/** ¿Trae algo aprovechable? Un referral sin clic no sirve para atribuir. */
export function hasAttribution(referral?: AdReferral | null): boolean {
  return !!referral?.ctwaClid || !!referral?.adId;
}
