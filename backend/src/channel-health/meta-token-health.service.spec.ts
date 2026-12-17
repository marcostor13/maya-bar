import { MetaTokenHealthService } from './meta-token-health.service';
import { isInvalidTokenError } from '../shared/channel-health';
import { MetaApiError } from '../shared/meta-graph.client';

const DAY = 86_400_000;
const NOW = new Date('2026-12-16T08:00:00Z');

type Acc = {
  _id: string;
  tenantId: string;
  label: string;
  pageAccessToken?: string;
  tokenExpiresAt?: Date;
  health?: string;
  lastError?: string;
  healthNotifiedAt?: Date;
  save: jest.Mock;
};

function account(id: string, daysLeft: number, extra: Partial<Acc> = {}): Acc {
  return {
    _id: id,
    tenantId: '6a99b637fa54dd576e1b0c41',
    label: `@cuenta-${id}`,
    pageAccessToken: `tok-${id}`,
    tokenExpiresAt: new Date(NOW.getTime() + daysLeft * DAY),
    health: 'ok',
    save: jest.fn().mockResolvedValue(undefined),
    ...extra,
  };
}

function setup(accounts: Acc[]) {
  const byId = new Map(accounts.map((a) => [a._id, a]));
  const igModel = {
    find: jest.fn((q: { tokenExpiresAt: { $lte: Date } }) => ({
      exec: () =>
        Promise.resolve(
          accounts.filter(
            (a) =>
              a.tokenExpiresAt && a.tokenExpiresAt <= q.tokenExpiresAt.$lte,
          ),
        ),
    })),
    findById: jest.fn((id: string) => ({
      exec: () => Promise.resolve(byId.get(id) ?? null),
    })),
  };
  const userModel = {
    find: jest.fn(() => ({
      select: () => ({
        lean: () => ({
          exec: () => Promise.resolve([{ email: 'admin@empresa.pe' }]),
        }),
      }),
    })),
  };
  const igOauth = { refreshLongLivedToken: jest.fn() };
  const push = { sendToTenant: jest.fn().mockResolvedValue(1) };
  const mail = { sendHtml: jest.fn().mockResolvedValue('id') };
  const service = new MetaTokenHealthService(
    igModel as never,
    {} as never,
    {} as never,
    userModel as never,
    igOauth as never,
    push as never,
    mail as never,
  );
  return { service, igOauth, push, mail, igModel };
}

describe('MetaTokenHealthService (HU116)', () => {
  it('C3: renueva la que vence en 10 días y deja la de 40', async () => {
    const soon = account('a', 10);
    const later = account('b', 40);
    const { service, igOauth } = setup([soon, later]);
    igOauth.refreshLongLivedToken.mockResolvedValue({
      accessToken: 'tok-nuevo',
      expiresIn: 60 * 86400,
    });

    await expect(service.renewInstagramTokens(NOW)).resolves.toEqual({
      renewed: 1,
      failed: 0,
    });
    expect(igOauth.refreshLongLivedToken).toHaveBeenCalledWith('tok-a');
    expect(soon.pageAccessToken).toBe('tok-nuevo');
    expect(soon.tokenExpiresAt?.getTime()).toBe(NOW.getTime() + 60 * DAY);
    expect(later.save).not.toHaveBeenCalled();
  });

  it('C4: si la renovación falla queda "Reconectar" y avisa una sola vez', async () => {
    const acc = account('a', 5);
    const { service, igOauth, push, mail } = setup([acc]);
    igOauth.refreshLongLivedToken.mockRejectedValue(
      new Error('Error validating access token'),
    );

    await service.renewInstagramTokens(NOW);
    expect(acc.health).toBe('needs_reconnect');
    expect(acc.lastError).toContain('Error validating access token');
    expect(push.sendToTenant).toHaveBeenCalledTimes(1);
    expect(mail.sendHtml).toHaveBeenCalledTimes(1);
    expect(mail.sendHtml.mock.calls[0][0]).toMatchObject({
      to: 'admin@empresa.pe',
      subject: expect.stringContaining('Reconecta tu Instagram'),
    });

    await service.renewInstagramTokens(NOW);
    expect(push.sendToTenant).toHaveBeenCalledTimes(1);
    expect(mail.sendHtml).toHaveBeenCalledTimes(1);
  });

  it('C4: un token ya vencido no se intenta renovar: pasa a "Reconectar"', async () => {
    const acc = account('a', -1);
    const { service, igOauth } = setup([acc]);
    await expect(service.renewInstagramTokens(NOW)).resolves.toEqual({
      renewed: 0,
      failed: 1,
    });
    expect(igOauth.refreshLongLivedToken).not.toHaveBeenCalled();
    expect(acc.health).toBe('needs_reconnect');
  });

  it('C5: reconoce el error 190 de Graph', () => {
    expect(isInvalidTokenError({ code: 190, message: 'x' })).toBe(true);
    expect(
      isInvalidTokenError(
        new MetaApiError('Session has expired', 400, { error: { code: 190 } }),
      ),
    ).toBe(true);
    expect(
      isInvalidTokenError(
        new Error('Meta API error (#190): Error validating access token'),
      ),
    ).toBe(true);
    expect(isInvalidTokenError(new Error('(#100) Invalid parameter'))).toBe(
      false,
    );
  });
});
