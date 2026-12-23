import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { ContentOAuthService, META_SCOPES } from './oauth';
import { ContentOAuthCallbackController } from './oauth.controller';
import type { AutopilotService } from './autopilot.service';

const ENV: Record<string, string> = {
  JWT_SECRET: 'test-secret',
  PUBLIC_API_URL: 'https://api.test/',
  FRONTEND_URL: 'https://web.test',
  FACEBOOK_APP_ID: 'fb-app',
  FACEBOOK_APP_SECRET: 'fb-secret',
};
const config = {
  get: (k: string) => ENV[k],
  getOrThrow: (k: string) => ENV[k],
} as unknown as ConfigService;

function setup(current?: string) {
  const autopilot = {
    appCredentials: jest.fn((p: string) =>
      Promise.resolve({
        clientId: `${p}-id`,
        clientSecret: `${p}-secret`,
      }),
    ),
    accountOf: jest.fn(() => Promise.resolve(current)),
    connect: jest.fn(() => Promise.resolve()),
  };
  const svc = new ContentOAuthService(
    config,
    autopilot as unknown as AutopilotService,
  );
  return { svc, autopilot };
}

type Reply = { status?: number; body: unknown };
function mockFetch(routes: [RegExp, Reply][]) {
  const calls: { url: string; init?: RequestInit }[] = [];
  global.fetch = jest.fn((url: string | URL, init?: RequestInit) => {
    const u = String(url);
    calls.push({ url: u, init });
    const hit = routes.find(([re]) => re.test(u));
    if (!hit) throw new Error(`fetch inesperado: ${u}`);
    const [, r] = hit;
    return Promise.resolve({
      ok: (r.status ?? 200) < 400,
      status: r.status ?? 200,
      json: () => Promise.resolve(r.body),
    } as unknown as globalThis.Response);
  });
  return calls;
}

const params = (url: string) => new URL(url).searchParams;

