import { AwayMessageDto } from '../shared/away-message';
import {
  Controller,
  Get,
  Post,
  Patch,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
  Request,
  BadRequestException,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { assertRole, MANAGE_ROLES, type AuthReq } from '../auth/permissions';
import {
  assertSuperAdmin,
  stripTechnicalFields,
} from '../shared/channel-health';
import { InstagramAccountsService } from './instagram-accounts.service';
import { InstagramOAuthService } from '../instagram/instagram-oauth.service';
import {
  CreateInstagramAccountDto,
  UpdateInstagramAccountDto,
} from './dto/instagram-account.dto';
import { IceBreakersDto } from '../shared/meta-interactive.dto';

import { Audit } from '../audit/audit.decorator';
@Controller('instagram-accounts')
@UseGuards(JwtAuthGuard)
export class InstagramAccountsController {
  constructor(
    private service: InstagramAccountsService,
    private oauth: InstagramOAuthService,
  ) {}

  @Get()
  findAll(@Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.findAll(req.user.tenantId);
  }

  /** Genera la URL de autorización de Meta para que el usuario conecte su propia cuenta. */
  @Get('oauth/start')
  oauthStart(@Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    const state = this.oauth.signState(req.user.tenantId);
    return { url: this.oauth.buildAuthorizeUrl(state) };
  }

  @Post(':id/oauth/refresh')
  refreshOAuthToken(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.refreshOAuthToken(id, req.user.tenantId);
  }

  /** Confirma "Mover a esta empresa" una cuenta activa en otra (HU118). */
  @Audit({ action: 'channels.connected', resource: 'instagram' })
  @Post('oauth/pending/:pendingId/confirm')
  confirmPending(
    @Param('pendingId') pendingId: string,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.confirmPending(pendingId, req.user.tenantId);
  }

  @Audit({ action: 'channels.connected', resource: 'instagram' })
  @Post()
  create(@Body() dto: CreateInstagramAccountDto, @Request() req: AuthReq) {
    assertSuperAdmin(req.user.role);
    if (!dto.label) throw new BadRequestException('Falta el label');
    return this.service.create(req.user.tenantId, dto);
  }

  @Get('webhook-url')
  webhookUrl(@Request() req: AuthReq) {
    assertSuperAdmin(req.user.role);
    return {
      url: this.service.globalWebhookUrl(),
      verifyToken: this.service.globalVerifyToken(),
    };
  }

  @Get(':id/status')
  status(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.status(id, req.user.tenantId);
  }

  /** Respuesta fuera de horario (HU122). */
  @Get(':id/away')
  getAway(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.getAway(id, req.user.tenantId);
  }

  @Put(':id/away')
  @Audit({ action: 'channels.updated', resource: 'instagram' })
  setAway(
    @Param('id') id: string,
    @Body() dto: AwayMessageDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.setAway(id, req.user.tenantId, dto);
  }
  @Get(':id/ice-breakers')
  getIceBreakers(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.getIceBreakers(id, req.user.tenantId);
  }

  @Put(':id/ice-breakers')
  @Audit({ action: 'channels.updated', resource: 'instagram' })
  setIceBreakers(
    @Param('id') id: string,
    @Body() dto: IceBreakersDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.setIceBreakers(id, req.user.tenantId, dto.questions);
  }

  @Post(':id/subscribe')
  subscribeWebhook(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.subscribeWebhook(id, req.user.tenantId);
  }

  @Post(':id/test')
  test(
    @Param('id') id: string,
    @Body() dto: { recipientId: string },
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, MANAGE_ROLES);
    if (!dto.recipientId)
      throw new BadRequestException('Falta el IGSID del destinatario');
    return this.service.test(id, req.user.tenantId, dto.recipientId);
  }

  @Patch(':id/default')
  setDefault(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.setDefault(id, req.user.tenantId);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateInstagramAccountDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.update(
      id,
      req.user.tenantId,
      stripTechnicalFields(req.user.role, dto),
    );
  }

  @Audit({ action: 'channels.disconnected', resource: 'instagram' })
  @Delete(':id')
  remove(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.remove(id, req.user.tenantId);
  }
}
