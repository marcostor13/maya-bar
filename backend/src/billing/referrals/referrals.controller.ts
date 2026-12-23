import {
  Controller,
  ForbiddenException,
  Get,
  Param,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import type { AuthReq } from '../../auth/permissions';
import { ReferralsService } from './referrals.service';

/** Programa de referidos (HU132). */
@Controller('billing/referrals')
@UseGuards(JwtAuthGuard)
export class ReferralsController {
  constructor(private referrals: ReferralsService) {}

  /** Código, enlace y referidos de mi empresa: solo su administrador. */
  @Get()
  mine(@Request() req: AuthReq) {
    // Rol exacto: `assertRole` deja pasar a los roles propios de una empresa.
    if (req.user.role !== 'TENANT_ADMIN' || !req.user.tenantId)
      throw new ForbiddenException(
        'Solo el administrador puede ver los referidos',
      );
    return this.referrals.myProgram(String(req.user.tenantId));
  }

  /** Todos los referidos, con los premios por aplicar a mano. */
  @Get('admin')
  all(@Request() req: AuthReq) {
    if (req.user.role !== 'SUPERADMIN') throw new ForbiddenException();
    return this.referrals.listAll();
  }

  /** Cierra un premio que se compensó por fuera (cobro automático, etc.). */
  @Post('admin/:id/apply')
  apply(@Param('id') id: string, @Request() req: AuthReq) {
    if (req.user.role !== 'SUPERADMIN') throw new ForbiddenException();
    return this.referrals.markApplied(id, req.user.userId);
  }
}
