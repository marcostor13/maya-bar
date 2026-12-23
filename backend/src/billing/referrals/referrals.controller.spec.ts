import { ForbiddenException } from '@nestjs/common';
import type { AuthReq } from '../../auth/permissions';
import { ReferralsController } from './referrals.controller';

const req = (role: string, tenantId?: string) =>
  ({ user: { role, tenantId, userId: 'u1' } }) as unknown as AuthReq;

describe('ReferralsController (HU132)', () => {
  const svc = {
    myProgram: jest.fn(),
    listAll: jest.fn(),
    markApplied: jest.fn(),
  };
  const c = new ReferralsController(svc as never);
  beforeEach(() => jest.clearAllMocks());

  it('C7: solo el administrador de la empresa ve su programa, con el tenantId del JWT', () => {
    void c.mine(req('TENANT_ADMIN', 't1'));
    expect(svc.myProgram).toHaveBeenCalledWith('t1');
    for (const role of ['SUPERADMIN', 'MANAGER', 'rol-propio'])
      expect(() => c.mine(req(role, 't1'))).toThrow(ForbiddenException);
    expect(() => c.mine(req('TENANT_ADMIN'))).toThrow(ForbiddenException);
    expect(svc.myProgram).toHaveBeenCalledTimes(1);
  });

  it('C13: solo el SUPERADMIN marca un premio como aplicado', () => {
    void c.apply('r1', req('SUPERADMIN'));
    expect(svc.markApplied).toHaveBeenCalledWith('r1', 'u1');
    expect(() => c.apply('r1', req('TENANT_ADMIN', 't1'))).toThrow(
      ForbiddenException,
    );
    expect(svc.markApplied).toHaveBeenCalledTimes(1);
  });

  it('C7: la lista completa es solo del SUPERADMIN', () => {
    void c.all(req('SUPERADMIN'));
    expect(svc.listAll).toHaveBeenCalledTimes(1);
    for (const role of ['TENANT_ADMIN', 'MANAGER', 'rol-propio'])
      expect(() => c.all(req(role, 't1'))).toThrow(ForbiddenException);
    expect(svc.listAll).toHaveBeenCalledTimes(1);
  });
});
