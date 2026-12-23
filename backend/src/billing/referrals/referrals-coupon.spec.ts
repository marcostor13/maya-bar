import { CouponsService } from '../coupons/coupons.service';

const OWNER = '507f1f77bcf86cd799439011';
const OTHER = '507f1f77bcf86cd799439012';
const q = (v: unknown) => ({
  lean: () => ({ exec: () => Promise.resolve(v) }),
});

const svc = (coupon: object | null, tenant: object | null = {}) =>
  new CouponsService(
    { findOne: () => q(coupon) } as never,
    {} as never,
    { findById: () => q(tenant) } as never,
    {} as never,
  );

describe('Cupón de referido desde una cuenta (HU132 C10)', () => {
  const ref = { code: 'AMIGOABC234', referrerTenantId: OWNER };

  it('la dueña del código no puede usarlo', async () => {
    await expect(
      svc(ref).assertReferralAllowed('amigoabc234', OWNER),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('una empresa que ya contrató o es cliente anterior no puede usarlo', async () => {
    for (const t of [
      { subscription: { status: 'active', period: 'annual' } },
      { legacy: true },
    ])
      await expect(
        svc(ref, t).assertReferralAllowed('AMIGOABC234', OTHER),
      ).rejects.toMatchObject({ status: 400 });
  });

  it('una empresa en prueba sí, y los cupones normales no cambian', async () => {
    await expect(
      svc(ref, {
        subscription: { status: 'trialing' },
      }).assertReferralAllowed('AMIGOABC234', OTHER),
    ).resolves.toBeUndefined();
    await expect(
      svc(
        { code: 'VERANO' },
        { subscription: { period: 'annual' } },
      ).assertReferralAllowed('VERANO', OTHER),
    ).resolves.toBeUndefined();
  });
});
