import { Types } from 'mongoose';
import { MetaApiError } from '../shared/meta-graph.client';
import { WaOnboardingService } from './wa-onboarding.service';

/** Cuenta simulada con `save` y los campos que toca la puesta en marcha. */
const makeAccount = (over: Record<string, unknown> = {}) => {
  const acc: Record<string, unknown> = {
    _id: new Types.ObjectId(),
    tenantId: new Types.ObjectId(),
    label: 'Tienda',
    phoneNumber: '+51 999 888 777',
    waPhoneNumberId: '111',
    waBusinessAccountId: '222',
    waAccessToken: 'tok',
    waVerifyToken: 'vt',
    ...over,
  };
  acc.save = jest.fn().mockResolvedValue(acc);
  return acc as never as Record<string, any>;
};

describe('WaOnboardingService (HU125)', () => {
  let oauth: Record<string, jest.Mock>;
  let wa: Record<string, jest.Mock>;
  let graph: Record<string, jest.Mock>;
  let accounts: Record<string, jest.Mock>;
  let model: Record<string, jest.Mock>;
  let events: Record<string, jest.Mock>;
  let push: Record<string, jest.Mock>;
  let service: WaOnboardingService;
  const exec = (v: unknown) => ({ exec: jest.fn().mockResolvedValue(v) });

  beforeEach(() => {
    oauth = { registerPhoneNumber: jest.fn() };
    wa = {
      registerCloudApiWebhook: jest
        .fn()
        .mockResolvedValue({ success: true, message: 'ok' }),
    };
    graph = { get: jest.fn() };
    accounts = {
      toConfig: jest.fn().mockReturnValue({ provider: 'cloudapi' }),
      webhookUrlFor: jest
        .fn()
        .mockReturnValue('https://api/wa/webhook/cloud/x'),
      findOne: jest.fn(),
    };
    model = {
      find: jest.fn(),
      updateOne: jest.fn().mockReturnValue(exec({})),
    };
    events = { updateMany: jest.fn().mockReturnValue(exec({})) };
    push = { sendToTenant: jest.fn().mockResolvedValue(1) };
    service = new WaOnboardingService(
      model as never,
      events as never,
      accounts as never,
      oauth as never,
      wa as never,
      graph as never,
      undefined,
      push as never,
    );
  });

  describe('runSetup', () => {
    it('C3: registra con un PIN aleatorio de 6 dígitos y lo guarda', async () => {
      oauth.registerPhoneNumber.mockResolvedValue({ success: true });
      const acc = makeAccount();
      const setup = await service.runSetup(acc as never);
      const pin = oauth.registerPhoneNumber.mock.calls[0][2] as string;
      expect(pin).toMatch(/^\d{6}$/);
      expect(acc.registrationPin).toBe(pin);
      expect(setup).toMatchObject({ registered: true, webhook: true });
      expect(acc.setup).toBe(setup);
      expect(acc.save).toHaveBeenCalled();
    });

    it('C3: con PIN distinto prueba el heredado 112233', async () => {
      oauth.registerPhoneNumber
        .mockResolvedValueOnce({ success: false, code: 133005, message: 'x' })
        .mockResolvedValueOnce({ success: true });
      const acc = makeAccount();
      const setup = await service.runSetup(acc as never);
      expect(oauth.registerPhoneNumber.mock.calls[1][2]).toBe('112233');
      expect(acc.registrationPin).toBe('112233');
      expect(setup.registered).toBe(true);
    });

    it('C3: si ningún PIN sirve pide el PIN al usuario', async () => {
      oauth.registerPhoneNumber.mockResolvedValue({
        success: false,
        code: 133005,
        message: 'PIN mismatch',
      });
      const setup = await service.runSetup(makeAccount() as never);
      expect(setup).toMatchObject({ registered: false, needsPin: true });
      expect(setup.registerError).toMatch(/Escríbelo/);
    });

    it('C3: otro error no reintenta y queda visible', async () => {
      oauth.registerPhoneNumber.mockResolvedValue({
        success: false,
        code: 100,
        message: 'Número no verificado',
      });
      const setup = await service.runSetup(makeAccount() as never);
      expect(oauth.registerPhoneNumber).toHaveBeenCalledTimes(1);
      expect(setup).toMatchObject({
        registered: false,
        registerError: 'Número no verificado',
      });
      expect(setup.needsPin).toBeUndefined();
    });

    it('C3: el PIN del usuario se usa tal cual y se guarda', async () => {
      oauth.registerPhoneNumber.mockResolvedValue({ success: true });
      const acc = makeAccount({ setup: { registered: false, webhook: true } });
      await service.runSetup(acc as never, { pin: '654321' });
      expect(oauth.registerPhoneNumber).toHaveBeenCalledWith(
        '111',
        'tok',
        '654321',
      );
      expect(acc.registrationPin).toBe('654321');
    });

    it('C3: en coexistencia no llama a /register', async () => {
      const setup = await service.runSetup(makeAccount() as never, {
        coexistence: true,
      });
      expect(oauth.registerPhoneNumber).not.toHaveBeenCalled();
      expect(setup.registered).toBe(true);
    });

    it('C3: reintentar con el número ya registrado solo rehace el webhook', async () => {
      wa.registerCloudApiWebhook.mockResolvedValue({
        success: false,
        message: 'Sin permiso',
      });
      const acc = makeAccount({ setup: { registered: true, webhook: false } });
      const setup = await service.runSetup(acc as never);
      expect(oauth.registerPhoneNumber).not.toHaveBeenCalled();
      expect(setup).toMatchObject({
        registered: true,
        webhook: false,
        webhookError: 'Sin permiso',
      });
    });
  });

  describe('refreshStatus', () => {
    it('C4: guarda revisión, nombre, calidad, límite y método de pago', async () => {
      graph.get
        .mockResolvedValueOnce({
          name_status: 'PENDING_REVIEW',
          quality_rating: 'GREEN',
          messaging_limit_tier: 'TIER_250',
        })
        .mockResolvedValueOnce({
          account_review_status: 'PENDING',
          business_verification_status: 'not_verified',
        });
      const acc = makeAccount();
      const st = await service.refreshStatus(acc as never);
      expect(st).toMatchObject({
        nameStatus: 'PENDING_REVIEW',
        quality: 'GREEN',
        messagingLimit: 'TIER_250',
        accountReview: 'PENDING',
        businessVerification: 'not_verified',
        paymentMethod: false,
      });
      expect(st.error).toBeUndefined();
    });

    it('C4: un fallo de Meta conserva lo anterior y guarda el error', async () => {
      graph.get
        .mockRejectedValueOnce(new MetaApiError('Unknown field', 400))
        .mockResolvedValueOnce({ primary_funding_id: '9' });
      const acc = makeAccount({ metaStatus: { quality: 'YELLOW' } });
      const st = await service.refreshStatus(acc as never);
      expect(st).toMatchObject({
        quality: 'YELLOW',
        paymentMethod: true,
        error: 'Unknown field',
      });
    });
  });

  describe('applyMetaEvent', () => {
    it('C2: account_update PARTNER_APP_INSTALLED confirma el alta de esa WABA', async () => {
      await service.applyMetaEvent('account_update', '999', {
        event: 'PARTNER_APP_INSTALLED',
        waba_info: { waba_id: '222' },
      });
      expect(events.updateMany).toHaveBeenCalledWith(
        { wabaId: '222', metaConfirmedAt: null },
        { $set: { metaConfirmedAt: expect.any(Date) } },
      );
    });

    it('C4: la revisión aprobada se guarda y avisa a la empresa', async () => {
      const acc = makeAccount();
      model.find.mockReturnValue(exec([acc]));
      await service.applyMetaEvent('account_review_update', '222', {
        decision: 'APPROVED',
      });
      expect(model.updateOne).toHaveBeenCalledWith(
        { _id: acc._id },
        {
          $set: expect.objectContaining({
            'metaStatus.accountReview': 'APPROVED',
          }),
        },
      );
      expect(push.sendToTenant).toHaveBeenCalledWith(
        String(acc.tenantId),
        expect.objectContaining({ title: 'Meta aprobó tu cuenta de WhatsApp' }),
      );
    });

    it('C4: el nombre rechazado se guarda en el número correcto', async () => {
      const a = makeAccount({ phoneNumber: '+51 999 888 777' });
      const b = makeAccount({ phoneNumber: '+51 911 222 333' });
      model.find.mockReturnValue(exec([a, b]));
      await service.applyMetaEvent('phone_number_name_update', '222', {
        display_phone_number: '51911222333',
        decision: 'REJECTED',
        requested_verified_name: 'Mi Tienda',
        rejection_reason: 'NAME_FORMAT',
      });
      expect(model.updateOne).toHaveBeenCalledTimes(1);
      expect(model.updateOne.mock.calls[0][0]).toEqual({ _id: b._id });
      expect(model.updateOne.mock.calls[0][1].$set).toMatchObject({
        'metaStatus.nameStatus': 'REJECTED',
        'metaStatus.nameRejection': 'NAME_FORMAT',
      });
    });

    it('C4: calidad marcada pasa a RED con el nuevo límite y avisa', async () => {
      const acc = makeAccount();
      model.find.mockReturnValue(exec([acc]));
      await service.applyMetaEvent('phone_number_quality_update', '222', {
        display_phone_number: '51999888777',
        event: 'FLAGGED',
        current_limit: 'TIER_250',
      });
      expect(model.updateOne.mock.calls[0][1].$set).toMatchObject({
        'metaStatus.quality': 'RED',
        'metaStatus.messagingLimit': 'TIER_250',
      });
      expect(push.sendToTenant).toHaveBeenCalled();
    });

    it('una WABA desconocida no toca nada', async () => {
      model.find.mockReturnValue(exec([]));
      await service.applyMetaEvent('account_review_update', '1', {
        decision: 'APPROVED',
      });
      expect(model.updateOne).not.toHaveBeenCalled();
      expect(push.sendToTenant).not.toHaveBeenCalled();
    });
  });
});
