import { ForbiddenException } from '@nestjs/common';
import type { AuthReq } from '../auth/permissions';
import { AutopilotController } from './autopilot.controller';

describe('AutopilotController (HU138)', () => {
  const svc = {
    checkChannel: jest.fn(),
    checkAi: jest.fn(),
    verifyPiece: jest.fn(),
  };
  const c = new AutopilotController(svc as never, {} as never);
  const as = (role: string) => ({ user: { role } }) as unknown as AuthReq;

  it('comprobar y confirmar son solo del superadmin', () => {
    expect(() => c.checkChannel(as('ADMIN'), 'tiktok')).toThrow(
      ForbiddenException,
    );
    expect(() => c.checkAi(as('ADMIN'))).toThrow(ForbiddenException);
    expect(() => c.verify(as('ADMIN'), 'p1')).toThrow(ForbiddenException);
    expect(svc.checkChannel).not.toHaveBeenCalled();
    void c.checkChannel(as('SUPERADMIN'), 'tiktok');
    void c.verify(as('SUPERADMIN'), 'p1');
    expect(svc.checkChannel).toHaveBeenCalledWith('tiktok');
    expect(svc.verifyPiece).toHaveBeenCalledWith('p1');
  });
});
