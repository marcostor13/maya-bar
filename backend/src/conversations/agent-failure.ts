import {
  AiCreditsException,
  NO_CREDITS_MESSAGE,
} from '../billing/ai-credits.service';

/**
 * Por qué no respondió el agente, dicho para quien atiende la bandeja (HU148).
 * El texto del proveedor va al log: puede traer parte de la clave.
 */
export function agentFailureReason(err: unknown): string {
  if (err instanceof AiCreditsException) return NO_CREDITS_MESSAGE;
  const msg = err instanceof Error ? err.message : String(err);
  if (/API usage limits/i.test(msg))
    return 'La cuenta de IA llegó a su tope de gasto. Súbelo en la cuenta de tu proveedor y vuelve a intentarlo.';
  if (/insufficient|balance|quota|billing/i.test(msg))
    return 'La cuenta de IA se quedó sin saldo. Recárgala con tu proveedor y vuelve a intentarlo.';
  if (
    /credential|authenticat|unauthori|api[ _-]?key|permission|no configurad/i.test(
      msg,
    )
  )
    return 'La clave de IA no es válida o falta. Cámbiala en Configuración y vuelve a intentarlo.';
  if (
    /rate[ _-]?limit|overloaded|time[ -]?out|aborted|\b(429|503|529)\b/i.test(
      msg,
    )
  )
    return 'El proveedor de IA está saturado. Vuelve a intentarlo en unos minutos.';
  return 'El agente no pudo generar la respuesta. Vuelve a intentarlo.';
}
