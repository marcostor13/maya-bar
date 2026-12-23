import { Logger } from '@nestjs/common';
import { Types } from 'mongoose';
import { AccountProvisioningService } from './account-provisioning.service';

describe('Alta con cupón de referido (HU132)', () => {
  const tenantId = new Types.ObjectId();
  const session = {
    _id: new Types.ObjectId(),
    publicId: 'ses-1',
    plan: 'crece',
    buyer: { email: 'ana@e2e.test' },
    coupon: { code: 'AMIGOABC234' },
    // Pasos previos ya hechos: solo queda el referido y cerrar el alta.
    provision: {
      branch: 'new',
      tenantId,
      planActivated: true,
      billingSaved: true,
      userId: new Types.ObjectId(),
      accessSent: true,
    },
  };

  const run = async (onFulfilled: jest.Mock, extra: object = {}) => {
    const s = { ...session, ...extra };
    const checkout = {
      claimProvisioning: jest.fn().mockResolvedValue(s),
      releaseProvisioning: jest.fn(),
      markFulfilled: jest.fn().mockResolvedValue(undefined),
    };
    const svc = new AccountProvisioningService(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      checkout as never,
      undefined,
      undefined,
      undefined,
      undefined,
      { onFulfilled } as never,
    );
    await svc.fulfill(s as never);
    return checkout;
  };

  it('registra el referido con la empresa del alta', async () => {
    const onFulfilled = jest.fn().mockResolvedValue('credited');
    const checkout = await run(onFulfilled);
    expect(onFulfilled).toHaveBeenCalledWith(session, tenantId);
    expect(checkout.markFulfilled).toHaveBeenCalledTimes(1);
  });

  it('C15: con solo la implementación pagada, todavía no premia', async () => {
    const onFulfilled = jest.fn();
    const checkout = await run(onFulfilled, { planStartsAt: new Date() });
    expect(onFulfilled).not.toHaveBeenCalled();
    expect(checkout.markFulfilled).toHaveBeenCalledTimes(1);
  });

  it('C6: si el servicio de referidos falla, el alta termina igual', async () => {
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    const checkout = await run(jest.fn().mockRejectedValue(new Error('db')));
    expect(checkout.markFulfilled).toHaveBeenCalledTimes(1);
    expect(checkout.releaseProvisioning).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith(expect.stringContaining('ses-1'));
    log.mockRestore();
  });
});
