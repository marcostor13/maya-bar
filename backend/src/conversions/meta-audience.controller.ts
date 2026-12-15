import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { assertRole, MANAGE_ROLES, type AuthReq } from '../auth/permissions';
import { Audit } from '../audit/audit.decorator';
import { MetaAudienceService } from './meta-audience.service';
import { MetaAudienceDto } from './dto/meta-audience.dto';

/** Público de compradores en Meta Ads, por número de WhatsApp (HU113). */
@Controller('whatsapp-accounts')
@UseGuards(JwtAuthGuard)
export class MetaAudienceController {
  constructor(private service: MetaAudienceService) {}

  @Get(':id/ad-accounts')
  adAccounts(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.adAccounts(id, req.user.tenantId);
  }

  @Audit({
    action: 'channels.meta_audience',
    resource: 'whatsapp',
    bodyFields: ['enabled', 'adAccountId'],
  })
  @Patch(':id/meta-audience')
  configure(
    @Param('id') id: string,
    @Body() dto: MetaAudienceDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.configure(id, req.user.tenantId, dto);
  }

  @Post(':id/meta-audience/sync')
  sync(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.syncNow(id, req.user.tenantId);
  }
}
