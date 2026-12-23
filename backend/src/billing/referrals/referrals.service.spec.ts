import { Types } from 'mongoose';
import { ReferralsService } from './referrals.service';

const REFERRER = new Types.ObjectId();
const REFERRED = new Types.ObjectId();
const END = new Date('2027-01-15T12:00:00Z');
type Row = Record<string, unknown>;

const q = (v: unknown) => {
  const chain = {
    sort: () => chain,
    populate: () => chain,
    limit: () => chain,
    select: () => chain,
    lean: () => chain,
    exec: () => Promise.resolve(v),
  };
  return chain;
};
const dup = () => Object.assign(new Error('dup'), { code: 11000 });

function setup(
  sub: Row | null = { status: 'active', currentPeriodEnd: END },
  extra: Row = {},
) {
  const coupons: Row[] = [
    { code: 'AMIGOABC234', referrerTenantId: REFERRER },
    { code: 'VERANO' },
  ];
  const referrals: Row[] = [];
  const tenant = { _id: REFERRER, subscription: sub, ...extra };
  const couponModel = {
    findOne: jest.fn((f: Row) =>
      q(
        coupons.find((c) =>
          f.code
            ? c.code === f.code && !!c.referrerTenantId
            : String(c.referrerTenantId) === String(f.referrerTenantId),
        ) ?? null,
      ),
    ),
    create: jest.fn((c: Row) => {
      if (
        coupons.some(
          (x) => String(x.referrerTenantId) === String(c.referrerTenantId),
        )
      )
        return Promise.reject(dup());
      coupons.push(c);
      return Promise.resolve(c);
    }),
  };
  const sessionModel = {
    updateMany: jest.fn(() => q({})),
    findOne: jest.fn((): unknown => q(null)),
  };
  const referralModel = {
    exists: jest.fn((f: Row) =>
      Promise.resolve(
        referrals.some((x) =>
          Object.entries(f).every(([k, v]) => String(x[k]) === String(v)),
        ),
      ),
    ),
    find: jest.fn((f: Row = {}) =>
      q(
        referrals.filter((x) =>
          Object.entries(f).every(([k, v]) => String(x[k]) === String(v)),
        ),
      ),
    ),
    create: jest.fn((r: Row) => {
      if (
        referrals.some(
          (x) =>
            x.sessionPublicId === r.sessionPublicId ||
            String(x.referredTenantId) === String(r.referredTenantId),
        )
      )
        return Promise.reject(dup());
      referrals.push({ ...r });
      return Promise.resolve(r);
    }),
    updateOne: jest.fn((f: Row, u: { $set: Row; $unset?: Row }) => {
      const r = referrals.find((x) =>
        Object.entries(f).every(([k, v]) => x[k] === v),
      );
      if (!r) return q({ modifiedCount: 0 });
      Object.assign(r, u.$set);
      for (const k of Object.keys(u.$unset ?? {})) delete r[k];
      return q({ modifiedCount: 1 });
    }),
  };
  const tenantModel = {
    findById: jest.fn(() => q({ ...tenant, subscription: sub && { ...sub } })),
    exists: jest.fn((f: Row) =>
      Promise.resolve(
        ((sub?.referralCredits as unknown[]) ?? []).includes(
          f['subscription.referralCredits'],
        ),
      ),
    ),
    updateOne: jest.fn((f: Row, u: { $set: Row; $push: Row }) => {
      if (sub?.currentPeriodEnd !== f['subscription.currentPeriodEnd'])
        return q({ modifiedCount: 0 });
      sub!.currentPeriodEnd = u.$set['subscription.currentPeriodEnd'];
      sub!.referralCredits = [
        ...((sub!.referralCredits as unknown[]) ?? []),
        u.$push['subscription.referralCredits'],
      ];
      return q({ modifiedCount: 1 });
    }),
  };
  const svc = new ReferralsService(
    couponModel as never,
    referralModel as never,
    tenantModel as never,
    { get: () => 'https://mayacrm.site/' } as never,
    sessionModel as never,
  );
  return {
    svc,
    coupons,
    referrals,
    sub,
    couponModel,
    referralModel,
    tenantModel,
    sessionModel,
  };
}

const session = (extra: Row = {}) => ({
  publicId: 'ses-1',
  kind: 'plan',
  plan: 'crece',
  coupon: { code: 'AMIGOABC234' },
  ...extra,
});