describe('ContentOAuthService («Conectar» del piloto automático)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('el state va firmado, ligado a la red y vence', () => {
    const { svc } = setup();
    const st = svc.signState({ provider: 'linkedin', mode: 'member' });
    expect(svc.verifyState(st, 'linkedin')).toEqual({
      provider: 'linkedin',
      mode: 'member',
    });
    expect(svc.verifyState(st, 'tiktok')).toBeNull();
    expect(
      svc.verifyState(
        // El primer carácter de la firma: el último lleva bits de relleno que no cambian los bytes.
        st.replace(/\.(.)/, (_, c) => (c === 'A' ? '.B' : '.A')),
        'linkedin',
      ),
    ).toBeNull();
    expect(svc.verifyState('basura', 'linkedin')).toBeNull();
    jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 16 * 60 * 1000);
    expect(svc.verifyState(st, 'linkedin')).toBeNull();
  });

  it('arma la URL de autorización de cada red con su redirect y permisos', async () => {
    const { svc } = setup();
    const meta = params(await svc.start('meta'));
    expect(meta.get('client_id')).toBe('fb-app');
    expect(meta.get('redirect_uri')).toBe(
      'https://api.test/content-oauth/meta/callback',
    );
    expect(meta.get('scope')).toBe(META_SCOPES.join(','));

    const li = params(await svc.start('linkedin'));
    expect(li.get('client_id')).toBe('linkedin-id');
    expect(li.get('scope')).toContain('w_organization_social');
    expect(params(await svc.start('linkedin', 'member')).get('scope')).toBe(
      'openid profile w_member_social',
    );

    const tt = params(await svc.start('tiktok'));
    expect(tt.get('client_key')).toBe('tiktok-id');
    expect(tt.get('scope')).toBe('user.info.basic,video.upload');
    expect(params(await svc.start('tiktok', 'direct')).get('scope')).toContain(
      'video.publish',
    );

    const yt = params(await svc.start('youtube'));
    expect(yt.get('access_type')).toBe('offline');
    expect(yt.get('scope')).toContain('youtube.upload');
    expect(yt.get('redirect_uri')).toBe(
      'https://api.test/content-oauth/youtube/callback',
    );
  });

  it('Meta: canjea, alarga el token y conecta la Página Maya y su Instagram', async () => {
    const { svc, autopilot } = setup();
    const calls = mockFetch([
      [/fb_exchange_token/, { body: { access_token: 'long' } }],
      [/oauth\/access_token/, { body: { access_token: 'short' } }],
      [
        /me\/accounts/,
        {
          body: {
            data: [
              { id: '1', name: 'Otra', access_token: 'p1' },
              {
                id: '2',
                name: 'Maya CRM',
                access_token: 'p2',
                instagram_business_account: {
                  id: 'ig9',
                  username: 'mayacrmperu',
                },
              },
            ],
          },
        },
      ],
    ]);
    const name = await svc.finish('meta', 'code', { provider: 'meta' });
    expect(name).toBe('Maya CRM + @mayacrmperu');
    expect(params(calls[0].url).get('code')).toBe('code');
    expect(params(calls[1].url).get('fb_exchange_token')).toBe('short');
    expect(
      (calls[2].init?.headers as Record<string, string>).Authorization,
    ).toBe('Bearer long');
    expect(autopilot.connect).toHaveBeenCalledWith('facebook', {
      accountId: '2',
      accountName: 'Maya CRM',
      secret: { token: 'p2' },
    });
    expect(autopilot.connect).toHaveBeenCalledWith('instagram', {
      accountId: 'ig9',
      accountName: '@mayacrmperu',
      secret: { token: 'p2' },
    });
  });

  it('Meta: respeta la Página ya elegida y falla si no autorizaste ninguna', async () => {
    const { svc, autopilot } = setup('1');
    mockFetch([
      [/fb_exchange_token/, { body: { access_token: 'long' } }],
      [/oauth\/access_token/, { body: { access_token: 'short' } }],
      [
        /me\/accounts/,
        {
          body: {
            data: [
              { id: '1', name: 'Otra', access_token: 'p1' },
              { id: '2', name: 'Maya CRM', access_token: 'p2' },
            ],
          },
        },
      ],
    ]);
    await svc.finish('meta', 'c', { provider: 'meta' });
    expect(autopilot.connect).toHaveBeenCalledTimes(1);
    expect(autopilot.connect).toHaveBeenCalledWith(
      'facebook',
      expect.objectContaining({ accountId: '1' }),
    );

    mockFetch([
      [/fb_exchange_token/, { body: { access_token: 'long' } }],
      [/oauth\/access_token/, { body: { access_token: 'short' } }],
      [/me\/accounts/, { body: { data: [] } }],
    ]);
    await expect(svc.finish('meta', 'c', { provider: 'meta' })).rejects.toThrow(
      'ninguna Página',
    );
  });

  it('LinkedIn: empresa por organizationAcls y persona por userinfo', async () => {
    const { svc, autopilot } = setup();
    mockFetch([
      [/accessToken/, { body: { access_token: 'li', expires_in: 5184000 } }],
      [
        /organizationAcls/,
        { body: { elements: [{ organization: 'urn:li:organization:77' }] } },
      ],
      [/organizations\/77/, { body: { localizedName: 'Maya CRM' } }],
    ]);
    expect(
      await svc.finish('linkedin', 'c', {
        provider: 'linkedin',
        mode: 'organization',
      }),
    ).toBe('Maya CRM');
    expect(autopilot.connect).toHaveBeenLastCalledWith(
      'linkedin',
      expect.objectContaining({
        accountId: 'urn:li:organization:77',
        secret: expect.objectContaining({ token: 'li' }),
      }),
    );

    mockFetch([
      [/accessToken/, { body: { access_token: 'li2', expires_in: 100 } }],
      [/userinfo/, { body: { sub: 'abc', name: 'Marcos' } }],
    ]);
    await svc.finish('linkedin', 'c', { provider: 'linkedin', mode: 'member' });
    expect(autopilot.connect).toHaveBeenLastCalledWith(
      'linkedin',
      expect.objectContaining({
        accountId: 'urn:li:person:abc',
        accountName: 'Marcos',
      }),
    );
  });

  it('TikTok y YouTube guardan el refresh token con las credenciales de la app', async () => {
    const { svc, autopilot } = setup();
    mockFetch([
      [
        /oauth\/token/,
        { body: { access_token: 'at', refresh_token: 'rt', open_id: 'oid' } },
      ],
      [
        /user\/info/,
        { body: { data: { user: { display_name: 'mayacrmperu' } } } },
      ],
    ]);
    await svc.finish('tiktok', 'c', { provider: 'tiktok', mode: 'inbox' });
    expect(autopilot.connect).toHaveBeenLastCalledWith('tiktok', {
      accountId: 'oid',
      accountName: 'mayacrmperu',
      tiktokMode: 'inbox',
      secret: {
        clientKey: 'tiktok-id',
        clientSecret: 'tiktok-secret',
        refreshToken: 'rt',
      },
    });

    mockFetch([
      [
        /oauth2\.googleapis/,
        { body: { access_token: 'g', refresh_token: 'grt' } },
      ],
      [
        /youtube\/v3\/channels/,
        { body: { items: [{ id: 'UCmaya', snippet: { title: 'Maya CRM' } }] } },
      ],
    ]);
    expect(await svc.finish('youtube', 'c', { provider: 'youtube' })).toBe(
      'Maya CRM',
    );
    expect(autopilot.connect).toHaveBeenLastCalledWith('youtube', {
      accountId: 'UCmaya',
      accountName: 'Maya CRM',
      secret: {
        clientId: 'youtube-id',
        clientSecret: 'youtube-secret',
        refreshToken: 'grt',
      },
    });

    mockFetch([[/oauth2\.googleapis/, { body: { access_token: 'g' } }]]);
    await expect(
      svc.finish('youtube', 'c', { provider: 'youtube' }),
    ).rejects.toThrow('refresh token');
  });

  it('el callback vuelve al panel con el resultado y rechaza un state inválido', async () => {
    const { svc } = setup();
    const finish = jest.spyOn(svc, 'finish').mockResolvedValue('Maya CRM');
    const ctrl = new ContentOAuthCallbackController(svc);
    const res = { redirect: jest.fn() } as unknown as Response & {
      redirect: jest.Mock;
    };

    await ctrl.callback(
      'youtube',
      'c',
      svc.signState({ provider: 'youtube' }),
      '',
      '',
      res,
    );
    expect(res.redirect).toHaveBeenLastCalledWith(
      'https://web.test/admin/contenido?tab=redes&oauth=ok&provider=youtube&account=Maya+CRM',
    );

    await ctrl.callback('youtube', 'c', 'falso', '', '', res);
    expect(String(res.redirect.mock.lastCall?.[0])).toContain('oauth=error');
    expect(finish).toHaveBeenCalledTimes(1);

    await ctrl.callback(
      'youtube',
      '',
      svc.signState({ provider: 'youtube' }),
      'access_denied',
      'El usuario canceló',
      res,
    );
    expect(String(res.redirect.mock.lastCall?.[0])).toContain(
      'El+usuario+cancel',
    );
  });
});
