import { friendlyMetaError, friendlySendError } from './meta-errors';

describe('Errores de Meta en lenguaje claro (HU118, C6)', () => {
  it.each([
    ['access_denied', /Cancelaste la autorización/],
    ['Unsupported request - method type: get', /cuenta personal/],
    ['(#10) The user does not have the role', /no administra esa Página/],
    ['(#200) Requires pages_messaging permission', /Faltan permisos/],
    ['App not active: This app is in development mode', /no está disponible/],
    ['This authorization code has expired', /venció/],
    ['No autorizaste ninguna página', /No elegiste ninguna Página/],
  ])('%s', (raw, expected) => {
    expect(friendlyMetaError(new Error(raw))).toMatch(expected);
  });

  it('lo desconocido se devuelve tal cual, y sin texto un mensaje genérico', () => {
    expect(friendlyMetaError('Algo raro')).toBe('Algo raro');
    expect(friendlyMetaError(undefined)).toMatch(/No se pudo completar/);
  });
});

describe('friendlySendError (HU119)', () => {
  const meta = (code: number, sub?: number, message = 'x') =>
    Object.assign(new Error(message), {
      body: { error: { code, error_subcode: sub } },
    });

  it('traduce ventana vencida, usuario no disponible y token inválido', () => {
    expect(friendlySendError(meta(10, 2018278))).toContain('más de 24 h');
    expect(friendlySendError(meta(551))).toContain('no está disponible');
    expect(friendlySendError(meta(190))).toContain('reconéctala');
    expect(friendlySendError(meta(200))).toContain('permiso');
  });

  it('lo desconocido se devuelve tal cual', () => {
    expect(friendlySendError(new Error('(#100) raro'))).toBe('(#100) raro');
  });
});
