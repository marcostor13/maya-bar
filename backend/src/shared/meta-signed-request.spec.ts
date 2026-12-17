import { buildSignedRequest, parseSignedRequest } from './meta-signed-request';

describe('signed_request de Meta (HU117)', () => {
  const payload = {
    algorithm: 'HMAC-SHA256',
    user_id: '123',
    issued_at: Math.floor(Date.now() / 1000),
  };

  it('acepta la firma con cualquiera de los secretos dados', () => {
    const sr = buildSignedRequest(payload, 'b');
    expect(parseSignedRequest(sr, [undefined, 'a', 'b'])).toMatchObject({
      user_id: '123',
    });
  });

  it('rechaza firma ajena, algoritmo distinto, formato roto o sin user_id', () => {
    expect(
      parseSignedRequest(buildSignedRequest(payload, 'x'), ['a']),
    ).toBeNull();
    expect(
      parseSignedRequest(
        buildSignedRequest({ ...payload, algorithm: 'MD5' }, 'a'),
        ['a'],
      ),
    ).toBeNull();
    expect(
      parseSignedRequest(
        buildSignedRequest({ algorithm: 'HMAC-SHA256' }, 'a'),
        ['a'],
      ),
    ).toBeNull();
    expect(parseSignedRequest('sin-punto', ['a'])).toBeNull();
    expect(parseSignedRequest(undefined, ['a'])).toBeNull();
    expect(
      parseSignedRequest(buildSignedRequest(payload, 'a'), [undefined]),
    ).toBeNull();
  });

  it('rechaza un aviso viejo (reenvío capturado) y acepta uno reciente', () => {
    const now = Math.floor(Date.now() / 1000);
    const old = {
      algorithm: 'HMAC-SHA256',
      user_id: '1',
      issued_at: now - 3 * 86400,
    };
    const fresh = {
      algorithm: 'HMAC-SHA256',
      user_id: '1',
      issued_at: now - 60,
    };
    expect(parseSignedRequest(buildSignedRequest(old, 'a'), ['a'])).toBeNull();
    expect(
      parseSignedRequest(buildSignedRequest(fresh, 'a'), ['a'])?.user_id,
    ).toBe('1');
  });
});
