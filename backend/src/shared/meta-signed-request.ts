import { createHmac, timingSafeEqual } from 'crypto';

/** Contenido del `signed_request` que Meta envía al desautorizar o pedir borrado (HU117). */
export interface MetaSignedRequest {
  user_id: string;
  algorithm: string;
  issued_at?: number;
}

/** Un aviso de Meta más viejo que esto no se acepta (evita reenvíos capturados). */
const MAX_AGE_S = 24 * 3600;

const b64url = (s: string) =>
  Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');

/**
 * Valida y decodifica un `signed_request` (`firma.payload`, ambos base64url;
 * firma = HMAC-SHA256 del payload codificado con el secreto de la app).
 * Devuelve null si no valida con ninguno de los secretos.
 */
export function parseSignedRequest(
  signedRequest: string | undefined,
  secrets: (string | undefined)[],
): MetaSignedRequest | null {
  if (!signedRequest || typeof signedRequest !== 'string') return null;
  const [sigPart, payloadPart] = signedRequest.split('.', 2);
  if (!sigPart || !payloadPart) return null;
  const sig = b64url(sigPart);
  let payload: MetaSignedRequest;
  try {
    payload = JSON.parse(
      b64url(payloadPart).toString('utf8'),
    ) as MetaSignedRequest;
  } catch {
    return null;
  }
  if (String(payload?.algorithm).toUpperCase() !== 'HMAC-SHA256') return null;
  if (!payload.user_id) return null;
  if (payload.issued_at !== undefined) {
    const age = Date.now() / 1000 - Number(payload.issued_at);
    if (!Number.isFinite(age) || age > MAX_AGE_S || age < -300) return null;
  }
  const ok = secrets.some((secret) => {
    if (!secret) return false;
    const expected = createHmac('sha256', secret).update(payloadPart).digest();
    return expected.length === sig.length && timingSafeEqual(expected, sig);
  });
  return ok ? { ...payload, user_id: String(payload.user_id) } : null;
}

/** Arma un `signed_request` (pruebas). */
export function buildSignedRequest(
  payload: Record<string, unknown>,
  secret: string,
): string {
  const enc = (b: Buffer) =>
    b
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  const p = enc(Buffer.from(JSON.stringify(payload)));
  return `${enc(createHmac('sha256', secret).update(p).digest())}.${p}`;
}
