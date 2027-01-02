import { samePhone } from '../shared/phone';
import { WooConnectionService } from './woo-connection.service';

describe('pedidos desde una fecha (HU154)', () => {
  it('lee todas las páginas y pide solo lo cambiado, sin más datos', async () => {
    const service = Object.create(
      WooConnectionService.prototype,
    ) as WooConnectionService;
    const fetchOrders = jest.fn(
      (_c: unknown, _p: string, q: Record<string, string>) =>
        Promise.resolve(
          Array.from({ length: q.page === '3' ? 7 : 50 }, (_, i) => ({
            id: i,
          })),
        ),
    );
    Object.assign(service, { fetchOrders });
    const since = new Date('2027-01-01T10:20:30.400Z');
    const list = await service.ordersSince({} as never, since);
    expect(list).toHaveLength(107);
    expect(fetchOrders).toHaveBeenCalledTimes(3);
    expect(fetchOrders.mock.calls[0][2]).toMatchObject({
      modified_after: '2027-01-01T10:20:30',
      dates_are_gmt: 'true',
      status: 'any',
    });
    expect(fetchOrders.mock.calls[0][2]._fields).toContain('meta_data');
  });
});

describe('mismo teléfono (HU134)', () => {
  it.each([
    ['+51 999 888 777', '999888777'],
    ['51999888777', '+51999888777'],
    ['+1 (212) 555-0123', '212 555 0123'],
    ['5215512345678', '5512345678'],
    ['+591 71234567', '71234567'],
    ['+51 999 888 777', '0999888777'],
  ])('%s y %s son el mismo', (a, b) => {
    expect(samePhone(a, b)).toBe(true);
    expect(samePhone(b, a)).toBe(true);
  });

  it.each([
    // Coinciden en los últimos 9 dígitos, pero son dos personas.
    ['+1 212 555 0123', '(312) 555-0123'],
    ['5215512345678', '6512345678'],
    // Un número incompleto no identifica a nadie.
    ['51971234567', '71234567'],
    ['51999888777', '888777'],
    ['51999888777', ''],
    ['', ''],
  ])('%s y %s no', (a, b) => expect(samePhone(a, b)).toBe(false));
});
