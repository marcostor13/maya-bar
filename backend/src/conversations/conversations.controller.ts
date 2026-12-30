import {
  Controller,
  Get,
  HttpCode,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  Res,
  StreamableFile,
} from '@nestjs/common';
import { Types } from 'mongoose';
import { ModuleGuard, RouteAction } from '../roles/module.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  assertRole,
  CRM_ROLES,
  isLeadSupervisor,
  LEAD_SUPERVISOR_ROLES,
  type AuthReq,
} from '../auth/permissions';
import { ConversationsService } from './conversations.service';
import {
  SendMessageDto,
  AutoReplyDto,
  StatusDto,
  SaveContactDto,
  SetTagsDto,
  SendToPipelineDto,
  MarkSaleDto,
  DoNotContactDto,
  BlockContactDto,
  BulkDeleteDto,
  ManualBlockDto,
  ComposeEmailDto,
  ScheduleMessageDto,
  ConversationTaskDto,
  CompleteTaskDto,
  TakeConversationDto,
  AssignConversationDto,
  SendTemplateDto,
} from './dto/conversation.dto';
import { ConversationTemplatesService } from './conversation-templates.service';
import { ConversationAssignmentService } from './conversation-assignment.service';
import { InboxToolsService } from './inbox-tools.service';
import { ConversationTrashService } from './conversation-trash.service';
import { BlockedContactsService } from './blocked-contacts.service';

import { Audit } from '../audit/audit.decorator';
@Controller('conversations')
@UseGuards(JwtAuthGuard, ModuleGuard('inbox'))
export class ConversationsController {
  constructor(
    private service: ConversationsService,
    private tools: InboxToolsService,
    private assignment: ConversationAssignmentService,
    private trash: ConversationTrashService,
    private blocks: BlockedContactsService,
    private templates: ConversationTemplatesService,
  ) {}

  /** Quién actúa, con su nombre para la papelera y los bloqueos. */
  private async actor(req: AuthReq) {
    return {
      userId: req.user.userId,
      name: await this.assignment.nameOf(req.user.userId),
    };
  }

