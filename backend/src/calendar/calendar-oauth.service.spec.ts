import {
  CalendarOAuthService,
  MissingCalendarScopesError,
} from './calendar-oauth.service';

const env: Record<string, string> = {
  GOOGLE_OAUTH_CLIENT_ID: 'gid',
  GOOGLE_OAUTH_CLIENT_SECRET: 'gsecret',
  MICROSOFT_OAUTH_CLIENT_ID: 'mid',
  MICROSOFT_OAUTH_CLIENT_SECRET: 'msecret',
  PUBLIC_API_URL: 'https://api.maya.test/',
  JWT_SECRET: 'jwt',
};
const config = {
  get: (k: string) => env[k],
  getOrThrow: (k: string) => env[k],
};

describe('CalendarOAuthService', () => {
  const svc = new CalendarOAuthService(config as never);
  const scopes = (url: string) =>
    new URL(url).searchParams.get('scope')!.split(' ');

  it('Google pide crear eventos y leer ocupado/libre, con refresh token', () => {
    const url = svc.buildAuthorizeUrl('google', 'tenant-1');
    expect(scopes(url)).toEqual(
      expect.arrayContaining([
        'https://www.googleapis.com/auth/calendar.events',
        'https://www.googleapis.com/auth/calendar.freebusy',
      ]),
    );
    const q = new URL(url).searchParams;
    expect(q.get('access_type')).toBe('offline');
    expect(q.get('redirect_uri')).toBe(
      'https://api.maya.test/calendar/oauth/google/callback',
    );
  });

  it('Microsoft pide Calendars.ReadWrite (lee y crea) y offline_access', () => {
    const url = svc.buildAuthorizeUrl('microsoft', 'tenant-1');
    expect(scopes(url)).toEqual(
      expect.arrayContaining([
        'offline_access',
        'https://graph.microsoft.com/Calendars.ReadWrite',
      ]),
    );
  });

  it('el state firmado solo vale para su proveedor y tenant', () => {
    const state = new URL(
      svc.buildAuthorizeUrl('google', 'tenant-1', 'user-1'),
    ).searchParams.get('state')!;
    expect(svc.verifyState(state, 'google')).toEqual({
      tenantId: 'tenant-1',
      userId: 'user-1',
      provider: 'google',
    });
    expect(svc.verifyState(state, 'microsoft')).toBeNull();
    expect(svc.verifyState(`${state}x`, 'google')).toBeNull();
  });

  describe('permisos concedidos', () => {
    const EVENTS = 'https://www.googleapis.com/auth/calendar.events';
    const FREEBUSY = 'https://www.googleapis.com/auth/calendar.freebusy';
    let fetchSpy: jest.SpyInstance;
    const answer = (scope?: string) =>
      fetchSpy.mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({ access_token: 'a', refresh_token: 'r', scope }),
      });

    beforeEach(() => {
      fetchSpy = jest.spyOn(global, 'fetch');
    });
    afterEach(() => fetchSpy.mockRestore());

    it.each([
      ['ninguno', 'openid email'],
      ['solo eventos', `openid ${EVENTS}`],
      ['solo disponibilidad', `openid ${FREEBUSY}`],
    ])('rechaza Google con %s marcado', async (_, scope) => {
      answer(scope);
      await expect(svc.exchangeCode('google', 'c')).rejects.toBeInstanceOf(
        MissingCalendarScopesError,
      );
    });

    it('acepta Google con los dos permisos', async () => {
      answer(`openid ${FREEBUSY} ${EVENTS}`);
      const tokens = await svc.exchangeCode('google', 'c');
      expect(tokens.refreshToken).toBe('r');
      expect(tokens).not.toHaveProperty('scope');
    });

    it('no exige los permisos de Google a Microsoft', async () => {
      answer('Calendars.ReadWrite User.Read');
      await expect(svc.exchangeCode('microsoft', 'c')).resolves.toMatchObject({
        accessToken: 'a',
      });
    });
  });
});
