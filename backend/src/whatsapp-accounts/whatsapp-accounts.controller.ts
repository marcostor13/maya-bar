import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  Request,
  BadRequestException,
  Optional,
} from '@nestjs/common';
import { PlanLimitsService } from '../billing/plan-limits.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { assertRole, MANAGE_ROLES, type AuthReq } from '../auth/permissions';
import { WhatsAppAccountsService } from './whatsapp-accounts.service';
import {
  CreateWhatsAppAccountDto,
  MetaConversionsDto,
  UpdateWhatsAppAccountDto,
} from './dto/whatsapp-account.dto';

import { Audit } from '../audit/audit.decorator';
@Controller('whatsapp-accounts')
@UseGuards(JwtAuthGuard)
export class WhatsAppAccountsController {
  constructor(
    private service: WhatsAppAccountsService,
    // Global (HU42); opcional para las pruebas que montan solo el controlador.
    @Optional() private limits?: PlanLimitsService,
  ) {}

  @Get()
  findAll(@Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.findAll(req.user.tenantId);
  }

  /** Datos públicos (App ID + Configuration ID) para que el frontend abra el popup de Embedded Signup. */
  @Get('oauth/config')
  oauthConfig(@Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.getOAuthConfig();
  }

  @Audit({ action: 'channels.connected', resource: 'whatsapp' })
  @Post('oauth/connect')
  oauthConnect(
    @Body()
    dto: {
      code: string;
      wabaId: string;
      phoneNumberId?: string;
      coexistence?: boolean;
    },
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, MANAGE_ROLES);
    // En coexistencia Meta puede no mandar phone_number_id: se busca en la WABA.
    if (!dto.code || !dto.wabaId || (!dto.phoneNumberId && !dto.coexistence))
      throw new BadRequestException('Faltan datos del Embedded Signup');
    return this.service.connectViaOAuth(req.user.tenantId, dto);
  }

  @Post(':id/oauth/refresh')
  refreshOAuthToken(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.refreshOAuthToken(id, req.user.tenantId);
  }

  /** URL + verify token del webhook Cloud API a nivel de app (para pegar en Meta). */
  @Get('webhook-url')
  async webhookUrl(@Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return {
      url: this.service.globalCloudWebhookUrl(),
      verifyToken: await this.service.globalVerifyToken(req.user.tenantId),
    };
  }

  @Audit({ action: 'channels.connected', resource: 'whatsapp' })
  @Post()
  async create(@Body() dto: CreateWhatsAppAccountDto, @Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    if (!dto.label || !dto.provider)
      throw new BadRequestException('Faltan label o provider');
    await this.limits?.assertCanAdd(req.user.tenantId, 'whatsappNumbers');
    return this.service.create(req.user.tenantId, dto);
  }

  @Get(':id/status')
  status(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.status(id, req.user.tenantId);
  }

  @Post(':id/test')
  test(
    @Param('id') id: string,
    @Body() dto: { phone: string },
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, MANAGE_ROLES);
    if (!dto.phone)
      throw new BadRequestException('Falta el número de teléfono');
    return this.service.test(id, req.user.tenantId, dto.phone);
  }

  @Post(':id/webhook')
  configureWebhook(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.configureWebhook(id, req.user.tenantId);
  }

  @Patch(':id/default')
  setDefault(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.setDefault(id, req.user.tenantId);
  }

  /** Envío de conversiones a Meta Ads (HU109): obtiene o crea el dataset. */
  @Audit({ action: 'channels.meta_conversions', resource: 'whatsapp' })
  @Patch(':id/meta-conversions')
  metaConversions(
    @Param('id') id: string,
    @Body() dto: MetaConversionsDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.setMetaConversions(id, req.user.tenantId, dto.enabled);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateWhatsAppAccountDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.update(id, req.user.tenantId, dto);
  }

  @Audit({ action: 'channels.disconnected', resource: 'whatsapp' })
  @Delete(':id')
  remove(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.remove(id, req.user.tenantId);
  }
}
