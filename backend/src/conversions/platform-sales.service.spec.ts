import { ConfigService } from '@nestjs/config';
import { Types } from 'mongoose';
import { PlatformSalesService, purchaseValue } from './platform-sales.service';
import type { CheckoutSession } from '../billing/checkout-session.schema';

const SALES_TENANT = new Types.ObjectId().toString();

function session(overrides: Record<string, unknown> = {}): CheckoutSession {
  return {
    publicId: 'chk_abc',
    plan: 'inicia',
    period: 'monthly',
    currency: 'PEN',
    kind: 'plan',
    total: 116.82,
    buyer: {
      company: 'Academia Sol',
      name: 'Ana',
      email: 'ana@sol.pe',
      phone: '+51 999 888 777',
    },
    ...overrides,
  } as unknown as CheckoutSession;
}

describe('PlatformSalesService (HU111)', () => {
  let report: jest.Mock;
  let onPaid: jest.Mock;

  function build(tenant: string | null = SALES_TENANT) {
    const config = {
      get: (k: string) =>
        k === 'PLATFORM_SALES_TENANT_ID' ? (tenant ?? undefined) : undefined,
    } as unknown as ConfigService;
    const service = new PlatformSalesService({ report } as any, config, {
      onPaid,
    } as any);
    service.onModuleInit();
    return service;
  }

  beforeEach(() => {
    report = jest.fn().mockResolvedValue({ _id: 'ev1' });
    onPaid = jest.fn();
  });

  it('se engancha a los pagos del checkout', () => {
    build();
    expect(onPaid).toHaveBeenCalledWith(expect.any(Function));
  });

  it('C1: reporta la compra en la empresa de ventas con los datos del comprador', async () => {
    const service = build();
    await service.onPaid(session());
    expect(report).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: SALES_TENANT,
        event: 'purchase',
        refType: 'checkout',
        refId: 'chk_abc',
        phone: '+51 999 888 777',
        email: 'ana@sol.pe',
        name: 'Ana',
        value: 116.82,
        currency: 'PEN',
      }),
    );
  });

  it('C2: el monto es lo cobrado hoy', () => {
    // Alta mensual: hoy solo la implementación.
    expect(
      purchaseValue(
        session({ setup: { total: 578.2, first: true, separate: true } }),
      ),
    ).toBe(578.2);
    // Pago único con la implementación en el mismo cobro.
    expect(
      purchaseValue(session({ total: 1168.2, setup: { total: 461.38 } })),
    ).toBe(1629.58);
    // Implementación cobrada aparte: solo el plan.
    expect(
      purchaseValue(session({ setup: { total: 578.2, separate: true } })),
    ).toBe(116.82);
    // Sin implementación.
    expect(purchaseValue(session())).toBe(116.82);
  });

  it('C3: renovaciones, subidas y add-ons no son clientes nuevos', async () => {
    const service = build();
    for (const s of [
      session({ renewal: true }),
      session({ kind: 'upgrade' }),
      session({ kind: 'addon' }),
    ])
      await service.onPaid(s);
    expect(report).not.toHaveBeenCalled();
  });

  it('C4: sin empresa de ventas válida no reporta nada', async () => {
    await build(null).onPaid(session());
    await build('no-es-un-id').onPaid(session());
    expect(report).not.toHaveBeenCalled();
  });

  it('C5: si el reporte falla, el cobro sigue (no lanza)', async () => {
    report.mockRejectedValue(new Error('Mongo caído'));
    await expect(build().onPaid(session())).resolves.toBeUndefined();
  });
});
