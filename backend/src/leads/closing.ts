const WEEK_MS = 7 * 86_400_000;

/** Rango de cierre estimado de «por cerrar»: hasta dentro de 7 días. */
export const closingBefore = (now = Date.now()) => ({
  $lte: new Date(now + WEEK_MS),
});
