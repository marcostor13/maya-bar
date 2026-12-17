import { ForbiddenException } from '@nestjs/common';

/** Estado del acceso de una cuenta de canal (HU116). */
export const CHANNEL_HEALTH = ['ok', 'expiring', 'needs_reconnect'] as const;
export type ChannelHealth = (typeof CHANNEL_HEALTH)[number];

/**
 * Alta manual, tokens a mano y datos del webhook de la app: solo SUPERADMIN
 * (HU118). Un rol personalizado tampoco pasa.
 */
export function assertSuperAdmin(role: string): void {
  if (role !== 'SUPERADMIN')
    throw new ForbiddenException(
      'Solo el administrador de la plataforma puede hacer esto. Usa «Conectar».',
    );
}

/** Quita del cambio lo que solo puede tocar SUPERADMIN (ids y tokens). */
export function stripTechnicalFields<T extends object>(
  role: string,
  dto: T,
): T {
  if (role === 'SUPERADMIN') return dto;
  const out = { ...dto } as Record<string, unknown>;
  for (const k of [
    'pageId',
    'pageAccessToken',
    'igBusinessAccountId',
    'verifyToken',
  ])
    delete out[k];
  return out as T;
}

/** Vuelve a "Funcionando" tras reconectar o renovar el token. */
export function clearHealth(acc: {
  health?: ChannelHealth;
  lastError?: string;
  lastErrorAt?: Date;
  healthNotifiedAt?: Date;
}): void {
  acc.health = 'ok';
  acc.lastError = undefined;
  acc.lastErrorAt = undefined;
  acc.healthNotifiedAt = undefined;
}

/** Error de Graph que significa "el token ya no sirve" (vencido, revocado, contraseña cambiada). */
export function isInvalidTokenError(err: unknown): boolean {
  const e = err as {
    code?: number;
    message?: string;
    body?: { error?: { code?: number } };
  };
  if (e?.code === 190 || e?.body?.error?.code === 190) return true;
  return /\(#?190\)|code[^0-9]*190\b|OAuthException.*(expired|invalid|session)|Error validating access token/i.test(
    String(e?.message ?? err),
  );
}
