import { generateKeyPairSync } from 'node:crypto';
import { domainOf, GscClient } from './gsc.client';

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const sa = {
  client_email: 'monitor@proyecto.iam.gserviceaccount.com',
  private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

describe('GscClient: verificación por DNS de la cuenta de servicio', () => {
  const fetchMock = jest.fn<Promise<Response>, [string, RequestInit?]>();
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock;
  });

  it('domainOf solo acepta propiedades de dominio', () => {
    expect(domainOf('sc-domain:MayaCRM.site')).toBe('mayacrm.site');
    expect(() => domainOf('https://mayacrm.site/')).toThrow(
      'propiedad de dominio',
    );
  });

  it('pide el token TXT con los permisos de verificación', async () => {
    fetchMock
      .mockResolvedValueOnce(json(200, { access_token: 'at' }))
      .mockResolvedValueOnce(
        json(200, { token: 'google-site-verification=abc' }),
      );

    await expect(
      new GscClient().verificationToken(sa, 'mayacrm.site'),
    ).resolves.toBe('google-site-verification=abc');

    const assertion = new URLSearchParams(
      fetchMock.mock.calls[0][1]!.body as string,
    ).get('assertion')!;
    const claims = JSON.parse(
      Buffer.from(assertion.split('.')[1], 'base64url').toString(),
    ) as { scope: string; iss: string };
    expect(claims.iss).toBe(sa.client_email);
    expect(claims.scope).toContain('auth/siteverification');
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe('https://www.googleapis.com/siteVerification/v1/token');
    expect(JSON.parse(init!.body as string)).toEqual({
      site: { type: 'INET_DOMAIN', identifier: 'mayacrm.site' },
      verificationMethod: 'DNS_TXT',
    });
  });

  it('verifica el dominio y agrega la propiedad sc-domain', async () => {
    fetchMock
      .mockResolvedValueOnce(json(200, { access_token: 'at' }))
      .mockResolvedValueOnce(json(200, { id: 'dns://mayacrm.site' }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    await new GscClient().verifyDomain(sa, 'mayacrm.site');

    expect(fetchMock.mock.calls[1][0]).toContain(
      'webResource?verificationMethod=DNS_TXT',
    );
    const [addUrl, addInit] = fetchMock.mock.calls[2];
    expect(addUrl).toBe(
      'https://www.googleapis.com/webmasters/v3/sites/sc-domain%3Amayacrm.site',
    );
    expect(addInit!.method).toBe('PUT');
  });

  it('sin el TXT devuelve el motivo de Google y no agrega la propiedad', async () => {
    fetchMock
      .mockResolvedValueOnce(json(200, { access_token: 'at' }))
      .mockResolvedValueOnce(
        json(400, {
          error: {
            message: 'The necessary verification token could not be found',
          },
        }),
      );

    await expect(
      new GscClient().verifyDomain(sa, 'mayacrm.site'),
    ).rejects.toThrow(/registro TXT.*HTTP 400.*verification token/);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
