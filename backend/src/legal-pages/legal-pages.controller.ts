import {
  Body,
  Controller,
  Get,
  Ip,
  Param,
  Post,
  Put,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { SkipThrottle, Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { assertRole, type AuthReq } from '../auth/permissions';
import { TurnstileService } from '../auth/turnstile.service';
import { ModuleGuard } from '../roles/module.guard';
import { Audit } from '../audit/audit.decorator';
import { LegalPagesService } from './legal-pages.service';
import {
  CreateDeletionRequestDto,
  RejectDeletionRequestDto,
  UpdateLegalProfileDto,
} from './dto/legal-pages.dto';

const MINUTE = 60_000;
const ADMIN = ['TENANT_ADMIN'];

/** Ficha legal y solicitudes de borrado de la empresa (HU105). Solo el admin. */
@Controller('legal-pages')
@UseGuards(JwtAuthGuard, ModuleGuard('settings'))
export class LegalPagesController {
  constructor(private service: LegalPagesService) {}

  @Get('me')
  getMine(@Request() req: AuthReq) {
    assertRole(req.user.role, ADMIN);
    return this.service.getMine(req.user.tenantId);
  }

  @Audit({ action: 'tenant.legal-pages.updated', resource: 'tenant' })
  @Put('me')
  updateMine(@Request() req: AuthReq, @Body() dto: UpdateLegalProfileDto) {
    assertRole(req.user.role, ADMIN);
    return this.service.updateMine(req.user.tenantId, dto);
  }

  @Get('requests')
  list(@Request() req: AuthReq, @Query('status') status?: string) {
    assertRole(req.user.role, ADMIN);
    return this.service.listRequests(req.user.tenantId, status);
  }

  @Audit({ action: 'tenant.data-deletion.approved', resource: 'data-deletion' })
  @Post('requests/:id/approve')
  approve(@Request() req: AuthReq, @Param('id') id: string) {
    assertRole(req.user.role, ADMIN);
    return this.service.approve(req.user.tenantId, id, req.user.email);
  }

  @Audit({ action: 'tenant.data-deletion.rejected', resource: 'data-deletion' })
  @Post('requests/:id/reject')
  reject(
    @Request() req: AuthReq,
    @Param('id') id: string,
    @Body() dto: RejectDeletionRequestDto,
  ) {
    assertRole(req.user.role, ADMIN);
    return this.service.reject(
      req.user.tenantId,
      id,
      dto.reason,
      req.user.email,
    );
  }
}

/** Páginas legales públicas de cada empresa (HU105). Sin sesión. */
@Controller('public/legal')
@UseGuards(ThrottlerGuard)
export class PublicLegalController {
  constructor(
    private service: LegalPagesService,
    private turnstile: TurnstileService,
  ) {}

  // Lecturas sin límite: en producción todas llegan desde la IP del SSR y
  // compartirían una sola cuota entre todas las empresas (un 429 se vería
  // como página inexistente). Los códigos de seguimiento no se pueden adivinar.
  @Get(':slug')
  @SkipThrottle()
  profile(@Param('slug') slug: string) {
    return this.service.publicProfile(slug);
  }

  @Post(':slug/data-deletion')
  @Throttle({ default: { limit: 5, ttl: 15 * MINUTE } })
  async create(
    @Param('slug') slug: string,
    @Body() dto: CreateDeletionRequestDto,
    @Ip() ip: string,
  ) {
    await this.turnstile.assertHuman(dto.captchaToken, ip);
    return this.service.createRequest(slug, dto);
  }

  @Get(':slug/data-deletion/:code')
  @SkipThrottle()
  status(@Param('slug') slug: string, @Param('code') code: string) {
    return this.service.requestStatus(slug, code);
  }
}