  /** Exportar todas las conversaciones (solo el administrador; HU51). */
  @Audit({ action: 'conversations.export', resource: 'conversation' })
  @Get('export.csv')
  async exportCsv(
    @Request() req: AuthReq,
    @Res({ passthrough: true }) res: { setHeader(k: string, v: string): void },
  ) {
    if (req.user.role !== 'TENANT_ADMIN' || !req.user.tenantId)
      throw new ForbiddenException(
        'Solo el administrador puede exportar las conversaciones',
      );
    const csv = await this.service.exportCsv(req.user.tenantId);
    (req as AuthReq & { auditDetails?: Record<string, unknown> }).auditDetails =
      {
        rows: csv ? csv.split(String.fromCharCode(10)).length - 1 : 0,
      };
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="conversaciones.csv"',
    );
    return new StreamableFile(Buffer.from('﻿' + csv, 'utf-8'), {
      type: 'text/csv; charset=utf-8',
    });
  }

  // ── Permisos para la interfaz ──

  @Get('permissions')
  async permissions(@Request() req: AuthReq) {
    return {
      canDelete: await this.trash.canDelete(req.user.tenantId, req.user.role),
    };
  }

  // ── Papelera (rutas fijas antes de `:id`) ──

  @Get('trash')
  async trashList(@Request() req: AuthReq) {
    await this.trash.assertCanDelete(req.user.tenantId, req.user.role);
    return this.trash.list(req.user.tenantId);
  }

  @Post('trash/:id/restore')
  async restore(@Param('id') id: string, @Request() req: AuthReq) {
    await this.trash.assertCanDelete(req.user.tenantId, req.user.role);
    return this.trash.restore(req.user.tenantId, id, await this.actor(req));
  }

  @Audit({ action: 'conversations.purged', resource: 'conversation' })
  @Delete('trash/:id')
  async purge(@Param('id') id: string, @Request() req: AuthReq) {
    await this.trash.assertCanDelete(req.user.tenantId, req.user.role);
    return this.trash.purge(req.user.tenantId, id, await this.actor(req));
  }

  @Audit({ action: 'conversations.trash_emptied', resource: 'conversation' })
  @Delete('trash')
  async emptyTrash(@Request() req: AuthReq) {
    await this.trash.assertCanDelete(req.user.tenantId, req.user.role);
    return this.trash.empty(req.user.tenantId, await this.actor(req));
  }

  /**
   * Elimina (a la papelera) una o varias conversaciones. Con `block`, antes
   * bloquea a cada contacto ("Eliminar y bloquear").
   */
  @Audit({
    action: 'conversations.deleted',
    resource: 'conversation',
    details: (r) => ({
      count: Array.isArray(r.body?.ids) ? r.body.ids.length : undefined,
      block: r.body?.block,
    }),
  })
  @Post('bulk-delete')
  async bulkDelete(@Body() dto: BulkDeleteDto, @Request() req: AuthReq) {
    await this.trash.assertCanDelete(req.user.tenantId, req.user.role);
    const actor = await this.actor(req);
    let blocked = 0;
    const channelErrors: string[] = [];
    if (dto.block) {
      assertRole(req.user.role, CRM_ROLES);
      for (const id of dto.ids) {
        const res = await this.service
          .setBlocked(
            id,
            req.user.tenantId,
            req.user.userId,
            true,
            dto.reason,
            {
              allChannels: dto.allChannels,
              userName: actor.name,
            },
          )
          .catch((err: unknown) => {
            if (err instanceof NotFoundException) return null;
            throw err;
          });
        if (!res) continue;
        blocked++;
        if (res.channelError) channelErrors.push(res.channelError);
      }
    }
    const res = await this.trash.trash(req.user.tenantId, dto.ids, actor);
    return {
      ...res,
      blocked,
      // Quedaron bloqueados en la plataforma, pero WhatsApp no lo aceptó.
      ...(channelErrors.length ? { channelErrors } : {}),
    };
  }

  // ── Contactos bloqueados ──

  @Get('blocked')
  blockedList(@Request() req: AuthReq, @Query('q') q?: string) {
    assertRole(req.user.role, CRM_ROLES);
    return this.blocks.list(req.user.tenantId, q);
  }

  @Post('blocked')
  async blockManual(@Body() dto: ManualBlockDto, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    const actor = await this.actor(req);
    return this.service.blockManual(req.user.tenantId, req.user.userId, {
      ...dto,
      userName: actor.name,
    });
  }

  // Desbloquear y cancelar un programado son editar, no eliminar conversaciones.
  @RouteAction('edit')
  @Delete('blocked/:id')
  unblockEntry(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.unblockEntry(req.user.tenantId, id);
  }

  @Get()
  async list(
    @Request() req: AuthReq,
    @Query('channel') channel?: string,
    @Query('accountId') accountId?: string,
    @Query('status') status?: string,
    @Query('q') q?: string,
    @Query('unread') unread?: string,
    @Query('agentId') agentId?: string,
    @Query('tags') tags?: string,
    @Query('blocked') blocked?: string,
    @Query('assigned') assigned?: string,
    @Query('campaign') campaign?: string,
    /** Chats de un cliente concreto, para abrirlos desde su ficha (HU141). */
    @Query('customerId') customerId?: string,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    const tenantId = req.user.tenantId;
    const tagList = (tags ?? '')
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const [agent, tagged] = await Promise.all([
      agentId && Types.ObjectId.isValid(agentId)
        ? this.tools.agentScope(tenantId, agentId)
        : undefined,
      tagList.length
        ? this.tools.customerIdsByTags(tenantId, tagList)
        : undefined,
    ]);
    let customerIds = tagged;
    if (customerId) {
      // Un id inválido no coincide con nadie: nunca devuelve toda la bandeja.
      const only = Types.ObjectId.isValid(customerId)
        ? [new Types.ObjectId(customerId)]
        : [];
      customerIds = tagged
        ? only.filter((id) => tagged.some((t) => t.equals(id)))
        : only;
    }
    return this.service.listConversations(tenantId, {
      channel,
      accountId,
      status,
      q,
      unread: unread === 'true',
      agent,
      customerIds,
      blocked: blocked === 'true',
      assigned:
        assigned && ['me', 'unassigned', 'ai', 'others'].includes(assigned)
          ? { mode: assigned, userId: req.user.userId }
          : undefined,
      campaign,
    });
  }

  /** Agentes IA del tenant, para filtrar la bandeja por agente. */
  @Get('agents')
  agents(@Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.tools.listAgents(req.user.tenantId);
  }

  /** Cuentas conectadas (WhatsApp + Instagram) para el selector de la bandeja. */
  @Get('accounts')
  accounts(@Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.listAccounts(req.user.tenantId);
  }

  /** Etiquetas ya usadas en el tenant, para sugerirlas al clasificar. */
  @Get('tags')
  tags(@Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.availableTags(req.user.tenantId);
  }

  /** Campañas (anuncios de Meta y campañas de Maya) de las que vienen los chats. */
  @Get('campaigns')
  campaigns(@Request() req: AuthReq, @Query('channel') channel?: string) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.listCampaigns(req.user.tenantId, channel);
  }

  /** Vendedores con acceso a la bandeja, para asignar chats. */
  @Get('team')
  team(@Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.assignment.team(req.user.tenantId);
  }

  @Get('unread-count')
  unreadCount(@Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.unreadTotal(req.user.tenantId);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.getConversation(id, req.user.tenantId);
  }

  @Get(':id/messages')
  messages(
    @Param('id') id: string,
    @Request() req: AuthReq,
    @Query('before') before?: string,
    @Query('limit') limit?: string,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.listMessages(id, req.user.tenantId, {
      before,
      limit: limit ? Number(limit) : undefined,
    });
  }

  /** Correo nuevo a un destinatario (crea la conversación si no existe). */
  @Post('email/compose')
  compose(@Body() dto: ComposeEmailDto, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.composeEmail(req.user.tenantId, req.user.userId, dto);
  }

  @Post(':id/messages')
  send(
    @Param('id') id: string,
    @Body() dto: SendMessageDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    if (!dto.text?.trim() && !dto.mediaUrl)
      throw new BadRequestException('El mensaje está vacío');
    return this.service.sendManual(
      id,
      req.user.tenantId,
      req.user.userId,
      dto,
      { background: true },
    );
  }

  /** Ventana de 24 h de WhatsApp Cloud API del chat (HU27). */
  @Get(':id/window')
  window(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.getWindow(id, req.user.tenantId);
  }

  /** Plantillas aprobadas que se pueden enviar por la cuenta del chat (HU27). */
  @Get(':id/templates')
  chatTemplates(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.templates.list(id, req.user.tenantId);
  }

  /** Vuelve a leer de Meta las plantillas de la cuenta del chat. */
  @Post(':id/templates/sync')
  @HttpCode(200)
  syncChatTemplates(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.templates.refresh(id, req.user.tenantId);
  }

  /** Envía una plantilla aprobada: reabre la ventana de 24 h (HU27). */
  @Post(':id/messages/template')
  sendTemplate(
    @Param('id') id: string,
    @Body() dto: SendTemplateDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.templates.send(id, req.user.tenantId, req.user.userId, dto);
  }

  /** Reintenta a mano un mensaje que no se envió (HU24). */
  @Post(':id/messages/:messageId/retry')
  retry(
    @Param('id') id: string,
    @Param('messageId') messageId: string,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.retryMessage(
      id,
      messageId,
      req.user.tenantId,
      req.user.userId,
    );
  }

  /** Mensajes programados pendientes (o fallidos) del chat. */
  @Get(':id/scheduled')
  scheduled(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.tools.listScheduled(id, req.user.tenantId);
  }

  @Post(':id/scheduled')
  schedule(
    @Param('id') id: string,
    @Body() dto: ScheduleMessageDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.tools.schedule(id, req.user.tenantId, req.user.userId, dto);
  }

  // Desbloquear y cancelar un programado son editar, no eliminar conversaciones.
  @RouteAction('edit')
  @Delete(':id/scheduled/:scheduledId')
  cancelScheduled(
    @Param('id') id: string,
    @Param('scheduledId') scheduledId: string,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.tools.cancelScheduled(id, scheduledId, req.user.tenantId);
  }

  /** Tareas pendientes del contacto del chat (en sus oportunidades abiertas). */
  @Get(':id/tasks')
  tasks(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.tools.listTasks(
      id,
      req.user.tenantId,
      req.user.userId,
      req.user.role,
    );
  }

  /** Acceso directo del chat: volver a llamar, reunión, enviar correo… */
  @Post(':id/tasks')
  createTask(
    @Param('id') id: string,
    @Body() dto: ConversationTaskDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.tools.createTask(
      id,
      req.user.tenantId,
      req.user.userId,
      req.user.role,
      dto,
    );
  }

  @Patch(':id/tasks/:leadId/:taskId')
  completeTask(
    @Param('id') id: string,
    @Param('leadId') leadId: string,
    @Param('taskId') taskId: string,
    @Body() dto: CompleteTaskDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.tools.completeTask(
      id,
      leadId,
      taskId,
      req.user.tenantId,
      req.user.userId,
      req.user.role,
      dto.done,
    );
  }

  /** Guarda a quien escribe como contacto del CRM (y opcionalmente crea lead). */
  @Post(':id/contact')
  saveContact(
    @Param('id') id: string,
    @Body() dto: SaveContactDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.saveContact(
      id,
      req.user.tenantId,
      req.user.userId,
      req.user.role,
      dto,
    );
  }

  /** Clasifica el chat: fija las etiquetas de su contacto (lo crea si hace falta). */
  @Patch(':id/tags')
  setTags(
    @Param('id') id: string,
    @Body() dto: SetTagsDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.setTags(
      id,
      req.user.tenantId,
      req.user.userId,
      req.user.role,
      dto.tags,
    );
  }

  /**
   * Da de baja (o reactiva) al contacto en la lista de no contactar. Deja de
   * entrar en campañas y el agente IA deja de responderle.
   */
  @Patch(':id/do-not-contact')
  doNotContact(
    @Param('id') id: string,
    @Body() dto: DoNotContactDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.setDoNotContact(
      id,
      req.user.tenantId,
      req.user.userId,
      dto.blocked,
      dto.reason,
    );
  }

  /**
   * Bloquea (o desbloquea) el contacto del chat: sus mensajes se descartan, no
   * se le puede escribir y, en WhatsApp, queda bloqueado también en el canal.
   */
  @Patch(':id/block')
  async block(
    @Param('id') id: string,
    @Body() dto: BlockContactDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.setBlocked(
      id,
      req.user.tenantId,
      req.user.userId,
      dto.blocked,
      dto.reason,
      {
        allChannels: dto.allChannels,
        userName: await this.assignment.nameOf(req.user.userId),
      },
    );
  }

  /** Manda el chat al embudo: crea la oportunidad enlazada a la conversación. */
  @Post(':id/lead')
  sendToPipeline(
    @Param('id') id: string,
    @Body() dto: SendToPipelineDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.sendToPipeline(
      id,
      req.user.tenantId,
      req.user.userId,
      req.user.role,
      dto,
    );
  }

  /** Marca el chat como venta con su monto (HU110). */
  @Post(':id/sale')
  @Audit({
    action: 'conversations.sale',
    resource: 'conversation',
    bodyFields: ['value', 'currency'],
  })
  markSale(
    @Param('id') id: string,
    @Body() dto: MarkSaleDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.markSale(
      id,
      req.user.tenantId,
      req.user.userId,
      req.user.role,
      dto,
    );
  }

  /** Contacto vinculado y sus oportunidades, para el panel del chat. */
  @Get(':id/contact')
  crmCard(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.crmCard(id, req.user.tenantId);
  }

  @Patch(':id/read')
  markRead(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.markRead(id, req.user.tenantId);
  }

  /** Tomar el chat. `force` (supervisores) se lo quita a quien lo tenga. */
  @Post(':id/take')
  take(
    @Param('id') id: string,
    @Body() dto: TakeConversationDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.assignment.take(
      id,
      req.user.tenantId,
      { userId: req.user.userId, role: req.user.role },
      dto.force === true,
    );
  }

  /** Devolver el chat a la cola sin asignar. */
  @Post(':id/release')
  release(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.assignment.release(id, req.user.tenantId, {
      userId: req.user.userId,
      role: req.user.role,
    });
  }

  /** Asignar o transferir el chat a otra persona del equipo. */
  @Post(':id/assign')
  assign(
    @Param('id') id: string,
    @Body() dto: AssignConversationDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    return this.assignment.assign(
      id,
      req.user.tenantId,
      { userId: req.user.userId, role: req.user.role },
      dto.userId,
    );
  }

  /**
   * El agente responde los chats que quedaron sin respuesta (dentro de 24 h).
   * El superadmin indica la empresa en `tenantId`.
   */
  @Audit({ action: 'conversations.agent_catch_up', resource: 'conversation' })
  @Post('agent/catch-up')
  agentCatchUp(@Body() dto: { tenantId?: string }, @Request() req: AuthReq) {
    assertRole(req.user.role, LEAD_SUPERVISOR_ROLES);
    const tenantId =
      req.user.role === 'SUPERADMIN' ? dto?.tenantId : req.user.tenantId;
    if (!tenantId || !Types.ObjectId.isValid(tenantId))
      throw new BadRequestException('Falta la empresa');
    return this.service.agentCatchUp(tenantId);
  }

  /** El agente IA olvida lo anterior en todos los chats de la empresa (HU147). */
  @Audit({
    action: 'conversations.agent_context_reset_all',
    resource: 'conversation',
  })
  @Post('agent/reset-context')
  @HttpCode(200)
  resetAllAgentContexts(@Request() req: AuthReq) {
    // `assertRole` deja pasar a los roles propios de la empresa; esto afecta a
    // todos los chats y no se deshace, así que solo supervisores.
    if (!isLeadSupervisor(req.user.role))
      throw new ForbiddenException('Permiso insuficiente');
    if (!Types.ObjectId.isValid(req.user.tenantId))
      throw new BadRequestException('Falta la empresa');
    return this.service.resetAllAgentContexts(req.user.tenantId);
  }

  /** El agente IA contesta ahora lo que quedó sin responder (HU148). */
  @Post(':id/agent-reply')
  @HttpCode(200)
  forceAgentReply(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.forceAgentReply(id, req.user.tenantId, {
      userId: req.user.userId,
      role: req.user.role,
    });
  }

  /** El agente IA olvida lo anterior en esta conversación (HU147). */
  @Patch(':id/reset-context')
  resetAgentContext(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.service.resetAgentContext(id, req.user.tenantId, {
      userId: req.user.userId,
      role: req.user.role,
    });
  }

  /** Enciende/apaga la respuesta automática del agente en esta conversación. */
  @Patch(':id/auto-reply')
  autoReply(
    @Param('id') id: string,
    @Body() dto: AutoReplyDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    if (typeof dto.enabled !== 'boolean')
      throw new BadRequestException('Falta el valor de "enabled"');
    return this.service.setAutoReply(id, req.user.tenantId, dto.enabled, {
      userId: req.user.userId,
      role: req.user.role,
    });
  }

  @Patch(':id/status')
  status(
    @Param('id') id: string,
    @Body() dto: StatusDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, CRM_ROLES);
    if (dto.status !== 'open' && dto.status !== 'closed')
      throw new BadRequestException('Estado inválido');
    return this.service.setStatus(id, req.user.tenantId, dto.status);
  }

  /** Manda la conversación a la papelera (se puede restaurar 30 días). */
  @Audit({ action: 'conversations.deleted', resource: 'conversation' })
  @Delete(':id')
  async remove(@Param('id') id: string, @Request() req: AuthReq) {
    await this.trash.assertCanDelete(req.user.tenantId, req.user.role);
    const res = await this.trash.trash(
      req.user.tenantId,
      [id],
      await this.actor(req),
    );
    if (!res.trashed) throw new NotFoundException('Conversación no encontrada');
    return { deleted: true, trashed: true };
  }
}
