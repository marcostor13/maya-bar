import { HttpException } from '@nestjs/common';
import { AiCreditsException } from '../../billing/ai-credits.service';

/**
 * Qué le pasa a la IA (HU150):
 * - `auth`, `credit`, `limit`: la cuenta; falla todo lo que use esa clave.
 * - `model`, `request`: solo ese modelo o ese tipo de petición.
 * - `busy`: pasajero; solo importa si se repite.
 */
export type AiFailureKind =
  | 'auth'
  | 'credit'
  | 'limit'
  | 'model'
  | 'request'
  | 'busy';

/** Anota el estado HTTP del proveedor en el error, sin cambiar su mensaje. */
export function withProviderStatus<E extends Error>(err: E, status: number): E {
  return Object.assign(err, { providerStatus: status });
}

function statusOf(err: unknown): number | undefined {
  const e = err as { providerStatus?: unknown; status?: unknown };
  if (typeof e?.providerStatus === 'number') return e.providerStatus;
  // Los errores del SDK de Anthropic traen `status`; los de Nest también, pero
  // es el nuestro, no el del proveedor.
  if (!(err instanceof HttpException) && typeof e?.status === 'number')
    return e.status;
  return undefined;
}

/**
 * Clasifica un fallo del proveedor. `null` si no es una caída de la IA: créditos
 * de Maya agotados, falta de configuración o un error propio.
 */
export function classifyAiFailure(
  err: unknown,
  provider?: string,
): AiFailureKind | null {
  if (err instanceof AiCreditsException) return null;
  const status = statusOf(err);
  const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err);
  if (status === undefined && !/ (API|embeddings) error: /.test(msg))
    return /fetch failed|timeout|timed out|abort|connection error|ECONN|ENOTFOUND|EAI_AGAIN|socket hang up/i.test(
      msg,
    )
      ? 'busy'
      : null;

  if (/API usage limits|spend(ing)? (limit|cap)/i.test(msg)) return 'limit';
  // Un 429 es el límite por minuto, que se pasa solo, aunque su texto hable de
  // facturación o (en Gemini) de «quota». Salvo que diga que no hay saldo.
  if (
    status === 429 &&
    (provider === 'gemini' ||
      !/insufficient_quota|exceeded your current quota|credit balance/i.test(
        msg,
      ))
  )
    return 'busy';
  if (
    status === 402 ||
    /insufficient[_ ](quota|balance|credit|funds)|credit balance|exceeded your current quota|billing/i.test(
      msg,
    )
  )
    return 'credit';
  if (
    /model[^{}]{0,80}(not[_ ]found|not exist|deprecated|retired|decommissioned|not have access)|not have access to model|not_found_error/i.test(
      msg,
    )
  )
    return 'model';
  // La clave vale, pero no para esa función.
  if (/missing scopes/i.test(msg)) return 'request';
  if (
    status === 401 ||
    /authentication|unauthori[sz]ed|invalid[^"]{0,20}key|api[ _-]?key[^"]{0,20}(not valid|invalid|expired|revoked|disabled|leaked)/i.test(
      msg,
    )
  )
    return 'auth';
  if (
    status === 408 ||
    status === 409 ||
    status === 429 ||
    (status !== undefined && status >= 500) ||
    /overloaded|rate[ _-]?limit/i.test(msg)
  )
    return 'busy';
  return status === 404 ? 'model' : 'request';
}

/**
 * Rechazos que dependen de esa conversación (muy larga, contenido filtrado) y no
 * de la IA: solo importan si se repiten.
 */
export function isOneOffRejection(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /too long|context (length|window)|maximum context|too many tokens|content[ _-]?(filter|management|policy)|usage policy|safety/i.test(
    msg,
  );
}

/** Primeros caracteres del error para el log, sin claves. */
export function redactAiError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  return msg
    .replace(/\b(sk|pk|rk)-[\w*.-]+/gi, '***')
    .replace(/\bAIza[\w*.-]+/g, '***')
    .replace(/([?&]key=)[^&\s"']+/gi, '$1***')
    .replace(/[\w-]{32,}/g, '***')
    .slice(0, 300);
}
