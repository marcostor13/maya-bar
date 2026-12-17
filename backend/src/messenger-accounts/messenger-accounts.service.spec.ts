import { MessengerAccountsService } from './messenger-accounts.service';

describe('MessengerAccountsService.findByPageId (HU115)', () => {
  it('C7: rutea solo a la Página activa más reciente', async () => {
    const doc = { _id: 'activa' };
    const exec = jest.fn().mockResolvedValue(doc);
    const sort = jest.fn().mockReturnValue({ exec });
    const findOne = jest.fn().mockReturnValue({ sort });
    const service = new MessengerAccountsService(
      { findOne } as never,
      {} as never,
      {} as never,
    );

    await expect(service.findByPageId('1122')).resolves.toBe(doc);
    expect(findOne).toHaveBeenCalledWith({
      pageId: '1122',
      active: { $ne: false },
    });
    expect(sort).toHaveBeenCalledWith({ updatedAt: -1 });
  });
});
