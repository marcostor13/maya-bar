import { SecretBox } from './secret-box';

/**
 * Cifrado transparente de los tokens de Meta en los esquemas de Mongoose (HU116).
 *
 * `sealToken` es el setter y `openToken` el getter de la propiedad: el resto del
 * código sigue leyendo `account.pageAccessToken` en claro, pero en la base queda
 * `v1:…`. Un token antiguo guardado en claro se sigue leyendo tal cual hasta que
 * la migración del arranque lo cifra.
 *
 * Ojo: `.lean()` salta los getters. Para leer tokens hay que usar documentos.
 */
const PREFIX = 'v1:';
let box: SecretBox | null | undefined;
let warnedBadKey = false;

function getBox(): SecretBox | null {
  if (box === undefined) {
    const key = process.env.EMAIL_ENCRYPTION_KEY || process.env.JWT_SECRET;
    box = key ? new SecretBox(key) : null;
  }
  return box;
}

/** Solo para pruebas: olvida la clave cargada. */
export function resetTokenCrypt(): void {
  box = undefined;
}

export function isSealed(value: unknown): boolean {
  return typeof value === 'string' && value.startsWith(PREFIX);
}

export function sealToken(value?: string | null): string | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  if (isSealed(value)) return value;
  const b = getBox();
  return b ? b.encrypt(value) : value;
}

export function openToken(value?: string | null): string | undefined {
  if (!value) return undefined;
  if (!isSealed(value)) return value;
  const b = getBox();
  if (!b) return undefined;
  try {
    return b.decrypt(value);
  } catch {
    // Clave cambiada: el token no sirve, hay que reconectar. Se avisa una vez.
    if (!warnedBadKey) {
      warnedBadKey = true;
      console.error(
        '[token-crypt] No se pudo descifrar un token de Meta: cambió EMAIL_ENCRYPTION_KEY o JWT_SECRET. Restaura la clave anterior o reconecta las cuentas.',
      );
    }
    return undefined;
  }
}

/** Edición de una cuenta: un token vacío significa "no cambiarlo" (la API no lo devuelve). */
export function keepStoredToken<T extends { pageAccessToken?: string }>(
  dto: T,
): T {
  const patch = { ...dto };
  if (!patch.pageAccessToken?.trim()) delete patch.pageAccessToken;
  return patch;
}

/** Campos que nunca salen en una respuesta JSON. */
const SECRET_FIELDS = [
  'pageAccessToken',
  'waAccessToken',
  'waAppSecret',
  'registrationPin',
] as const;

/** `toJSON.transform` de los esquemas de cuentas: quita los secretos y deja `hasToken`. */
export function hideTokens<T extends object>(_doc: unknown, ret: T): T {
  const r = ret as Record<string, unknown>;
  const hasToken = Boolean(r.pageAccessToken || r.waAccessToken);
  for (const f of SECRET_FIELDS) delete r[f];
  r.hasToken = hasToken;
  return ret;
}
