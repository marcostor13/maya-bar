import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ModuleGuard } from '../roles/module.guard';
import {
  assertRole,
  CRM_ROLES,
  MANAGE_ROLES,
  type AuthReq,
} from '../auth/permissions';
import { ProspectingService } from './prospecting.service';
import { ProspectingSchedulesService } from './prospecting-schedules.service';
import { ProspectingWorker } from './prospecting-worker.service';
import {
  ConvertToCustomerDto,
  ConvertToLeadDto,
  CreateProspectDto,
  CreateScheduleDto,
  CreateSearchDto,
  GenerateMaterialDto,
  ResearchProspectsDto,
  UpdateProspectDto,
  UpdateScheduleDto,
} from './dto/prospecting.dto';

/**
 * Prospección: buscar empresas, investigarlas, preparar material y pasarlas a
 * contactos y seguimiento. Comparte el permiso de `leads` porque su resultado
 * son oportunidades del embudo.
 */
@Controller('prospecting')
@UseGuards(JwtAuthGuard, ModuleGuard('leads'))
export class ProspectingController {
  constructor(
    private service: ProspectingService,
    private schedules: ProspectingSchedulesService,
    private worker: ProspectingWorker,
  ) {}

  /** Lugares para elegir la zona de la búsqueda (HU106). */
  @Get('geocode')
  geocode(@Request() req: AuthReq, @Query('q') q: string) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.geocode(q);
  }

  // ── Programaciones (HU108): gastan dinero solas, las maneja gestión ─────

  @Get('schedules')
  listSchedules(@Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.schedules.list(req.user.tenantId);
  }

  @Post('schedules')
  async createSchedule(
    @Body() dto: CreateScheduleDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, MANAGE_ROLES);
    const schedule = await this.schedules.create(
      req.user.tenantId,
      req.user.userId,
      dto,
    );
    void this.worker.kick();
    return schedule;
  }

  @Patch('schedules/:id')
  updateSchedule(
    @Param('id') id: string,
    @Body() dto: UpdateScheduleDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.schedules.update(id, req.user.tenantId, dto);
  }

  @Post('schedules/:id/run')
  async runSchedule(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    const search = await this.schedules.runNow(id, req.user.tenantId);
    void this.worker.kick();
    return search;
  }

  @Delete('schedules/:id')
  removeSchedule(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.schedules.remove(id, req.user.tenantId);
  }

  @Get('integrations')
  integrations(@Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.integrations(req.user.tenantId);
  }

  @Get('searches')
  listSearches(@Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.listSearches(req.user.tenantId);
  }

  @Post('searches')
  createSearch(@Body() dto: CreateSearchDto, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.createSearch(req.user.tenantId, req.user.userId, dto);
  }

  @Get('searches/:id')
  findSearch(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.findSearch(id, req.user.tenantId);
  }

  @Post('searches/:id/retry')
  retrySearch(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.retrySearch(id, req.user.tenantId);
  }

  @Delete('searches/:id')
  removeSearch(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.service.removeSearch(id, req.user.tenantId);
  }

  @Get('prospects')
  listProspects(
    @Request() req: AuthReq,
    @Query('status') status?: string,
    @Query('q') q?: string,
    @Query('searchId') searchId?: string,
    @Query('channel') channel?: string,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.listProspects(req.user.tenantId, {
      status,
      q,
      searchId,
      channel,
    });
  }

  @Post('prospects')
  createProspect(@Body() dto: CreateProspectDto, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.createProspect(req.user.tenantId, req.user.userId, dto);
  }

  @Post('prospects/research')
  research(@Body() dto: ResearchProspectsDto, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.queueResearch(dto.ids, req.user.tenantId);
  }

  @Get('prospects/:id')
  findProspect(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.findProspect(id, req.user.tenantId);
  }

  @Patch('prospects/:id')
  updateProspect(
    @Param('id') id: string,
    @Body() dto: UpdateProspectDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.updateProspect(id, req.user.tenantId, dto);
  }

  @Delete('prospects/:id')
  removeProspect(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.removeProspect(id, req.user.tenantId);
  }

  @Post('prospects/:id/material')
  material(
    @Param('id') id: string,
    @Body() dto: GenerateMaterialDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.queueMaterial(id, req.user.tenantId, dto.instructions);
  }

  @Post('prospects/:id/customer')
  toCustomer(
    @Param('id') id: string,
    @Body() dto: ConvertToCustomerDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.toCustomer(
      id,
      req.user.tenantId,
      req.user.userId,
      req.user.role,
      dto,
    );
  }

  @Post('prospects/:id/lead')
  toLead(
    @Param('id') id: string,
    @Body() dto: ConvertToLeadDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.toLead(
      id,
      req.user.tenantId,
      req.user.userId,
      req.user.role,
      dto,
    );
  }
}
