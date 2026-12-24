import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Ip,
  Param,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { Audit } from '../audit/audit.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthReq } from '../auth/permissions';
import { TurnstileService } from '../auth/turnstile.service';
import { ComplaintsService } from './complaints.service';
import { CreateComplaintDto, RespondComplaintDto } from './dto/complaints.dto';

/** Registro público en el Libro de Reclamaciones (HU136). Sin sesión. */
@Controller('public/complaints')
@UseGuards(ThrottlerGuard)
export class PublicComplaintsController {
  constructor(
    private service: ComplaintsService,
    private turnstile: TurnstileService,
  ) {}

  @Post()
  @Throttle({ default: { limit: 5, ttl: 15 * 60_000 } })
  async create(@Body() dto: CreateComplaintDto, @Ip() ip: string) {
    await this.turnstile.assertHuman(dto.captchaToken, ip);
    return this.service.create(dto);
  }
}

/** Atención de las hojas: solo el superadmin de la plataforma. */
@Controller('admin/complaints')
@UseGuards(JwtAuthGuard)
export class ComplaintsAdminController {
  constructor(private service: ComplaintsService) {}

  private only(req: AuthReq) {
    if (req.user.role !== 'SUPERADMIN') throw new ForbiddenException();
  }

  @Get()
  list(@Request() req: AuthReq, @Query('status') status?: string) {
    this.only(req);
    return this.service.list(status);
  }

  @Audit({ action: 'admin.complaint.answered', resource: 'complaint' })
  @Post(':id/respond')
  respond(
    @Request() req: AuthReq,
    @Param('id') id: string,
    @Body() dto: RespondComplaintDto,
  ) {
    this.only(req);
    return this.service.respond(id, dto.response, req.user.email);
  }

  @Post(':id/resend')
  resend(@Request() req: AuthReq, @Param('id') id: string) {
    this.only(req);
    return this.service.resendCopy(id);
  }
}