describe('ReferralsService (HU132)', () => {
  it('C1: crea un solo cupón 15 % once/plan y repite el mismo código y enlace', async () => {
    const { svc, couponModel } = setup();
    const tid = String(new Types.ObjectId());
    const a = await svc.myProgram(tid);
    const b = await svc.myProgram(tid);
    expect(b.code).toBe(a.code);
    expect(a.code).toMatch(/^AMIGO[A-Z2-9]{6}$/);
    expect(a.link).toBe(
      `https://mayacrm.site/checkout?cupon=${a.code}&utm_source=referido&utm_medium=referral`,
    );
    expect(couponModel.create).toHaveBeenCalledTimes(1);
    const created = couponModel.create.mock.calls[0][0];
    expect(created).toMatchObject({
      type: 'percent',
      value: 15,
      appliesTo: 'plan',
      duration: 'once',
      active: true,
    });
    expect(String(created.referrerTenantId)).toBe(tid);
  });

  it('C1: si dos peticiones crean el código a la vez, ambas devuelven el mismo', async () => {
    const { svc, coupons } = setup();
    const tid = String(new Types.ObjectId());
    const [a, b] = await Promise.all([
      svc.ensureCode(tid),
      svc.ensureCode(tid),
    ]);
    expect(a).toBe(b);
    expect(coupons).toHaveLength(3);
  });

  it('C2: referente activo sin Mercado Pago gana un mes y el referido queda acreditado', async () => {
    const { svc, referrals, sub } = setup();
    expect(await svc.onFulfilled(session(), REFERRED)).toBe('credited');
    expect((sub!.currentPeriodEnd as Date).toISOString()).toBe(
      '2027-02-15T12:00:00.000Z',
    );
    expect(referrals).toHaveLength(1);
    expect(referrals[0]).toMatchObject({
      status: 'credited',
      couponCode: 'AMIGOABC234',
      creditedUntil: sub!.currentPeriodEnd,
    });
    expect(referrals[0].pendingReason).toBeUndefined();
  });

  it('C3: el mismo aviso repetido no suma otro mes', async () => {
    const { svc, referrals, tenantModel } = setup();
    await svc.onFulfilled(session(), REFERRED);
    expect(await svc.onFulfilled(session(), REFERRED)).toBeNull();
    // Otro pago de la misma empresa tampoco: un premio por recomendada.
    expect(
      await svc.onFulfilled(session({ publicId: 'ses-2' }), REFERRED),
    ).toBeNull();
    expect(referrals).toHaveLength(1);
    expect(tenantModel.updateOne).toHaveBeenCalledTimes(1);
  });

  it.each([
    [
      'cobro automático',
      { status: 'active', currentPeriodEnd: END, mpPreapprovalId: 'mp' },
    ],
    ['no activa', { status: 'canceled', currentPeriodEnd: END }],
    ['sin fin de periodo', { status: 'active' }],
    ['sin suscripción', null],
  ])(
    'C4: referente con %s → pendiente y sin tocar el periodo',
    async (_n, sub) => {
      const { svc, referrals, tenantModel } = setup(sub);
      expect(await svc.onFulfilled(session(), REFERRED)).toBe('pending');
      expect(referrals[0].status).toBe('pending');
      expect(referrals[0].pendingReason).toBeTruthy();
      expect(tenantModel.updateOne).not.toHaveBeenCalled();
    },
  );

  it('si falla al sumar el mes, el referido queda pendiente y no como acreditado', async () => {
    const { svc, referrals, tenantModel } = setup();
    tenantModel.updateOne.mockImplementationOnce(() => {
      throw new Error('db');
    });
    await expect(svc.onFulfilled(session(), REFERRED)).rejects.toThrow('db');
    expect(referrals[0]).toMatchObject({ status: 'pending' });
  });

  it.each([
    ['cupón propio', session(), REFERRER],
    ['renovación', session({ renewal: true }), REFERRED],
    ['subida', session({ kind: 'upgrade' }), REFERRED],
    ['add-on', session({ kind: 'addon' }), REFERRED],
    ['sin cupón', session({ coupon: undefined }), REFERRED],
    ['cupón normal', session({ coupon: { code: 'VERANO' } }), REFERRED],
  ])('C5: %s no registra referido', async (_n, s, tenant) => {
    const { svc, referrals } = setup();
    expect(await svc.onFulfilled(s, tenant)).toBeNull();
    expect(referrals).toHaveLength(0);
  });

  it('C12: la demo y las sub-cuentas con marca blanca no tienen código', async () => {
    const brand = { agency: { seats: 5 }, whiteLabel: { appName: 'Andes' } };
    for (const extra of [
      { demo: true },
      { parentTenantId: new Types.ObjectId(), ...brand },
    ]) {
      const { svc, couponModel } = setup(undefined, extra);
      expect(await svc.myProgram(String(REFERRED))).toEqual({
        available: false,
      });
      expect(couponModel.create).not.toHaveBeenCalled();
    }
  });

  it('C13: un premio pendiente se marca aplicado una sola vez', async () => {
    const { svc, referrals } = setup();
    const id = String(new Types.ObjectId());
    referrals.push({ _id: id, status: 'pending', pendingReason: 'MP' });
    await svc.markApplied(id, 'admin');
    expect(referrals[0]).toMatchObject({
      status: 'credited',
      appliedBy: 'admin',
    });
    expect(referrals[0].pendingReason).toBeUndefined();
    await expect(svc.markApplied(id, 'admin')).rejects.toMatchObject({
      status: 409,
    });
    await expect(svc.markApplied('x', 'admin')).rejects.toMatchObject({
      status: 404,
    });
  });

  it('C15: el primer cobro del plan premia una vez; sin compra con cupón, nada', async () => {
    const { svc, referrals, sessionModel } = setup();
    expect(await svc.onPlanCharged(REFERRED)).toBeNull();
    sessionModel.findOne.mockReturnValue(q(session()));
    expect(await svc.onPlanCharged(REFERRED)).toBe('credited');
    expect(await svc.onPlanCharged(REFERRED)).toBeNull();
    expect(referrals).toHaveLength(1);
  });

  it('C16: si cae tras sumar el mes, se cierra solo y no se puede compensar otra vez', async () => {
    for (const via of ['listAll', 'markApplied'] as const) {
      const { svc, referrals, referralModel, sub } = setup();
      referralModel.updateOne.mockImplementationOnce(() => {
        throw new Error('caída');
      });
      await expect(svc.onFulfilled(session(), REFERRED)).rejects.toThrow(
        'caída',
      );
      const id = String(new Types.ObjectId());
      referrals[0]._id = id;
      expect(referrals[0].status).toBe('pending');
      const until = sub!.currentPeriodEnd;
      if (via === 'listAll')
        expect((await svc.listAll())[0].status).toBe('credited');
      else
        await expect(svc.markApplied(id, 'admin')).rejects.toMatchObject({
          status: 409,
        });
      expect(referrals[0].status).toBe('credited');
      expect(sub!.currentPeriodEnd).toBe(until);
    }
  });

  it('C16: si el mes no llegó a sumarse, sigue pendiente', async () => {
    const { svc, referrals, tenantModel } = setup();
    tenantModel.updateOne.mockImplementationOnce(() => {
      throw new Error('db');
    });
    await expect(svc.onFulfilled(session(), REFERRED)).rejects.toThrow('db');
    expect((await svc.listAll())[0].status).toBe('pending');
    expect(referrals[0].pendingReason).toBeTruthy();
  });

  it('C17: si el periodo cambia entre medio, suma el mes al fin nuevo', async () => {
    const { svc, sub, tenantModel } = setup();
    tenantModel.updateOne.mockImplementationOnce(() => {
      sub!.currentPeriodEnd = new Date('2028-01-15T12:00:00Z');
      return q({ modifiedCount: 0 });
    });
    expect(await svc.onFulfilled(session(), REFERRED)).toBe('credited');
    expect((sub!.currentPeriodEnd as Date).toISOString()).toBe(
      '2028-02-15T12:00:00.000Z',
    );
  });

  it('C14: al sumar el mes, la subida de plan en curso conserva su validez', async () => {
    const { svc, sub, sessionModel } = setup();
    await svc.onFulfilled(session(), REFERRED);
    expect(sessionModel.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: REFERRER,
        kind: 'upgrade',
        quotedPeriodEnd: END,
      }),
      { $set: { quotedPeriodEnd: sub!.currentPeriodEnd } },
    );
  });
});
