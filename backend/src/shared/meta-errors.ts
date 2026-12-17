/**
 * Errores típicos al conectar Instagram o Facebook, en lenguaje claro y con la
 * acción a seguir (HU118). Lo que no se reconoce se devuelve tal cual.
 */
const RULES: { test: RegExp; message: string }[] = [
  {
    test: /access_denied|user (denied|cancel)|permissions? error.*denied/i,
    message:
      'Cancelaste la autorización en Meta. Vuelve a pulsar «Conectar» y acepta los permisos.',
  },
  {
    test: /not.*(business|professional|creator) account|unsupported request|account.*(personal|not eligible)/i,
    message:
      'Tu Instagram es una cuenta personal. En la app de Instagram ve a Configuración → Tipo de cuenta y pásala a Profesional (Empresa o Creador), y vuelve a conectar.',
  },
  {
    test: /\(#10\)|does not have (the )?(role|access)|not an admin|must be an? (admin|page admin)|insufficient.*role/i,
    message:
      'Tu usuario de Facebook no administra esa Página. Pide a un administrador de la Página que te dé acceso completo, o que conecte él la cuenta.',
  },
  {
    test: /\(#200\)|permission|scope|not granted|missing.*permission/i,
    message:
      'Faltan permisos. Vuelve a conectar y en el diálogo de Meta deja marcadas todas las Páginas o cuentas y todos los permisos.',
  },
  {
    test: /app (is )?(not active|in development|not live)|development mode|app not set up/i,
    message:
      'La app de Maya en Meta no está disponible en este momento. Escríbenos a soporte.',
  },
  {
    test: /(code|verification code).*(expired|been used|invalid)|authorization code/i,
    message:
      'El enlace de autorización venció. Vuelve a pulsar «Conectar» y termina el proceso sin recargar la página.',
  },
  {
    test: /no autorizaste ninguna p[aá]gina|no pages/i,
    message:
      'No elegiste ninguna Página en el diálogo de Facebook. Vuelve a conectar y marca al menos una.',
  },
];

export function friendlyMetaError(raw: unknown): string {
  const text =
    raw instanceof Error ? raw.message : typeof raw === 'string' ? raw : '';
  for (const r of RULES) if (r.test.test(text)) return r.message;
  return text || 'No se pudo completar la conexión con Meta. Intenta de nuevo.';
}

/**
 * Error al enviar por Instagram o Messenger, en español (HU119). Usa el código
 * de Meta cuando lo trae el error y, si no, el texto.
 */
export function friendlySendError(err: unknown): string {
  const e = err as {
    code?: number;
    subcode?: number;
    body?: { error?: { code?: number; error_subcode?: number } };
    message?: string;
  };
  const code = e?.code ?? e?.body?.error?.code;
  const sub = e?.subcode ?? e?.body?.error?.error_subcode;
  const raw = e?.message ?? String(err);
  if (
    sub === 2018278 ||
    sub === 2534022 ||
    /outside (of )?(the )?allowed window|24.?hour/i.test(raw)
  )
    return 'Pasaron más de 24 h desde el último mensaje del cliente: Meta no permite escribirle hasta que vuelva a escribir.';
  if (
    code === 551 ||
    sub === 2018108 ||
    sub === 2534014 ||
    /isn'?t available|not available right now|no matching user/i.test(raw)
  )
    return 'Esta persona no está disponible: puede que te haya bloqueado o haya borrado su cuenta.';
  if (
    code === 190 ||
    /access token|session has expired|OAuthException/i.test(raw)
  )
    return 'La cuenta perdió el acceso: reconéctala en Configuración → Canales.';
  if (code === 10 || code === 200 || /permission/i.test(raw))
    return 'Meta no dio permiso para enviar este mensaje (falta un permiso o la app no está activa).';
  return raw;
}
