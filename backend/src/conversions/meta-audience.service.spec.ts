import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Types } from 'mongoose';
import {
  AUDIENCE_BATCH,
  MetaAudienceService,
  sha256,
} from './meta-audience.service';
import { MetaAudienceDto } from './dto/meta-audience.dto';
import { MetaApiError } from '../shared/meta-graph.client';

const tenantId = new Types.ObjectId();
const accountId = new Types.ObjectId();

function query(result: unknown) {
  const q: any = { exec: jest.fn().mockResolvedValue(result) };
  for (const m of ['select', 'lean']) q[m] = jest.fn().mockReturnValue(q);
  return q;
}

describe('MetaAudienceService (HU113)', () => {
  let account: any;
  let waModel: any;
  let customerModel: any;
  let leadModel: any;
  let graph: { get: jest.Mock; post: jest.Mock };
  let service: MetaAudienceService;

  function setBuyers(phones: (string | undefined)[]) {
    leadModel.distinct.mockReturnValue(
      query(phones.map(() => new Types.ObjectId())),
    );
    customerModel.find.mockReturnValue(
      query(phones.map((phone) => ({ phone }))),
    );
  }

  beforeEach(() => {
    account = {
      _id: accountId,
      tenantId,
      waAccessToken: 'tok',
      metaAudience: undefined,
      markModified: jest.fn(),
      save: jest.fn().mockResolvedValue(undefined),
    };
    waModel = {
      findOne: jest.fn().mockReturnValue(query(account)),
      find: jest.fn().mockReturnValue(query([account])),
    };
    customerModel = { find: jest.fn() };
    leadModel = { distinct: jest.fn() };
    graph = {
      get: jest.fn().mockResolvedValue({
        data: [{ account_id: '123456', name: 'Maya CRM', account_status: 1 }],
      }),
      post: jest
        .fn()
        .mockImplementation((path: string) =>
          Promise.resolve(
            path.endsWith('/customaudiences') ? { id: 'aud1' } : {},
          ),
        ),
    };
    setBuyers(['+51 999 888 777']);
    service = new MetaAudienceService(
      waModel,
      customerModel,
      leadModel,
      graph as any,
    );
  });

  it('C1: lista las cuentas publicitarias del token del número', async () => {
    const list = await service.adAccounts(String(accountId), String(tenantId));
    expect(graph.get).toHaveBeenCalledWith(
      '/me/adaccounts',
      expect.objectContaining({ accessToken: 'tok' }),
    );
    expect(list).toEqual([{ id: '123456', name: 'Maya CRM', status: 1 }]);
  });

  it('C2: al activar crea el público en la cuenta elegida y lo guarda', async () => {
    const view = await service.configure(String(accountId), String(tenantId), {
      enabled: true,
      adAccountId: 'act_123456',
    });
    expect(graph.post).toHaveBeenCalledWith(
      '/act_123456/customaudiences',
      expect.objectContaining({
        json: expect.objectContaining({
          subtype: 'CUSTOM',
          customer_file_source: 'USER_PROVIDED_ONLY',
        }),
      }),
    );
    expect(view).toMatchObject({
      enabled: true,
      adAccountId: '123456',
      adAccountName: 'Maya CRM',
      audienceId: 'aud1',
      uploaded: 1,
    });
  });

  it('C2: reactivar con la misma cuenta reutiliza el público', async () => {
    account.metaAudience = {
      enabled: false,
      adAccountId: '123456',
      audienceId: 'aud0',
    };
    await service.configure(String(accountId), String(tenantId), {
      enabled: true,
    });
    expect(graph.post).not.toHaveBeenCalledWith(
      expect.stringMatching(/customaudiences$/),
      expect.anything(),
    );
    expect(graph.post).toHaveBeenCalledWith('/aud0/users', expect.anything());
  });

  it('C3: solo envía hashes SHA-256 del teléfono normalizado', async () => {
    setBuyers(['+51 999 888 777', '999888777', undefined, 'abc']);
    await service.configure(String(accountId), String(tenantId), {
      enabled: true,
      adAccountId: '123456',
    });
    const upload = graph.post.mock.calls.find(([p]) => p === '/aud1/users')!;
    const payload = upload[1].json.payload;
    expect(payload.schema).toBe('PHONE_SHA256');
    // El mismo número escrito de dos formas cuenta una vez.
    expect(payload.data).toEqual([sha256('51999888777')]);
    expect(payload.data[0]).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(upload)).not.toContain('999888777');
  });

  it('C4: sube en lotes y guarda cantidad y fecha', async () => {
    const phones = Array.from(
      { length: AUDIENCE_BATCH + 2000 },
      (_, i) => `+51 9${String(i).padStart(8, '0')}`,
    );
    setBuyers(phones);
    account.metaAudience = {
      enabled: true,
      adAccountId: '123456',
      audienceId: 'aud1',
    };
    await service.syncNow(String(accountId), String(tenantId));
    const uploads = graph.post.mock.calls.filter(([p]) => p === '/aud1/users');
    expect(uploads).toHaveLength(2);
    expect(uploads[0][1].json.payload.data).toHaveLength(AUDIENCE_BATCH);
    expect(account.metaAudience.uploaded).toBe(AUDIENCE_BATCH + 2000);
    expect(account.metaAudience.lastSyncAt).toBeInstanceOf(Date);
  });

  it('C5: un rechazo por términos queda guardado con el enlace y no lanza', async () => {
    account.metaAudience = {
      enabled: true,
      adAccountId: '123456',
      audienceId: 'aud1',
    };
    graph.post.mockRejectedValue(
      new MetaApiError(
        'You must accept the Custom Audience terms of service',
        400,
      ),
    );
    await expect(service.syncAll()).resolves.toBeUndefined();
    expect(account.metaAudience.lastError).toContain(
      'customaudiences/tos/?act=123456',
    );
  });

  it('C5: si Meta rechaza crear el público, se explica al usuario', async () => {
    graph.post.mockRejectedValue(
      new MetaApiError('(#200) Requires ads_management permission', 403),
    );
    await expect(
      service.configure(String(accountId), String(tenantId), {
        enabled: true,
        adAccountId: '123456',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('C6: desactivar deja de sincronizar', async () => {
    account.metaAudience = {
      enabled: true,
      adAccountId: '123456',
      audienceId: 'aud1',
    };
    const view = await service.configure(String(accountId), String(tenantId), {
      enabled: false,
    });
    expect(view).toMatchObject({ enabled: false, audienceId: 'aud1' });
    await service.sync(account);
    expect(graph.post).not.toHaveBeenCalled();
    expect(waModel.find.mock.calls.length).toBe(0);
  });

  it('C7: el DTO rechaza cuentas publicitarias inválidas', async () => {
    const errors = async (body: object) =>
      (await validate(plainToInstance(MetaAudienceDto, body))).length;
    expect(await errors({ enabled: true, adAccountId: 'act_abc' })).toBe(1);
    expect(await errors({ enabled: 'si' })).toBe(1);
    expect(await errors({ enabled: true, adAccountId: 'act_123456' })).toBe(0);
    expect(await errors({ enabled: true, adAccountId: '123456' })).toBe(0);
  });

  it('busca la cuenta solo en el tenant del usuario', async () => {
    waModel.findOne.mockReturnValue(query(null));
    await expect(
      service.adAccounts(String(accountId), String(new Types.ObjectId())),
    ).rejects.toThrow('no encontrada');
  });
});
