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
import { LeadsService } from './leads.service';
import { LeadStagesService } from './lead-stages.service';
import {
  CreateActivityDto,
  CreateLeadDto,
  CreateLeadStageDto,
  MoveLeadDto,
  ReleaseLeadDto,
  ReorderLeadStagesDto,
  TransferLeadDto,
  UpdateActivityDto,
  UpdateLeadDto,
  UpdateLeadStageDto,
} from './dto/lead.dto';

@Controller('leads')
@UseGuards(JwtAuthGuard, ModuleGuard('leads'))
export class LeadsController {
  constructor(
    private service: LeadsService,
    private stageConfig: LeadStagesService,
  ) {}

  /** Embudo del tenant: lo consume el tablero para pintar las columnas. */
  @Get('stages')
  stages(@Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.stages(req.user.tenantId);
  }

  // Configuración del embudo: solo quien administra. Rutas estáticas antes de
  // las de `:id` para que Nest no las confunda con una oportunidad.

  @Post('stages')
  createStage(@Body() dto: CreateLeadStageDto, @Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.stageConfig.create(req.user.tenantId, dto);
  }

  @Patch('stages/reorder')
  reorderStages(@Body() dto: ReorderLeadStagesDto, @Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.stageConfig.reorder(req.user.tenantId, dto.keys);
  }

  @Patch('stages/:key')
  updateStage(
    @Param('key') key: string,
    @Body() dto: UpdateLeadStageDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.stageConfig.update(req.user.tenantId, key, dto);
  }

  /** Si la etapa tiene oportunidades, `moveTo` dice adónde pasan. */
  @Delete('stages/:key')
  removeStage(
    @Param('key') key: string,
    @Request() req: AuthReq,
    @Query('moveTo') moveTo?: string,
  ) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.stageConfig.remove(req.user.tenantId, key, moveTo || undefined);
  }

  @Get('board')
  board(
    @Request() req: AuthReq,
    @Query('ownerId') ownerId?: string,
    @Query('q') q?: string,
    @Query('tag') tag?: string,
    @Query('overdue') overdue?: string,
    @Query('closing') closing?: string,
    @Query('heat') heat?: string,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.board(
      req.user.tenantId,
      req.user.userId,
      req.user.role,
      {
        ownerId,
        q,
        tag,
        overdue: overdue === 'true',
        closing: closing === 'true',
        heat,
      },
    );
  }

  @Get('stats')
  stats(@Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.stats(
      req.user.tenantId,
      req.user.userId,
      req.user.role,
    );
  }

  /** Tareas pendientes con vencimiento, ordenadas por fecha. */
  @Get('agenda')
  agenda(@Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.agenda(
      req.user.tenantId,
      req.user.userId,
      req.user.role,
    );
  }

  /** Usuarios del tenant que pueden llevar el seguimiento. */
  @Get('owners')
  owners(@Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.owners(req.user.tenantId);
  }

  /** Contactos del tenant para el selector del alta rápida. */
  @Get('customers')
  customers(@Request() req: AuthReq, @Query('q') q?: string) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.searchCustomers(req.user.tenantId, q ?? '');
  }

  @Get()
  list(
    @Request() req: AuthReq,
    @Query('stage') stage?: string,
    @Query('status') status?: string,
    @Query('ownerId') ownerId?: string,
    @Query('q') q?: string,
    @Query('tag') tag?: string,
    @Query('overdue') overdue?: string,
    @Query('heat') heat?: string,
    @Query('sort') sort?: string,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.list(
      req.user.tenantId,
      req.user.userId,
      req.user.role,
      {
        stage,
        status,
        ownerId,
        q,
        tag,
        overdue: overdue === 'true',
        heat,
        sort,
      },
    );
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.findOne(
      id,
      req.user.tenantId,
      req.user.userId,
      req.user.role,
    );
  }

  @Get(':id/activities')
  activities(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.listActivities(
      id,
      req.user.tenantId,
      req.user.userId,
      req.user.role,
    );
  }

  @Post()
  create(@Body() dto: CreateLeadDto, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.create(
      req.user.tenantId,
      req.user.userId,
      req.user.role,
      dto,
    );
  }

  @Post(':id/activities')
  addActivity(
    @Param('id') id: string,
    @Body() dto: CreateActivityDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.addActivity(
      id,
      req.user.tenantId,
      req.user.userId,
      req.user.role,
      dto,
    );
  }

  /** Toma una oportunidad de la bolsa sin asignar. */
  @Patch(':id/claim')
  claim(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.claim(
      id,
      req.user.tenantId,
      req.user.userId,
      req.user.role,
    );
  }

  /** La devuelve a la bolsa. Solo su responsable o quien supervisa. */
  @Patch(':id/release')
  release(
    @Param('id') id: string,
    @Body() dto: ReleaseLeadDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.release(
      id,
      req.user.tenantId,
      req.user.userId,
      req.user.role,
      dto,
    );
  }

  /** La deriva a otra persona del equipo. */
  @Patch(':id/transfer')
  transfer(
    @Param('id') id: string,
    @Body() dto: TransferLeadDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.transfer(
      id,
      req.user.tenantId,
      req.user.userId,
      req.user.role,
      dto,
    );
  }

  @Patch(':id/move')
  move(
    @Param('id') id: string,
    @Body() dto: MoveLeadDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.move(
      id,
      req.user.tenantId,
      req.user.userId,
      req.user.role,
      dto,
    );
  }

  @Patch(':id/activities/:activityId')
  updateActivity(
    @Param('id') id: string,
    @Param('activityId') activityId: string,
    @Body() dto: UpdateActivityDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.updateActivity(
      id,
      activityId,
      req.user.tenantId,
      req.user.userId,
      req.user.role,
      dto,
    );
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateLeadDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.update(
      id,
      req.user.tenantId,
      req.user.userId,
      req.user.role,
      dto,
    );
  }

  @Delete(':id/activities/:activityId')
  removeActivity(
    @Param('id') id: string,
    @Param('activityId') activityId: string,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.removeActivity(
      id,
      activityId,
      req.user.tenantId,
      req.user.userId,
      req.user.role,
    );
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.remove(
      id,
      req.user.tenantId,
      req.user.userId,
      req.user.role,
    );
  }
}
