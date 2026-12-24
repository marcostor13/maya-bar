const DAY = 86_400_000;
/** Perú no cambia de hora: siempre UTC-5. */
const LIMA_OFFSET = 5 * 3_600_000;

/** Plazo de respuesta de la Ley 31435: 15 días hábiles, sin prórroga. */
export const RESPONSE_BUSINESS_DAYS = 15;

/** Año calendario en Lima (el correlativo se reinicia el 1 de enero de allí). */
export const limaYear = (d: Date) =>
  new Date(d.getTime() - LIMA_OFFSET).getUTCFullYear();

/**
 * Fin (23:59:59 de Lima) del enésimo día hábil posterior a `from`. No descuenta
 * feriados: la fecha interna cae antes que la legal, nunca después.
 */
export function addBusinessDays(from: Date, days: number): Date {
  const lima = new Date(from.getTime() - LIMA_OFFSET);
  let t = Date.UTC(
    lima.getUTCFullYear(),
    lima.getUTCMonth(),
    lima.getUTCDate(),
  );
  for (let left = days; left > 0; ) {
    t += DAY;
    const dow = new Date(t).getUTCDay();
    if (dow !== 0 && dow !== 6) left--;
  }
  return new Date(t + LIMA_OFFSET + DAY - 1000);
}
