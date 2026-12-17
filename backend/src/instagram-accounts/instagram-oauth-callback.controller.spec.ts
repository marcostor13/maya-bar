import { InstagramOAuthCallbackController } from './instagram-oauth-callback.controller';
import { ConversationsService } from '../conversations/conversations.service';
import { MetaApiError } from '../shared/meta-graph.client';

describe('Callback OAuth de Instagram (HU116)', () => {
  it('C6: si no hay token largo no crea la cuenta y vuelve con el motivo', async () => {
    const accounts = { upsertFromOAuth: jest.fn() };
    const oauth = {
      verifyState: jest.fn().mockReturnValue({ tenantId: 't1' }),
      exchangeCodeForToken: jest
        .fn()
        .mockResolvedValue({ userId: '178', accessToken: 'corto' }),
      exchangeForLongLivedToken: jest
        .fn()
        .mockRejectedValue(new Error('Unsupported request')),
      fetchProfile: jest.fn().mockResolvedValue({ userId: '178' }),
    };
    const controller = new InstagramOAuthCallbackController(
      accounts as never,
      oauth as never,
      { get: () => 'https://app.test' } as never,
    );
    const res = { redirect: jest.fn() };

    await controller.callback('code', 'state', '', res as never);

    expect(accounts.upsertFromOAuth).not.toHaveBeenCalled();
    const url = new URL(res.redirect.mock.calls[0][0] as string);
    expect(url.searchParams.get('ig_oauth')).toBe('error');
    expect(url.searchParams.get('reason')).toBeTruthy();
  });
});

describe('Envío con token inválido (HU116)', () => {
  const flag = (svc: unknown, ch: string, id: string, err: unknown) =>
    (
      svc as {
        flagInvalidToken: (c: string, i: string, e: unknown) => Promise<never>;
      }
    ).flagInvalidToken(ch, id, err);

  it('C5: el error 190 marca la cuenta y el error se sigue propagando', async () => {
    const tokenHealth = { markNeedsReconnect: jest.fn() };
    const svc = Object.assign(Object.create(ConversationsService.prototype), {
      tokenHealth,
    });
    const err = new MetaApiError('Session has expired', 400, {
      error: { code: 190 },
    });
    // Se relanza traducido al español (HU119).
    await expect(flag(svc, 'instagram', 'acc1', err)).rejects.toThrow(
      'La cuenta perdió el acceso',
    );
    expect(tokenHealth.markNeedsReconnect).toHaveBeenCalledWith(
      'instagram',
      'acc1',
      expect.stringContaining('Session has expired'),
    );

    const other = new MetaApiError('(#100) bad', 400, { error: { code: 100 } });
    await expect(flag(svc, 'messenger', 'acc2', other)).rejects.toThrow(
      '(#100) bad',
    );
    expect(tokenHealth.markNeedsReconnect).toHaveBeenCalledTimes(1);
  });
});
