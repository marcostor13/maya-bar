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
import { MessengerAccountsService } from './messenger-accounts.service';
import { MessengerOAuthService } from '../messenger/messenger-oauth.service';
import {
  CreateMessengerAccountDto,
  UpdateMessengerAccountDto,
  ConnectPendingPagesDto,
} from './dto/messenger-account.dto';

import { Audit } from '../audit/audit.decorator';
import { MessengerProfileDto } from '../shared/meta-interactive.dto';
import { MetaConversionsDto } from '../whatsapp-accounts/dto/whatsapp-account.dto';
@Controller('messenger-accounts')
@UseGuards(JwtAuthGuard)
export class MessengerAccountsController {
  constructor(
    private service: MessengerAccountsService,
    private oauth: MessengerOAuthService,
  ) {}

  @Get()
  findAll(@Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.findAll(req.user.tenantId);
  }

  /** Genera la URL de autorización de Meta para que el usuario conecte sus Páginas. */
  @Get('oauth/start')
  oauthStart(@Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    const state = this.oauth.signState(req.user.tenantId);
    return { url: this.oauth.buildAuthorizeUrl(state) };
  }

  /** Páginas autorizadas en Facebook, para elegir cuáles conectar (HU118). */
  @Get('oauth/pending/:pendingId')
  pendingPages(@Param('pendingId') pendingId: string, @Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.pendingPages(pendingId, req.user.tenantId);
  }

  @Audit({ action: 'channels.connected', resource: 'messenger' })
  @Post('oauth/pending/:pendingId/connect')
  connectPending(
    @Param('pendingId') pendingId: string,
    @Body() dto: ConnectPendingPagesDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.connectPending(
      pendingId,
      req.user.tenantId,
      dto.pageIds,
      dto.move === true,
    );
  }

  @Audit({ action: 'channels.connected', resource: 'messenger' })
  @Post()
  create(@Body() dto: CreateMessengerAccountDto, @Request() req: AuthReq) {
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
  @Audit({ action: 'channels.updated', resource: 'messenger' })
  setAway(
    @Param('id') id: string,
    @Body() dto: AwayMessageDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.setAway(id, req.user.tenantId, dto);
  }
  @Get(':id/profile')
  getProfile(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.getProfile(id, req.user.tenantId);
  }

  @Put(':id/profile')
  @Audit({ action: 'channels.updated', resource: 'messenger' })
  setProfile(
    @Param('id') id: string,
    @Body() dto: MessengerProfileDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.setProfile(id, req.user.tenantId, dto);
  }

  /** Conversiones de los chats de anuncios a Meta Ads (HU121). */
  @Patch(':id/meta-conversions')
  @Audit({ action: 'channels.meta_conversions', resource: 'messenger' })
  metaConversions(
    @Param('id') id: string,
    @Body() dto: MetaConversionsDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.setMetaConversions(id, req.user.tenantId, dto.enabled);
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
      throw new BadRequestException('Falta el PSID del destinatario');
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
    @Body() dto: UpdateMessengerAccountDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.update(
      id,
      req.user.tenantId,
      stripTechnicalFields(req.user.role, dto),
    );
  }

  @Audit({ action: 'channels.disconnected', resource: 'messenger' })
  @Delete(':id')
  remove(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.remove(id, req.user.tenantId);
  }
}
