import { Controller, Get, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { assertRole, type AuthReq } from '../auth/permissions';
import { ChannelsHealthService } from './channels-health.service';

/** Salud de las cuentas de canales de toda la plataforma (HU123). Solo superadmin. */
@Controller('admin/channels')
@UseGuards(JwtAuthGuard)
export class AdminChannelsHealthController {
  constructor(private health: ChannelsHealthService) {}

  @Get('health')
  report(@Request() req: AuthReq) {
    assertRole(req.user.role, ['SUPERADMIN']);
    return this.health.report();
  }
}
