import { BadRequestException } from '@nestjs/common';
import { PublicLegalController } from './legal-pages.controller';
import type { LegalPagesService } from './legal-pages.service';
import type { TurnstileService } from '../auth/turnstile.service';

describe('PublicLegalController (HU105)', () => {
  it('C7: sin captcha válido no crea la solicitud', async () => {
    const service = { createRequest: jest.fn() };
    const turnstile = {
      assertHuman: jest
        .fn()
        .mockRejectedValue(new BadRequestException('robot')),
    };
    const ctrl = new PublicLegalController(
      service as unknown as LegalPagesService,
      turnstile as unknown as TurnstileService,
    );
    await expect(
      ctrl.create('sol', { phone: '999888777' }, '1.2.3.4'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(turnstile.assertHuman).toHaveBeenCalledWith(undefined, '1.2.3.4');
    expect(service.createRequest).not.toHaveBeenCalled();
  });
});
