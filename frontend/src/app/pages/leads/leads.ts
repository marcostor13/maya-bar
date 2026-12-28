import { Component, inject, signal, computed, OnInit, HostListener } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  LucideAngularModule, Plus, X, Trash2, User, Mail, MessageSquare, StickyNote, PhoneCall, Users, CheckCircle2,
  Circle, Clock, LayoutGrid, List as ListIcon, Pencil,
  Hand, Forward, Undo2, Lock, Settings2, MoveRight,
} from 'lucide-angular';
import { initialLeadsView, saveLeadsView } from './leads-view';
import { ScoreBadgeComponent } from '../../shared/score-badge';
import { AuthService } from '../../auth/auth.service';
import { LeadAssignComponent, type AssignMode } from './lead-assign';
import { LeadStagesConfigComponent, type LeadStage } from './lead-stages-config';
import { ToastService } from '../../shared/toast';
import { ConfirmService } from '../../shared/confirm';
import { FormPageComponent, snapshotOf } from '../../shared/form-page';
import { LeadQuotesComponent } from './lead-quotes';
import { RoutingAvailabilityComponent } from './routing-availability';
import { RichText } from '../../shared/rich-text';
import { SaleDialogComponent, type SaleDialogResult } from '../inbox/sale-dialog';
import { environment } from '../../../environments/environment';
import { DialogFocusDirective } from '../../shared/dialog-focus';
import { ActionMenuComponent } from '../../shared/action-menu';
import { FilterBarComponent, type FilterChip } from '../../shared/filter-bar';
import { FieldComponent, PageHeaderComponent } from '../../shared/ui';

const API = environment.apiUrl;

type Stage = LeadStage;

interface CustomerRef {
  _id: string;
  name: string;
  email?: string;
  phone?: string;
  tags?: string[];
}

interface OwnerRef {
  _id: string;
  name?: string;
  email: string;
}

interface Lead {
  _id: string;
  customerId: CustomerRef | string;
  title: string;
  description?: string;
  stage: string;
  status: 'open' | 'won' | 'lost';
  value: number;
  currency: string;
  priority: 'low' | 'medium' | 'high';
  ownerId?: OwnerRef | string;
  source: string;
  conversationId?: string;
  tags: string[];
  expectedCloseDate?: string;
  closedAt?: string;
  lostReason?: string;
  lastActivityAt: string;
  nextActionAt?: string;
  nextActionTitle?: string;
  assignedAt?: string;
  /** Puntaje del contacto (HU70). */
  score?: number;
  scoreLabel?: 'hot' | 'warm' | 'cold';
  scoreReason?: string;
}

interface Column {
  stage: string;
  label: string;
  color: string;
  count: number;
  value: number;
  leads: Lead[];
}

interface Stats {
  open: number;
  openValue: number;
  weightedValue: number;
  wonThisMonth: number;
  wonValueThisMonth: number;
  lostThisMonth: number;
  conversionRate: number;
  overdueTasks: number;
  dueTodayTasks: number;
  unassigned?: number;
  mine?: number;
}

interface Activity {
  _id: string;
  type: string;
  title: string;
  body?: string;
  at: string;
  dueAt?: string;
  done: boolean;
  createdBy?: OwnerRef | string;
}

interface Owner {
  _id: string;
  name: string;
  email: string;
  role: string;
  openLeads?: number;
}

/** Supervisan el reparto: asignan, quitan y derivan cualquier oportunidad. */
const SUPERVISOR_ROLES = ['SUPERADMIN', 'TENANT_ADMIN', 'MANAGER'];

interface CustomerOption {
  _id: string;
  name: string;
  email?: string;
  phone?: string;
}

const ACTIVITY_LABELS: Record<string, string> = {
  note: 'Nota', call: 'Llamada', whatsapp: 'WhatsApp', email: 'Email',
  meeting: 'Reunión', task: 'Tarea', stage_change: 'Cambio de etapa', assignment: 'Reparto', system: 'Sistema',
};

const PRIORITY_LABELS: Record<string, string> = {
  low: 'Baja', medium: 'Media', high: 'Alta',
};

interface LeadForm {
  _id: string;
  title: string;
  description: string;
  stage: string;
  value: number;
  priority: 'low' | 'medium' | 'high';
  ownerId: string;
  tags: string[];
  expectedCloseDate: string;
  lostReason: string;
  customerId: string;
  newCustomerName: string;
  newCustomerPhone: string;
  newCustomerEmail: string;
}

function blankForm(stage: string): LeadForm {
  return {
    _id: '', title: '', description: '', stage, value: 0, priority: 'medium',
    ownerId: '', tags: [], expectedCloseDate: '', lostReason: '',
    customerId: '', newCustomerName: '', newCustomerPhone: '', newCustomerEmail: '',
  };
}

@Component({
  selector: 'app-leads',
  standalone: true,
  imports: [DialogFocusDirective, FormsModule, RichText, LucideAngularModule, LeadAssignComponent, LeadStagesConfigComponent, FormPageComponent, RoutingAvailabilityComponent, LeadQuotesComponent, ScoreBadgeComponent, SaleDialogComponent,
    PageHeaderComponent, FilterBarComponent, FieldComponent, ActionMenuComponent],
  template: `
    <div class="page animate-fade-in">
      <app-page-header title="Seguimiento" subtitle="En qué etapa está cada cliente y qué toca hacer después.">
        <app-routing-availability actions />
        <div actions class="view-toggle" role="group" aria-label="Vista">
          <button type="button" class="view-btn" [class.active]="view() === 'board'" [attr.aria-pressed]="view() === 'board'" (click)="setView('board')" title="Tablero" aria-label="Ver tablero">
            <lucide-icon [img]="LayoutGrid" [size]="15" [strokeWidth]="2.5"></lucide-icon>
          </button>
          <button type="button" class="view-btn" [class.active]="view() === 'list'" [attr.aria-pressed]="view() === 'list'" (click)="setView('list')" title="Lista" aria-label="Ver lista">
            <lucide-icon [img]="ListIcon" [size]="15" [strokeWidth]="2.5"></lucide-icon>
          </button>
        </div>
        <button actions type="button" class="btn btn-primary" (click)="openNew()">
          <lucide-icon [img]="Plus" [size]="16" [strokeWidth]="2.5"></lucide-icon>
          Nueva oportunidad
        </button>
        @if (supervisor()) {
          <app-action-menu actions name="Más acciones de Seguimiento">
            <button type="button" role="menuitem" (click)="stagesOpen.set(true)">
              <lucide-icon [img]="Settings2" [size]="16"></lucide-icon> Configurar embudo
            </button>
          </app-action-menu>
        }
      </app-page-header>

      <!-- ── Cifras: una tira, para que el embudo quede a la vista ── -->
      @if (stats(); as s) {
        <div class="kpis card">
          <div class="kpi"><span class="kpi-value">{{ s.open }}</span><span class="kpi-label">Abiertas</span></div>
          <div class="kpi" [title]="money(s.weightedValue) + ' según la probabilidad de cada etapa'">
            <span class="kpi-value">{{ money(s.openValue) }}</span><span class="kpi-label">En el embudo</span>
          </div>
          <div class="kpi"><span class="kpi-value">{{ money(s.wonValueThisMonth) }}</span><span class="kpi-label">Ganado este mes ({{ s.wonThisMonth }})</span></div>
          <div class="kpi"><span class="kpi-value">{{ s.conversionRate }}%</span><span class="kpi-label">Conversión</span></div>
          <button type="button" class="kpi kpi-action" [class.on]="ownerFilter() === 'none'" [attr.aria-pressed]="ownerFilter() === 'none'"
            (click)="setOwner(ownerFilter() === 'none' ? '' : 'none')" title="Ver la bolsa sin asignar">
            <span class="kpi-value">{{ s.unassigned ?? 0 }}</span><span class="kpi-label">Sin asignar · {{ s.mine ?? 0 }} mías</span>
          </button>
          <button type="button" class="kpi kpi-action" [class.alert]="s.overdueTasks > 0" [class.on]="overdue()" [attr.aria-pressed]="overdue()"
            (click)="toggleOverdue()" title="Ver las que tienen una tarea vencida">
            <span class="kpi-value">{{ s.overdueTasks }}</span><span class="kpi-label">Vencidas · {{ s.dueTodayTasks }} hoy</span>
          </button>
        </div>
      }

      <app-filter-bar [query]="search()" (queryChange)="onSearch($event)" placeholder="Buscar por oportunidad o cliente…" [chips]="chips()"
        [total]="loading() ? null : allLeads().length" (removed)="removeFilter($event)" (cleared)="clearFilters()">
        <app-field filters label="Responsable">
          <select class="select" [ngModel]="ownerFilter()" (ngModelChange)="setOwner($event)">
            <option value="">Todos</option>
            <option value="me">Mías</option>
            <option value="none">Sin asignar (bolsa)</option>
            @for (o of owners(); track o._id) {
              <option [value]="o._id">{{ o.name }} · {{ o.openLeads ?? 0 }}</option>
            }
          </select>
        </app-field>
        <app-field filters label="Puntaje">
          <select class="select" [ngModel]="heatFilter()" (ngModelChange)="setHeat($event)">
            <option value="">Cualquiera</option>
            <option value="hot">Calientes</option>
            <option value="warm">Tibios</option>
            <option value="cold">Fríos</option>
          </select>
        </app-field>
        <app-field filters label="Tareas">
          <select class="select" [ngModel]="overdue()" (ngModelChange)="setOverdue($event)">
            <option [ngValue]="false">Todas</option>
            <option [ngValue]="true">Con tarea vencida</option>
          </select>
        </app-field>
        <app-field filters label="Cierre estimado">
          <select class="select" [ngModel]="closing()" (ngModelChange)="setClosing($event)">
            <option [ngValue]="false">Cualquiera</option>
            <option [ngValue]="true">Esta semana o ya pasado</option>
          </select>
        </app-field>
        <app-field filters label="Ordenar por">
          <select class="select" [ngModel]="byScore()" (ngModelChange)="byScore.set($event)">
            <option [ngValue]="false">Actividad reciente</option>
            <option [ngValue]="true">Mejores primero</option>
          </select>
        </app-field>
      </app-filter-bar>

      @if (loading()) {
        <div class="board">
          @for (i of [1,2,3,4]; track i) { <div class="skeleton-col"></div> }
        </div>
      } @else if (view() === 'board') {
        <!-- ── Tablero: en el móvil, una etapa a la vez ── -->
        <div class="stage-select">
          <label for="leads-stage" class="sr-only">Etapa</label>
          <select id="leads-stage" class="select" [ngModel]="mobileStage()" (ngModelChange)="pickedStage.set($event)">
            @for (col of boardColumns(); track col.stage) { <option [value]="col.stage">{{ col.label }} ({{ col.count }})</option> }
          </select>
        </div>
        <div class="board" role="region" aria-label="Embudo por etapas" tabindex="0">
          @for (col of boardColumns(); track col.stage) {
            <section class="column" [class.drop-target]="dragOverStage() === col.stage" [class.shown]="mobileStage() === col.stage" [attr.aria-label]="col.label"
              (dragover)="onDragOver($event, col.stage)" (dragleave)="onDragLeave(col.stage)" (drop)="onDrop($event, col.stage)">
              <header class="col-head">
                <span class="col-dot" [style.background]="col.color"></span>
                <h2 class="col-title">{{ col.label }}</h2>
                <span class="col-count">{{ col.count }}</span>
              </header>
              <span class="col-total">{{ money(col.value) }}</span>

              <div class="col-body">
                @for (lead of col.leads; track lead._id) {
                  <article class="lead-card" [attr.draggable]="canWork(lead)" [class.pool]="!lead.ownerId"
                    [class.locked]="!canWork(lead)" [class.open]="detail()?._id === lead._id"
                    (dragstart)="onDragStart(lead)" (dragend)="onDragEnd()"
                    (click)="openDetail(lead)">
                    <div class="lead-top">
                      <span class="prio" [attr.data-p]="lead.priority" [title]="'Prioridad ' + priorityLabel(lead.priority)"></span>
                      <h3><button type="button" class="lead-open" (click)="openDetail(lead, $event)">{{ lead.title }}</button></h3>
                      <span class="sr-only">Prioridad {{ priorityLabel(lead.priority) }}</span>
                    </div>
                    @if (lead.score !== undefined && lead.score !== null) {
                      <app-score-badge [score]="lead.score" [heatLabel]="lead.scoreLabel" [reason]="lead.scoreReason" />
                    }
                    <span class="lead-customer">
                      <lucide-icon [img]="User" [size]="12" [strokeWidth]="2.4"></lucide-icon>
                      {{ customerName(lead) }}
                    </span>
                    @if (lead.value > 0) {
                      <span class="lead-value">{{ money(lead.value) }}</span>
                    } @else if (lead.status === 'won') {
                      <span class="badge-warning no-value" title="Ponle el monto para que la venta cuente en Meta Ads">Sin monto</span>
                    }
                    @if (lead.nextActionAt) {
                      <span class="next-action" [class.overdue]="isOverdue(lead.nextActionAt)">
                        <lucide-icon [img]="Clock" [size]="11" [strokeWidth]="2.4"></lucide-icon>
                        {{ lead.nextActionTitle }} · {{ shortDate(lead.nextActionAt) }}
                      </span>
                    }
                    <div class="lead-foot">
                      @if (lead.tags.length) {
                        <span class="tag">{{ lead.tags[0] }}</span>
                        @if (lead.tags.length > 1) { <span class="tag">+{{ lead.tags.length - 1 }}</span> }
                      }
                      @if (lead.ownerId) {
                        <span class="owner" [class.me]="ownerIdOf(lead) === meId()" [title]="ownerName(lead)">{{ ownerInitials(lead) }}</span>
                      } @else {
                        <button type="button" class="take-btn" (click)="claim(lead, $event)" [attr.aria-label]="'Tomar ' + lead.title">
                          <lucide-icon [img]="Hand" [size]="12" [strokeWidth]="2.5"></lucide-icon> Tomar
                        </button>
                      }
                      @if (canWork(lead)) {
                        <button type="button" class="move-btn" (click)="openMoveSheet(lead, $event)" [attr.aria-label]="'Mover ' + lead.title + ' a otra etapa'" title="Mover a…">
                          <lucide-icon [img]="MoveRight" [size]="14" [strokeWidth]="2.5"></lucide-icon>
                          <span>Mover</span>
                        </button>
                      }
                    </div>
                  </article>
                }
                @if (col.leads.length === 0) {
                  <p class="col-empty">Sin oportunidades en esta etapa</p>
                }
              </div>
            </section>
          }
        </div>
      } @else {
        <!-- ── Lista ── -->
        <div class="table-wrap table-cards card">
          <table>
            <thead>
              <tr>
                <th>Oportunidad</th><th>Cliente</th><th>Etapa</th><th>Valor</th>
                <th>Responsable</th><th>Próximo paso</th><th><span class="sr-only">Mover</span></th>
              </tr>
            </thead>
            <tbody>
              @for (lead of allLeads(); track lead._id) {
                <tr [class.open]="detail()?._id === lead._id" (click)="openDetail(lead)">
                  <td>
                    <button type="button" class="lead-open" (click)="openDetail(lead, $event)">{{ lead.title }}</button>
                    <span class="prio-inline" [attr.data-p]="lead.priority">{{ priorityLabel(lead.priority) }}</span>
                    <app-score-badge [score]="lead.score" [heatLabel]="lead.scoreLabel" [reason]="lead.scoreReason" />
                  </td>
                  <td data-label="Cliente">{{ customerName(lead) }}</td>
                  <td data-label="Etapa"><span class="stage-tag"><span class="col-dot" [style.background]="stageColor(lead.stage)"></span>{{ stageLabel(lead.stage) }}</span></td>
                  <td data-label="Valor">
                    @if (lead.status === 'won' && !(lead.value > 0)) {
                      <span class="badge-warning no-value">Sin monto</span>
                    } @else { {{ money(lead.value) }} }
                  </td>
                  <td data-label="Responsable">{{ ownerName(lead) }}</td>
                  <td data-label="Próximo paso">
                    @if (lead.nextActionAt) {
                      <span [class.overdue-text]="isOverdue(lead.nextActionAt)">
                        {{ lead.nextActionTitle }} · {{ shortDate(lead.nextActionAt) }}
                      </span>
                    } @else { <span class="muted">Sin tarea</span> }
                  </td>
                  <td class="right">
                    @if (canWork(lead)) {
                      <button type="button" class="move-btn" (click)="openMoveSheet(lead, $event)" [attr.aria-label]="'Mover ' + lead.title + ' a otra etapa'">
                        <lucide-icon [img]="MoveRight" [size]="14" [strokeWidth]="2.5"></lucide-icon> <span>Mover</span>
                      </button>
                    }
                  </td>
                </tr>
              }
              @if (allLeads().length === 0) {
                <tr><td colspan="7" class="empty-row">No hay oportunidades con estos filtros.</td></tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>

    <!-- ───────── Ficha de la oportunidad ───────── -->
    @if (detail(); as lead) {
      <!-- Mientras se edita, la ficha se oculta: así ESC y la flecha cierran solo el formulario. -->
      @if (!formOpen()) {
      <app-form-page side
        [title]="lead.title"
        [subtitle]="customerName(lead) + (customerPhone(lead) ? ' · ' + customerPhone(lead) : '')"
        backLabel="Seguimiento"
        [urlKey]="lead._id"
        (closed)="closeDetail()">
        <ng-container formActions>
          @if (canWork(lead)) {
            <button class="btn btn-sm btn-secondary" (click)="editDetail()">
              <lucide-icon [img]="Pencil" [size]="14" [strokeWidth]="2.5"></lucide-icon> Editar
            </button>
          }
        </ng-container>

          <div class="detail-grid">
          <div class="detail-col">
            <div class="contact-actions">
              @if (lead.conversationId) {
                <button type="button" class="btn btn-sm btn-primary" (click)="goToChat(lead)">
                  <lucide-icon [img]="MessageSquare" [size]="14" [strokeWidth]="2.5"></lucide-icon> Abrir chat
                </button>
              }
              @if (customerPhone(lead)) {
                <a class="btn btn-sm btn-secondary" [href]="waLink(lead)" target="_blank" rel="noopener">
                  <lucide-icon [img]="MessageSquare" [size]="14" [strokeWidth]="2.5"></lucide-icon> WhatsApp
                </a>
              }
              @if (customerEmail(lead)) {
                <a class="btn btn-sm btn-secondary" [href]="'mailto:' + customerEmail(lead)">
                  <lucide-icon [img]="Mail" [size]="14" [strokeWidth]="2.5"></lucide-icon> Email
                </a>
              }
              @if (canWork(lead)) {
                <button class="btn btn-sm btn-ghost danger" (click)="removeLead(lead)">
                  <lucide-icon [img]="Trash2" [size]="14" [strokeWidth]="2.5"></lucide-icon> Eliminar
                </button>
              }
            </div>
            <div class="owner-bar" [class.pool]="!lead.ownerId">
              <span class="owner big" [class.me]="ownerIdOf(lead) === meId()">{{ ownerInitials(lead) }}</span>
              <div class="owner-info">
                <span class="fact-label">Responsable</span>
                <strong>{{ ownerName(lead) }}{{ ownerIdOf(lead) === meId() ? ' (tú)' : '' }}</strong>
                @if (lead.ownerId && lead.assignedAt) { <small>desde {{ shortDate(lead.assignedAt) }}</small> }
              </div>
              <div class="owner-actions">
                @if (!lead.ownerId) {
                  <button class="btn btn-primary btn-sm" [disabled]="assigning()" (click)="claim(lead)">
                    <lucide-icon [img]="Hand" [size]="14" [strokeWidth]="2.5"></lucide-icon> Tomar
                  </button>
                  @if (supervisor()) {
                    <button class="btn btn-secondary btn-sm" (click)="assignMode.set('transfer')">
                      <lucide-icon [img]="Forward" [size]="14" [strokeWidth]="2.5"></lucide-icon> Asignar
                    </button>
                  }
                } @else if (canWork(lead)) {
                  <button class="btn btn-secondary btn-sm" (click)="assignMode.set('transfer')">
                    <lucide-icon [img]="Forward" [size]="14" [strokeWidth]="2.5"></lucide-icon> Derivar
                  </button>
                  <button class="btn btn-ghost btn-sm" (click)="assignMode.set('release')">
                    <lucide-icon [img]="Undo2" [size]="14" [strokeWidth]="2.5"></lucide-icon> Soltar
                  </button>
                }
              </div>
            </div>
            @if (!canWork(lead)) {
              <p class="lock-note">
                <lucide-icon [img]="Lock" [size]="14" [strokeWidth]="2.5"></lucide-icon>
                {{ lead.ownerId
                  ? 'La lleva ' + ownerName(lead) + '. Pídele que la suelte o que te la derive para trabajarla.'
                  : 'Está en la bolsa del equipo: tómala para moverla de etapa o registrar actividad.' }}
              </p>
            }

            <div class="stage-picker">
              @for (s of stages(); track s.key) {
                <button type="button" class="stage-chip" [class.active]="lead.stage === s.key" [attr.aria-pressed]="lead.stage === s.key" [disabled]="!canWork(lead)"
                  [style.--chip]="s.color" (click)="moveTo(lead, s.key)">
                  <span class="col-dot" [style.background]="s.color"></span>{{ s.label }}
                </button>
              }
            </div>

            <div class="facts">
              <div class="fact">
                <span class="fact-label">Valor</span>
                <strong>{{ money(lead.value) }}</strong>
              </div>
              <div class="fact">
                <span class="fact-label">Prioridad</span>
                <strong>{{ priorityLabel(lead.priority) }}</strong>
              </div>
              <div class="fact">
                <span class="fact-label">Cierre estimado</span>
                <strong>{{ lead.expectedCloseDate ? shortDate(lead.expectedCloseDate) : '—' }}</strong>
              </div>
              <div class="fact">
                <span class="fact-label">Origen</span>
                <strong>{{ lead.source }}</strong>
              </div>
              <div class="fact">
                <span class="fact-label">Última actividad</span>
                <strong>{{ shortDate(lead.lastActivityAt) }}</strong>
              </div>
            </div>

            @if (lead.description) {
              <p class="description">{{ lead.description }}</p>
            }
            @if (lead.lostReason) {
              <p class="lost-note">Motivo de la pérdida: {{ lead.lostReason }}</p>
            }

          </div>

          <div class="detail-col">
            @if (lead.score !== undefined && lead.score !== null) {
              <div class="score-why card">
                <app-score-badge [score]="lead.score" [heatLabel]="lead.scoreLabel" [reason]="lead.scoreReason" />
                <p>{{ lead.scoreReason || 'Sin motivo todavía' }}</p>
              </div>
            }
            <app-lead-quotes [leadId]="lead._id" [canWork]="canWork(lead)" />
            <!-- Registrar actividad -->
            @if (canWork(lead)) {
            <div class="activity-form">
              <div class="type-row">
                @for (t of activityTypes; track t.key) {
                  <button type="button" class="type-btn" [class.active]="newActivity.type === t.key" [attr.aria-pressed]="newActivity.type === t.key" (click)="newActivity.type = t.key">
                    <lucide-icon [img]="t.icon" [size]="13" [strokeWidth]="2.5"></lucide-icon> {{ t.label }}
                  </button>
                }
              </div>
              <input class="input" aria-label="Actividad" [(ngModel)]="newActivity.title"
                [placeholder]="newActivity.type === 'task' ? 'Qué hay que hacer…' : 'Qué pasó…'"
                (keydown.enter)="addActivity()" />
              <textarea class="textarea" aria-label="Detalle de la actividad" [(ngModel)]="newActivity.body" rows="2" placeholder="Detalle (opcional)"></textarea>
              @if (newActivity.type === 'task') {
                <div class="field">
                  <label for="leads-campo-1" class="field-label">Vence</label>
                  <input id="leads-campo-1" class="input" type="datetime-local" [(ngModel)]="newActivity.dueAt" />
                  @if (newActivity.dueAt) {
                    <label class="check">
                      <input type="checkbox" [(ngModel)]="newActivity.remindByWhatsApp" />
                      <span>Avisarme también por WhatsApp</span>
                    </label>
                    <span class="field-hint">
                      Al vencer llega una notificación al móvil. El WhatsApp va al teléfono
                      del responsable de la oportunidad.
                    </span>
                  }
                </div>
              }
              <button class="btn btn-primary btn-sm" [disabled]="savingActivity()" (click)="addActivity()">
                {{ savingActivity() ? 'Guardando…' : 'Registrar' }}
              </button>
            </div>
            }

            <!-- Historial -->
            <h2 class="timeline-title">Historial</h2>
            @if (activities().length === 0) {
              <p class="muted">Todavía no hay actividad registrada.</p>
            }
            <ul class="timeline">
              @for (a of activities(); track a._id) {
                <li class="tl-item" [class.is-task]="a.type === 'task'" [class.done]="a.done">
                  <span class="tl-dot" [attr.data-type]="a.type"></span>
                  <div class="tl-body">
                    <div class="tl-head">
                      <span class="tl-type">{{ activityLabel(a.type) }}</span>
                      <span class="tl-at">{{ shortDate(a.at) }}</span>
                      @if (a.type === 'task' && canWork(lead)) {
                        <button class="tl-check" (click)="toggleTask(a)" [attr.aria-label]="a.done ? 'Reabrir tarea' : 'Completar tarea'">
                          <lucide-icon [img]="a.done ? CheckCircle2 : Circle" [size]="15" [strokeWidth]="2.4"></lucide-icon>
                        </button>
                      }
                      @if (a.type !== 'stage_change' && a.type !== 'system' && a.type !== 'assignment' && canWork(lead)) {
                        <button class="tl-del" (click)="removeActivity(a)" [attr.aria-label]="'Eliminar ' + a.title">
                          <lucide-icon [img]="Trash2" [size]="13" [strokeWidth]="2.4"></lucide-icon>
                        </button>
                      }
                    </div>
                    <p class="tl-text">{{ a.title }}</p>
                    @if (a.body) { <p class="tl-note"><app-rich-text [text]="a.body" /></p> }
                    @if (a.dueAt) {
                      <span class="tl-due" [class.overdue-text]="!a.done && isOverdue(a.dueAt)">
                        Vence {{ shortDate(a.dueAt) }}
                      </span>
                    }
                  </div>
                </li>
              }
            </ul>
          </div>
          </div>
      </app-form-page>
      }
      @if (assignMode(); as m) {
        <app-lead-assign [mode]="m" [leadTitle]="lead.title" [owners]="owners()" [currentOwnerId]="ownerIdOf(lead)"
          [meId]="meId()" [busy]="assigning()" (confirm)="doAssign($event)" (dismissed)="assignMode.set(null)" />
      }
    }

    <!-- ───────── Configuración del embudo ───────── -->
    @if (stagesOpen()) {
      <app-lead-stages-config [counts]="stageCounts()" [filtered]="hasFilters()"
        (changed)="onStagesChanged()" (closed)="stagesOpen.set(false)" />
    }

    <!-- ───────── Alta / edición ───────── -->
    @if (formOpen()) {
      <!-- La edición se abre desde la ficha: app-form-page reemplaza la entrada
           ?form= de la ficha por la suya, así atrás cierra la edición. -->
      <app-form-page
        [title]="form._id ? 'Editar oportunidad' : 'Nueva oportunidad'"
        [backLabel]="form._id ? (detail()?.title || 'Seguimiento') : 'Seguimiento'"
        [urlKey]="form._id ? 'editar-' + form._id : 'nuevo'"
        [dirty]="isDirty()"
        (closed)="closeForm()">
        <ng-container formActions>
          <button class="btn btn-primary" [disabled]="saving()" (click)="save()">
            {{ saving() ? 'Guardando…' : (form._id ? 'Guardar cambios' : 'Crear oportunidad') }}
          </button>
        </ng-container>

          <div class="lead-form">
            <div class="field">
              <label for="leads-campo-2" class="field-label">Título *</label>
              <input id="leads-campo-2" class="input" [(ngModel)]="form.title" placeholder="Ej: Evento corporativo de fin de año" />
            </div>

            @if (!form._id) {
              <div class="field">
                <label for="leads-campo-3" class="field-label">Cliente *</label>
                <input id="leads-campo-3" class="input" [ngModel]="customerQuery()" (ngModelChange)="onCustomerSearch($event)"
                  placeholder="Busca un contacto o escribe un nombre nuevo" />
                @if (customerOptions().length > 0 && !form.customerId) {
                  <div class="options">
                    @for (c of customerOptions(); track c._id) {
                      <button class="option" (click)="pickCustomer(c)">
                        <strong>{{ c.name }}</strong>
                        <span>{{ c.phone || c.email || 'Sin contacto' }}</span>
                      </button>
                    }
                  </div>
                }
                @if (form.customerId) {
                  <span class="picked">
                    <lucide-icon [img]="User" [size]="13" [strokeWidth]="2.4"></lucide-icon>
                    {{ form.newCustomerName }}
                    <button class="chip-x" (click)="clearCustomer()" aria-label="Quitar"><lucide-icon [img]="X" [size]="12" [strokeWidth]="2.6"></lucide-icon></button>
                  </span>
                } @else if (customerQuery().trim()) {
                  <div class="field-row">
                    <div class="field">
                      <label for="leads-campo-4" class="field-label">Teléfono del nuevo contacto</label>
                      <input id="leads-campo-4" class="input" [(ngModel)]="form.newCustomerPhone" placeholder="51999888777" />
                    </div>
                    <div class="field">
                      <label for="leads-campo-5" class="field-label">Email</label>
                      <input id="leads-campo-5" class="input" [(ngModel)]="form.newCustomerEmail" placeholder="cliente@correo.com" />
                    </div>
                  </div>
                }
              </div>
            }

            <div class="field-row">
              <div class="field">
                <label for="leads-campo-6" class="field-label">Etapa</label>
                <select id="leads-campo-6" class="select" [(ngModel)]="form.stage">
                  @for (s of stages(); track s.key) { <option [value]="s.key">{{ s.label }}</option> }
                </select>
              </div>
              <div class="field">
                <label for="leads-campo-7" class="field-label">Valor estimado</label>
                <input id="leads-campo-7" class="input" type="number" min="0" [(ngModel)]="form.value" />
              </div>
            </div>

            <div class="field-row">
              <div class="field">
                <label for="leads-campo-8" class="field-label">Prioridad</label>
                <select id="leads-campo-8" class="select" [(ngModel)]="form.priority">
                  <option value="low">Baja</option>
                  <option value="medium">Media</option>
                  <option value="high">Alta</option>
                </select>
              </div>
              @if (!form._id) {
                <div class="field">
                  <label for="leads-campo-9" class="field-label">Responsable</label>
                  <select id="leads-campo-9" class="select" [(ngModel)]="form.ownerId">
                    <option [value]="meId()">Yo</option>
                    <option value="">Sin asignar (a la bolsa)</option>
                    @for (o of owners(); track o._id) {
                      @if (o._id !== meId()) { <option [value]="o._id">{{ o.name }}</option> }
                    }
                  </select>
                </div>
              }
            </div>

            <div class="field">
              <label for="leads-campo-10" class="field-label">Cierre estimado</label>
              <input id="leads-campo-10" class="input" type="date" [(ngModel)]="form.expectedCloseDate" />
            </div>

            <div class="field">
              <label for="leads-campo-11" class="field-label">Notas</label>
              <textarea id="leads-campo-11" class="textarea" [(ngModel)]="form.description" rows="3" placeholder="Contexto de la oportunidad…"></textarea>
            </div>

            @if (form._id && isLost(form.stage)) {
              <div class="field">
                <label for="leads-campo-12" class="field-label">Motivo de la pérdida</label>
                <input id="leads-campo-12" class="input" [(ngModel)]="form.lostReason" placeholder="Precio, tiempos, competencia…" />
              </div>
            }
          </div>
      </app-form-page>
    }

    @if (moveSheet(); as ml) {
      <div class="overlay sheet-overlay" (click)="moveSheet.set(null)">
        <div class="move-sheet" role="dialog" aria-modal="true" aria-labelledby="move-sheet-title" (click)="$event.stopPropagation()" appDialogFocus (dialogEscape)="moveSheet.set(null)">
          <span class="sheet-grip" aria-hidden="true"></span>
          <h3 id="move-sheet-title">Mover "{{ ml.title }}"</h3>
          <div class="move-list">
            @for (s of stages(); track s.key) {
              <button type="button" class="move-option" [class.current]="ml.stage === s.key" [disabled]="ml.stage === s.key"
                [style.--chip]="s.color" (click)="pickStage(ml, s.key)">
                <span class="col-dot" [style.background]="s.color"></span>
                {{ s.label }}
                @if (ml.stage === s.key) { <small>Etapa actual</small> }
              </button>
            }
          </div>
          <button type="button" class="btn btn-ghost w-full" (click)="moveSheet.set(null)">Cancelar</button>
        </div>
      </div>
    }

    @if (wonPrompt(); as w) {
      <app-sale-dialog
        [name]="customerName(w.lead)"
        [initialCurrency]="w.lead.currency"
        [busy]="savingWon()"
        (confirmed)="confirmWon($event)"
        (cancelled)="wonPrompt.set(null)" />
    }
  `,
  styles: [`
    .page { width: 100%; box-sizing: border-box; padding: 32px 40px; }
    .view-toggle { display: inline-flex; background: var(--color-bg-light); border: 1px solid var(--color-border); border-radius: var(--radius-pill); padding: 3px; }
    .view-btn { display: inline-flex; align-items: center; justify-content: center; width: 34px; height: 30px; border: 0; border-radius: var(--radius-pill); background: transparent; color: var(--color-text-muted); cursor: pointer; transition: all var(--transition-fast); }
    .view-btn.active { background: var(--color-white); color: var(--color-brand); box-shadow: var(--shadow-sm); }

    .kpis { display: grid; grid-template-columns: repeat(6, minmax(0, auto)); justify-content: space-between; gap: 4px; padding: 8px; margin-bottom: 14px; }
    .kpi { display: flex; flex-direction: column; padding: 8px 14px; min-width: 0; text-align: left; }
    .kpi-action { border: 0; background: none; border-radius: var(--radius-sm); cursor: pointer; font: inherit; color: inherit; }
    .kpi-action:hover { background: var(--color-bg-app); }
    .kpi-action.on { background: var(--color-brand-light); }
    .kpi-action.alert .kpi-value { color: var(--color-error-text); }
    .kpi-value { font-family: var(--font-heading); font-size: 17px; font-weight: 700; line-height: 1.3; }
    .kpi-label { font-size: 12.5px; color: var(--color-text-subtle); }

    /* Tablero */
    .board { display: flex; gap: 14px; overflow-x: auto; padding-bottom: 12px; align-items: flex-start; }
    .column { flex: 0 0 268px; background: var(--color-bg-light); border: 1.5px solid transparent; border-radius: var(--radius-lg); padding: 14px; transition: all var(--transition-fast); }
    .column.drop-target { border-color: var(--color-brand); background: var(--color-brand-light); }
    .col-head { display: flex; align-items: center; gap: 8px; }
    .col-dot { width: 9px; height: 9px; border-radius: 50%; flex-shrink: 0; }
    .stage-select { display: none; }
    .col-title { margin: 0; font-family: var(--font-base); font-size: 13px; font-weight: 700; }
    .col-count { margin-left: auto; font-size: 12px; font-weight: 700; color: var(--color-text-muted); background: var(--color-white); padding: 2px 9px; border-radius: var(--radius-pill); }
    .col-total { display: block; font-size: 12px; color: var(--color-text-muted); margin: 2px 0 12px 17px; }
    .col-body { display: flex; flex-direction: column; gap: 10px; min-height: 60px; }
    .col-empty { margin: 0; padding: 18px 8px; text-align: center; font-size: 12px; color: var(--color-text-muted); border: 1.5px dashed var(--color-border); border-radius: var(--radius-md); }

    .lead-card { background: var(--color-white); border-radius: var(--radius-md); padding: 13px 14px; box-shadow: var(--shadow-sm); cursor: pointer; display: flex; flex-direction: column; gap: 7px; transition: all var(--transition-fast); }
    .lead-card:hover { box-shadow: var(--shadow-md); transform: translateY(-1px); }
    .lead-card:active { cursor: grabbing; }
    .lead-top { display: flex; align-items: flex-start; gap: 7px; }
    .lead-top h3 { margin: 0; font-family: var(--font-base); font-size: 14px; line-height: 1.35; min-width: 0; }
    .lead-open { padding: 0; border: 0; border-radius: 4px; background: none; font: inherit; font-size: 14px; font-weight: 650; text-align: left; color: var(--color-text-main); cursor: pointer; overflow-wrap: anywhere; }
    .lead-card.open { box-shadow: inset 0 0 0 2px var(--color-brand); }
    tr.open td { background: var(--color-bg-app); }
    .stage-tag { display: inline-flex; align-items: center; gap: 7px; font-weight: 600; }
    .prio { width: 7px; height: 7px; border-radius: 50%; margin-top: 5px; flex-shrink: 0; background: var(--color-text-muted); }
    .prio[data-p="high"] { background: var(--color-error); }
    .prio[data-p="medium"] { background: var(--color-warning); }
    .prio[data-p="low"] { background: var(--color-success); }
    .lead-customer { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: var(--color-text-muted); }
    .lead-value { font-size: 12.5px; font-weight: 700; color: var(--color-success-text); }
    .no-value { align-self: flex-start; font-size: 12px; }
    .next-action { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: var(--color-text-muted); background: var(--color-bg-light); padding: 4px 8px; border-radius: var(--radius-pill); }
    .next-action.overdue { background: var(--color-white); box-shadow: inset 0 0 0 1px currentColor; color: var(--color-error-text); font-weight: 600; }
    .lead-foot { display: flex; align-items: center; gap: 6px; margin-top: 2px; }
    .tag { font-size: 12px; font-weight: 600; padding: 2px 8px; border-radius: var(--radius-pill); background: var(--color-brand-light); color: var(--color-brand-text); }
    .lead-card.pool { box-shadow: inset 0 0 0 1.5px var(--color-brand-light), var(--shadow-sm); }
    .lead-card.locked { cursor: pointer; }
    .lead-card.locked:active { cursor: not-allowed; }
    .take-btn { margin-left: auto; display: inline-flex; align-items: center; gap: 4px; border: 0; border-radius: var(--radius-pill); padding: 4px 10px;
      background: var(--color-brand); color: var(--color-white); font: 600 12px var(--font-base); cursor: pointer; transition: transform var(--transition-fast); }
    .take-btn:hover { transform: scale(1.05); }
    .owner.me { background: var(--color-brand-light); color: var(--color-brand-text); }
    .owner { margin-left: auto; width: 24px; height: 24px; border-radius: 50%; background: var(--color-bg-app); color: var(--color-text-muted); font-size: 10px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; }

    .skeleton-col { flex: 0 0 268px; height: 260px; border-radius: var(--radius-lg); background: linear-gradient(90deg, var(--color-bg-light) 25%, #F1F5F9 50%, var(--color-bg-light) 75%); background-size: 200% 100%; animation: shimmer 1.4s infinite; }
    @keyframes shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }

    /* Lista */
    table { width: 100%; border-collapse: collapse; }
    th { text-align: left; font-size: 12px; text-transform: uppercase; letter-spacing: .04em; color: var(--color-text-muted); padding: 12px 16px; border-bottom: 1px solid var(--color-border); }
    td { padding: 14px 16px; font-size: 13.5px; border-bottom: 1px solid var(--color-border); }
    tbody tr { cursor: pointer; transition: background var(--transition-fast); }
    tbody tr:hover { background: var(--color-bg-light); }
    td.right { text-align: right; color: var(--color-text-muted); }
    .empty-row { text-align: center; color: var(--color-text-muted); padding: 32px; }
    .prio-inline { margin-left: 8px; font-size: 12px; font-weight: 600; color: var(--color-text-muted); }
    .prio-inline[data-p="high"] { color: var(--color-error-text); }
    .badge { font-size: 12px; font-weight: 700; padding: 3px 10px; border-radius: var(--radius-pill); }
    .muted { color: var(--color-text-muted); }
    .overdue-text { color: var(--color-error-text); font-weight: 600; }
    .score-why { display: flex; flex-direction: column; gap: 6px; padding: 16px 20px; margin-bottom: 16px; }
    .score-why p { margin: 0; font-size: 13px; color: var(--color-text-muted); }

    /* Ficha a pantalla completa: datos a la izquierda, actividad a la derecha */
    .detail-grid { display: grid; grid-template-columns: repeat(var(--form-cols, 2), minmax(0, 1fr)); gap: 32px; align-items: start; }
    .detail-col { display: flex; flex-direction: column; gap: 18px; min-width: 0; }
    .lead-form { display: flex; flex-direction: column; gap: 14px; }

    .owner-bar { display: flex; align-items: center; gap: 12px; padding: 12px 14px; background: var(--color-bg-light); border-radius: var(--radius-md); flex-wrap: wrap; }
    .owner-bar.pool { background: var(--color-brand-light); }
    .owner.big { margin-left: 0; width: 36px; height: 36px; font-size: 12px; background: var(--color-white); }
    .owner-info { display: flex; flex-direction: column; flex: 1; min-width: 120px; }
    .owner-info strong { font-size: 13.5px; }
    .owner-info small { font-size: 12px; color: var(--color-text-muted); }
    .owner-actions { display: flex; gap: 6px; flex-wrap: wrap; }
    .lock-note { display: flex; align-items: flex-start; gap: 8px; margin: 0; font-size: 12.5px; line-height: 1.45; color: var(--color-text-muted); }
    .stage-chip:disabled { cursor: not-allowed; opacity: 0.55; }
    .stage-picker { display: flex; flex-wrap: wrap; gap: 6px; }
    .stage-chip { display: inline-flex; align-items: center; gap: 7px; border: 1.5px solid var(--color-border); background: var(--color-white); color: var(--color-text-muted); font-size: 12px; font-weight: 600; padding: 6px 12px; border-radius: var(--radius-pill); cursor: pointer; transition: all var(--transition-fast); }
    .stage-chip:hover { border-color: var(--chip); }
    .stage-chip.active { border-color: var(--chip); box-shadow: inset 0 0 0 1px var(--chip); color: var(--color-text-main); }

    .facts { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
    .fact { background: var(--color-bg-light); border-radius: var(--radius-md); padding: 10px 14px; }
    .fact-label { display: block; font-size: 12px; text-transform: uppercase; letter-spacing: .04em; color: var(--color-text-muted); margin-bottom: 2px; }
    .fact strong { font-size: 13.5px; }
    .description { margin: 0; font-size: 13.5px; line-height: 1.6; white-space: pre-wrap; }
    .lost-note { margin: 0; padding: 10px 14px; background: var(--color-bg-app); color: var(--color-error-text); border-radius: var(--radius-md); font-size: 12.5px; }
    .contact-actions { display: flex; flex-wrap: wrap; gap: 8px; }
    .btn-ghost.danger { color: var(--color-error-text); }

    .activity-form { display: flex; flex-direction: column; gap: 10px; padding: 16px; background: var(--color-bg-light); border-radius: var(--radius-lg); }
    .type-row { display: flex; flex-wrap: wrap; gap: 6px; }
    .type-btn { display: inline-flex; align-items: center; gap: 5px; border: 1.5px solid var(--color-border); background: var(--color-white); color: var(--color-text-muted); font-size: 12px; font-weight: 600; padding: 6px 11px; border-radius: var(--radius-pill); cursor: pointer; transition: all var(--transition-fast); }
    .type-btn.active { border-color: var(--color-brand); background: var(--color-brand-light); color: var(--color-brand-text); }

    .timeline-title { margin: 4px 0 0; font-family: var(--font-heading); font-size: 15px; }
    .timeline { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 14px; }
    .tl-item { display: flex; gap: 12px; }
    .tl-dot { width: 9px; height: 9px; border-radius: 50%; margin-top: 6px; flex-shrink: 0; background: var(--color-border); }
    .tl-dot[data-type="task"] { background: var(--color-warning); }
    .tl-dot[data-type="note"] { background: var(--color-ai); }
    .tl-dot[data-type="call"], .tl-dot[data-type="whatsapp"] { background: var(--color-success); }
    .tl-dot[data-type="stage_change"] { background: var(--color-brand); }
    .tl-dot[data-type="assignment"] { background: var(--color-text-main); }
    .tl-body { flex: 1; }
    .tl-head { display: flex; align-items: center; gap: 8px; }
    .tl-type { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: var(--color-text-muted); }
    .tl-at { font-size: 12px; color: var(--color-text-muted); }
    .tl-check, .tl-del { margin-left: auto; border: 0; background: transparent; color: var(--color-text-muted); cursor: pointer; display: inline-flex; padding: 2px; }
    .tl-del:hover { color: var(--color-error-text); }
    .tl-check:hover { color: var(--color-success-text); }
    .tl-text { margin: 2px 0 0; font-size: 13.5px; line-height: 1.5; }
    .tl-note { margin: 3px 0 0; font-size: 12.5px; color: var(--color-text-muted); white-space: pre-wrap; }
    .tl-due { display: inline-block; margin-top: 4px; font-size: 12px; color: var(--color-text-muted); }
    .tl-item.done .tl-text { text-decoration: line-through; color: var(--color-text-muted); }

    .field { display: flex; flex-direction: column; gap: 6px; }
    .field-label { font-size: 12px; font-weight: 600; color: var(--color-text-main); }
    .check { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600;
      color: var(--color-text-main); cursor: pointer; margin-top: 4px; }
    .check input { width: 16px; height: 16px; accent-color: var(--color-brand); cursor: pointer; }
    .field-hint { font-size: 12px; color: var(--color-text-muted); line-height: 1.45; }
    .field-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .options { border: 1px solid var(--color-border); border-radius: var(--radius-md); overflow: hidden; }
    .option { display: flex; flex-direction: column; align-items: flex-start; width: 100%; border: 0; border-bottom: 1px solid var(--color-border); background: var(--color-white); padding: 9px 14px; cursor: pointer; text-align: left; font: inherit; }
    .option:last-child { border-bottom: 0; }
    .option:hover { background: var(--color-bg-light); }
    .option strong { font-size: 13px; }
    .option span { font-size: 12px; color: var(--color-text-muted); }
    .picked { display: inline-flex; align-items: center; gap: 6px; align-self: flex-start; padding: 6px 8px 6px 12px; background: var(--color-brand-light); color: var(--color-brand-text); border-radius: var(--radius-pill); font-size: 12px; font-weight: 600; }
    .chip-x { display: inline-flex; border: 0; background: transparent; color: inherit; cursor: pointer; padding: 0; }

    /* "Mover a…" (HU36) */
    .move-btn { display: inline-flex; align-items: center; gap: 4px; border: 1px solid var(--color-border); border-radius: var(--radius-pill);
      padding: 4px 10px; background: var(--color-white); color: var(--color-text-muted); font: 600 12px var(--font-base); cursor: pointer; }
    .lead-foot .owner + .move-btn, .lead-foot .take-btn + .move-btn { margin-left: 6px; }
    .lead-foot > .move-btn:first-child { margin-left: auto; }
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,0.45); backdrop-filter: blur(3px); display: flex; align-items: center; justify-content: center; z-index: 100; }
    .sheet-overlay { align-items: flex-end; }
    .move-sheet { width: 100%; max-width: 520px; background: var(--color-white); border-radius: 24px 24px 0 0; box-shadow: var(--shadow-lg);
      padding: 12px 20px calc(20px + var(--safe-bottom, 0px)); box-sizing: border-box; display: flex; flex-direction: column; gap: 12px;
      max-height: 80vh; max-height: 80dvh; overflow-y: auto; animation: sheetUp var(--transition-spring) both; }
    @keyframes sheetUp { from { transform: translateY(40px); opacity: .6; } to { transform: none; opacity: 1; } }
    .sheet-grip { align-self: center; width: 40px; height: 4px; border-radius: 4px; background: var(--color-border); }
    .move-sheet h3 { margin: 0; font-family: var(--font-heading); font-size: 17px; }
    .move-list { display: flex; flex-direction: column; gap: 8px; }
    .move-option { display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 0 16px; border: 1.5px solid var(--color-border);
      border-radius: var(--radius-pill); background: var(--color-white); font: 600 15px var(--font-base); color: var(--color-text-main); cursor: pointer; text-align: left; }
    .move-option small { margin-left: auto; color: var(--color-text-muted); font-weight: 500; font-size: 12px; }
    .move-option.current { border-color: var(--chip); }
    .move-option:disabled { cursor: default; }

    @media (pointer: coarse), (max-width: 768px) {
      .view-btn { width: 40px; height: 40px; }
      .take-btn, .move-btn { min-height: 40px; padding: 0 14px; font-size: 13px; }
      .stage-chip { min-height: 40px; font-size: 13px; }
    }

    @media (max-width: 768px) {
      .stage-select { display: block; margin-bottom: 12px; }
      .stage-select .select { width: 100%; min-height: 46px; font-weight: 600; }
      .board { display: block; overflow: visible; }
      .column { display: none; }
      .column.shown { display: block; }
      .kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .kpi { padding: 6px 8px; }
      .kpi-value { font-size: 15px; }
      /* Cada oportunidad es una tarjeta (.table-cards). */
      .table-cards td.right { justify-content: flex-end; }
      .table-cards .empty-row { text-align: center; }
      .detail-grid { grid-template-columns: 1fr; gap: 18px; }
    }

    @media (max-width: 720px) {
      .page { padding: 24px 16px; }
      .facts { grid-template-columns: 1fr; }
      .field-row { grid-template-columns: 1fr; }
    }
  `],
})
export class LeadsComponent implements OnInit {
  private http = inject(HttpClient);
  private toast = inject(ToastService);
  private confirmSvc = inject(ConfirmService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private auth = inject(AuthService);

  readonly Plus = Plus; readonly X = X; readonly Trash2 = Trash2; readonly User = User; readonly Mail = Mail;
  readonly MessageSquare = MessageSquare; readonly CheckCircle2 = CheckCircle2; readonly Circle = Circle; readonly Clock = Clock;
  readonly LayoutGrid = LayoutGrid; readonly ListIcon = ListIcon; readonly Pencil = Pencil; readonly Hand = Hand;
  readonly Forward = Forward; readonly Undo2 = Undo2; readonly Lock = Lock;
  readonly Settings2 = Settings2;

  meId = computed(() => this.auth.currentUser()?.id ?? '');
  supervisor = computed(() => SUPERVISOR_ROLES.includes(this.auth.currentUser()?.role ?? ''));
  assignMode = signal<AssignMode | null>(null);
  assigning = signal(false);

  readonly activityTypes = [
    { key: 'note', label: 'Nota', icon: StickyNote },
    { key: 'call', label: 'Llamada', icon: PhoneCall },
    { key: 'whatsapp', label: 'WhatsApp', icon: MessageSquare },
    { key: 'email', label: 'Email', icon: Mail },
    { key: 'meeting', label: 'Reunión', icon: Users },
    { key: 'task', label: 'Tarea', icon: Clock },
  ];

  stages = signal<Stage[]>([]);
  columns = signal<Column[]>([]);
  stats = signal<Stats | null>(null);
  owners = signal<Owner[]>([]);
  loading = signal(true);

  /** En el móvil abre en lista; la elección se recuerda (HU36). */
  view = signal<'board' | 'list'>(initialLeadsView());
  moveSheet = signal<Lead | null>(null);
  readonly MoveRight = MoveRight;

  setView(v: 'board' | 'list') {
    this.view.set(v);
    saveLeadsView(v);
  }

  openMoveSheet(lead: Lead, event?: Event) {
    event?.stopPropagation();
    this.moveSheet.set(lead);
  }

  pickStage(lead: Lead, stage: string) {
    this.moveSheet.set(null);
    void this.moveTo(lead, stage);
  }

  @HostListener('document:keydown.escape')
  onEscMoveSheet() {
    if (this.moveSheet()) this.moveSheet.set(null);
  }
  search = signal('');
  ownerFilter = signal('');
  overdue = signal(false);
  /** Por cerrar esta semana (HU144). */
  closing = signal(false);
  /** Puntaje (HU70): filtro por temperatura y orden por puntaje. */
  heatFilter = signal('');
  byScore = signal(false);
  private searchTimer?: ReturnType<typeof setTimeout>;

  // ficha
  detail = signal<Lead | null>(null);
  activities = signal<Activity[]>([]);
  savingActivity = signal(false);
  newActivity: {
    type: string; title: string; body: string; dueAt: string; remindByWhatsApp: boolean;
  } = {
    type: 'note', title: '', body: '', dueAt: '', remindByWhatsApp: false,
  };

  // alta / edición
  formOpen = signal(false);
  saving = signal(false);
  form: LeadForm = blankForm('');
  customerQuery = signal('');
  customerOptions = signal<CustomerOption[]>([]);
  private customerTimer?: ReturnType<typeof setTimeout>;

  /** Todas las oportunidades en una lista plana, para la vista de tabla. */
  allLeads = computed(() => {
    const all = this.columns().flatMap(c => c.leads);
    return this.byScore() ? [...all].sort((a, b) => (b.score ?? -1) - (a.score ?? -1)) : all;
  });
  /** Columnas del tablero, ordenadas por puntaje si se pidió. */
  boardColumns = computed(() =>
    this.byScore()
      ? this.columns().map(c => ({ ...c, leads: [...c.leads].sort((a, b) => (b.score ?? -1) - (a.score ?? -1)) }))
      : this.columns(),
  );

  /** Panel de configuración del embudo (solo quien supervisa). */
  stagesOpen = signal(false);
  /** Oportunidades por etapa según el tablero cargado. */
  stageCounts = computed(() =>
    Object.fromEntries(this.columns().map(c => [c.stage, c.count])) as Record<string, number>);
  hasFilters = computed(() => !!(this.search().trim() || this.ownerFilter() || this.overdue() || this.closing() || this.heatFilter()));

  /** Etapa a la vista en el móvil: la elegida o la primera con oportunidades. */
  pickedStage = signal('');
  mobileStage = computed(() => {
    const cols = this.columns();
    return (cols.find(c => c.stage === this.pickedStage()) ?? cols.find(c => c.count > 0) ?? cols[0])?.stage ?? '';
  });

  /** Lo aplicado, para verlo y quitarlo sin abrir el panel. */
  chips = computed<FilterChip[]>(() => {
    const out: FilterChip[] = [];
    const owner = this.ownerFilter();
    if (owner) out.push({ key: 'owner', label: owner === 'me' ? 'Mías' : owner === 'none' ? 'Sin asignar' : this.owners().find(o => o._id === owner)?.name ?? 'Responsable' });
    const heat = this.heatFilter();
    if (heat) out.push({ key: 'heat', label: ({ hot: 'Calientes', warm: 'Tibios', cold: 'Fríos' } as Record<string, string>)[heat] });
    if (this.overdue()) out.push({ key: 'overdue', label: 'Con tarea vencida' });
    if (this.closing()) out.push({ key: 'closing', label: 'Por cerrar' });
    if (this.byScore()) out.push({ key: 'score', label: 'Mejores primero' });
    return out;
  });

  removeFilter(key: string) {
    if (key === 'score') return this.byScore.set(false);
    if (key === 'owner') this.ownerFilter.set('');
    if (key === 'heat') this.heatFilter.set('');
    if (key === 'overdue') this.overdue.set(false);
    if (key === 'closing') this.closing.set(false);
    this.load(false);
  }

  clearFilters() {
    this.ownerFilter.set('');
    this.heatFilter.set('');
    this.overdue.set(false);
    this.closing.set(false);
    this.byScore.set(false);
    this.load(false);
  }

  // ESC: la ficha, el formulario y el embudo (pantallas completas) lo manejan solos.

  ngOnInit() {
    // Desde Inicio se entra ya filtrado: /leads?overdue=1 o ?closing=1.
    const params = this.route.snapshot.queryParamMap;
    this.overdue.set(params.has('overdue'));
    this.closing.set(params.has('closing'));
    this.loadStages();
    this.loadOwners();
    this.load();
    // `?lead=<id>` abre la ficha directamente (enlace desde Prospección).
    const leadId = this.route.snapshot.queryParamMap.get('lead');
    if (leadId)
      this.http.get<Lead>(`${API}/leads/${leadId}`).subscribe({
        next: lead => this.openDetail(lead),
        error: () => this.toast.error('No se encontró la oportunidad'),
      });
  }

  load(withSpinner = true) {
    if (withSpinner) this.loading.set(true);
    const params = new URLSearchParams();
    if (this.search().trim()) params.set('q', this.search().trim());
    if (this.ownerFilter()) params.set('ownerId', this.ownerFilter());
    if (this.overdue()) params.set('overdue', 'true');
    if (this.closing()) params.set('closing', 'true');
    if (this.heatFilter()) params.set('heat', this.heatFilter());
    const query = params.toString();
    this.http.get<Column[]>(`${API}/leads/board${query ? `?${query}` : ''}`).subscribe({
      next: c => { this.columns.set(c); this.loading.set(false); },
      error: () => {
        this.loading.set(false);
        this.toast.error('No se pudo cargar el embudo');
      },
    });
    this.http.get<Stats>(`${API}/leads/stats`).subscribe({
      next: s => this.stats.set(s),
      error: () => {},
    });
  }

  /** Etapas del embudo del tenant: columnas, selects y chips salen de aquí. */
  loadStages() {
    this.http.get<Stage[]>(`${API}/leads/stages`).subscribe({
      next: s => this.stages.set(s),
      error: () => {},
    });
  }

  /** Tras editar el embudo: etapas, tablero y KPIs (la probabilidad pondera). */
  onStagesChanged() {
    this.loadStages();
    this.load(false);
    const open = this.detail();
    if (open)
      this.http.get<Lead>(`${API}/leads/${open._id}`).subscribe({
        next: lead => this.detail.set(lead),
        error: () => {},
      });
  }

  private loadOwners() {
    this.http.get<Owner[]>(`${API}/leads/owners`).subscribe({
      next: o => this.owners.set(o),
      error: () => {},
    });
  }

  onSearch(value: string) {
    this.search.set(value);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.load(false), 300);
  }

  setOwner(id: string) { this.ownerFilter.set(id); this.load(false); }
  setClosing(v: boolean) { this.closing.set(v); this.load(false); }
  setOverdue(v: boolean) { this.overdue.set(v); this.load(false); }
  toggleOverdue() { this.setOverdue(!this.overdue()); }
  setHeat(v: string) { this.heatFilter.set(v); this.load(false); }

  // ── Drag & drop ──
  private dragging: Lead | null = null;
  dragOverStage = signal<string | null>(null);

  onDragStart(lead: Lead) { this.dragging = this.canWork(lead) ? lead : null; }
  onDragEnd() { this.dragging = null; this.dragOverStage.set(null); }

  onDragOver(event: DragEvent, stage: string) {
    if (!this.dragging) return;
    event.preventDefault();
    this.dragOverStage.set(stage);
  }

  onDragLeave(stage: string) {
    if (this.dragOverStage() === stage) this.dragOverStage.set(null);
  }

  onDrop(event: DragEvent, stage: string) {
    event.preventDefault();
    const lead = this.dragging;
    this.dragOverStage.set(null);
    this.dragging = null;
    if (!lead || lead.stage === stage) return;
    this.moveTo(lead, stage);
  }

  /** Mueve la oportunidad de etapa; en "Perdido" pide el motivo antes. */
  async moveTo(lead: Lead, stage: string) {
    if (lead.stage === stage) return;
    // El motivo se escribe desde "Editar"; aquí solo se conserva el que hubiera.
    let lostReason: string | undefined;
    if (this.isLost(stage)) {
      const ok = await this.confirmSvc.confirm({
        title: 'Marcar como perdida',
        message: `¿Dar por perdida "${lead.title}"? Podrás anotar el motivo desde Editar y reabrirla moviéndola a otra etapa.`,
        confirmText: 'Marcar perdida',
        danger: true,
      });
      if (!ok) return;
      lostReason = lead.lostReason;
    }
    // Ganar sin monto (HU112): primero el monto, para que la venta cuente en Meta.
    if (this.isWon(stage) && !(lead.value > 0)) {
      this.wonPrompt.set({ lead, stage });
      return;
    }
    this.doMove(lead, stage, lostReason);
  }

  /** Pedido de monto al ganar una oportunidad sin valor (HU112). */
  wonPrompt = signal<{ lead: Lead; stage: string } | null>(null);
  savingWon = signal(false);

  confirmWon({ value, currency }: SaleDialogResult) {
    const pending = this.wonPrompt();
    if (!pending || this.savingWon()) return;
    this.savingWon.set(true);
    this.http.patch<Lead>(`${API}/leads/${pending.lead._id}`, { value, currency }).subscribe({
      next: () => {
        this.savingWon.set(false);
        this.wonPrompt.set(null);
        this.doMove({ ...pending.lead, value, currency }, pending.stage);
      },
      error: err => {
        this.savingWon.set(false);
        this.toast.error(err?.error?.message || 'No se pudo guardar el monto');
      },
    });
  }

  private doMove(lead: Lead, stage: string, lostReason?: string) {
    this.http.patch<Lead>(`${API}/leads/${lead._id}/move`, { stage, lostReason }).subscribe({
      next: updated => {
        this.toast.success(`Movida a ${this.stageLabel(stage)}`);
        if (this.detail()?._id === updated._id) {
          this.detail.set(updated);
          this.loadActivities(updated._id);
        }
        this.load(false);
      },
      error: err => this.toast.error(err?.error?.message || 'No se pudo mover la oportunidad'),
    });
  }

  // ── Ficha ──
  openDetail(lead: Lead, event?: Event) {
    event?.stopPropagation();
    // Con la ficha al lado se puede volver a pulsar la misma: no se pierde lo que se escribía.
    if (this.detail()?._id === lead._id) return;
    this.detail.set(lead);
    this.activities.set([]);
    this.newActivity = { type: 'note', title: '', body: '', dueAt: '', remindByWhatsApp: false };
    this.loadActivities(lead._id);
  }

  closeDetail() { this.detail.set(null); this.assignMode.set(null); }

  // ── Reparto ──
  ownerIdOf(lead: Lead | null): string {
    if (!lead?.ownerId) return '';
    return typeof lead.ownerId === 'string' ? lead.ownerId : lead.ownerId._id;
  }

  /** Solo su responsable (o quien supervisa) mueve, edita o anota la oportunidad. */
  canWork(lead: Lead): boolean {
    return this.supervisor() || (!!lead.ownerId && this.ownerIdOf(lead) === this.meId());
  }

  claim(lead: Lead, event?: Event) {
    event?.stopPropagation();
    this.assigning.set(true);
    this.http.patch<Lead>(`${API}/leads/${lead._id}/claim`, {}).subscribe({
      next: updated => {
        this.assigning.set(false);
        this.toast.success('Ahora es tuya: nadie más puede trabajarla hasta que la sueltes');
        this.afterOwnership(updated);
      },
      error: err => {
        this.assigning.set(false);
        this.toast.error(err?.error?.message || 'No se pudo tomar la oportunidad');
        this.load(false);
      },
    });
  }

  doAssign(event: { toUserId?: string; text: string }) {
    const lead = this.detail();
    const mode = this.assignMode();
    if (!lead || !mode) return;
    this.assigning.set(true);
    const req = mode === 'transfer'
      ? this.http.patch<Lead>(`${API}/leads/${lead._id}/transfer`, { toUserId: event.toUserId, note: event.text || undefined })
      : this.http.patch<Lead>(`${API}/leads/${lead._id}/release`, { reason: event.text || undefined });
    req.subscribe({
      next: updated => {
        this.assigning.set(false);
        this.assignMode.set(null);
        this.toast.success(mode === 'transfer'
          ? `Derivada a ${this.owners().find(o => o._id === event.toUserId)?.name ?? 'otra persona'}`
          : 'Devuelta a la bolsa del equipo');
        this.afterOwnership(updated);
      },
      error: err => {
        this.assigning.set(false);
        this.toast.error(err?.error?.message || 'No se pudo cambiar el responsable');
      },
    });
  }

  private afterOwnership(updated: Lead) {
    if (this.detail()?._id === updated._id) {
      this.detail.set(updated);
      this.loadActivities(updated._id);
    }
    this.load(false);
    this.loadOwners();
  }

  private loadActivities(leadId: string) {
    this.http.get<Activity[]>(`${API}/leads/${leadId}/activities`).subscribe({
      next: a => this.activities.set(a),
      error: () => {},
    });
  }

  addActivity() {
    const lead = this.detail();
    if (!lead) return;
    if (!this.newActivity.title.trim()) {
      this.toast.error('Escribe de qué se trata');
      return;
    }
    if (this.newActivity.type === 'task' && !this.newActivity.dueAt) {
      this.toast.error('Una tarea necesita fecha de vencimiento');
      return;
    }
    this.savingActivity.set(true);
    const body = {
      type: this.newActivity.type,
      title: this.newActivity.title.trim(),
      body: this.newActivity.body.trim() || undefined,
      dueAt: this.newActivity.type === 'task' ? new Date(this.newActivity.dueAt).toISOString() : undefined,
      remindByWhatsApp: this.newActivity.type === 'task' ? this.newActivity.remindByWhatsApp : undefined,
    };
    this.http.post<Activity>(`${API}/leads/${lead._id}/activities`, body).subscribe({
      next: () => {
        this.toast.success('Actividad registrada');
        this.newActivity = {
          type: this.newActivity.type, title: '', body: '', dueAt: '',
          remindByWhatsApp: false,
        };
        this.savingActivity.set(false);
        this.loadActivities(lead._id);
        this.load(false);
      },
      error: err => {
        this.toast.error(err?.error?.message || 'No se pudo registrar la actividad');
        this.savingActivity.set(false);
      },
    });
  }

  toggleTask(a: Activity) {
    const lead = this.detail();
    if (!lead) return;
    this.http.patch<Activity>(`${API}/leads/${lead._id}/activities/${a._id}`, { done: !a.done }).subscribe({
      next: () => { this.loadActivities(lead._id); this.load(false); },
      error: err => this.toast.error(err?.error?.message || 'No se pudo actualizar la tarea'),
    });
  }

  async removeActivity(a: Activity) {
    const lead = this.detail();
    if (!lead) return;
    const ok = await this.confirmSvc.confirm({
      title: 'Eliminar actividad',
      message: `Se borrará "${a.title}" del historial.`,
      confirmText: 'Eliminar', danger: true,
    });
    if (!ok) return;
    this.http.delete(`${API}/leads/${lead._id}/activities/${a._id}`).subscribe({
      next: () => { this.toast.success('Actividad eliminada'); this.loadActivities(lead._id); this.load(false); },
      error: err => this.toast.error(err?.error?.message || 'No se pudo eliminar'),
    });
  }

  async removeLead(lead: Lead) {
    const ok = await this.confirmSvc.confirm({
      title: 'Eliminar oportunidad',
      message: `Se borrará "${lead.title}" y todo su historial. El contacto se conserva.`,
      confirmText: 'Eliminar', danger: true,
    });
    if (!ok) return;
    this.http.delete(`${API}/leads/${lead._id}`).subscribe({
      next: () => { this.toast.success('Oportunidad eliminada'); this.closeDetail(); this.load(false); },
      error: err => this.toast.error(err?.error?.message || 'No se pudo eliminar'),
    });
  }

  goToChat(lead: Lead) {
    if (!lead.conversationId) return;
    this.router.navigate(['/inbox'], { queryParams: { c: lead.conversationId } });
  }

  // ── Alta / edición ──
  openNew() {
    // Lo nuevo entra en la primera etapa abierta del embudo.
    this.form = blankForm(this.stages().find(s => !s.outcome)?.key ?? this.stages()[0]?.key ?? '');
    this.form.ownerId = this.meId();
    this.customerQuery.set('');
    this.customerOptions.set([]);
    this.formOpen.set(true);
    this.formSnapshot = snapshotOf(this.form);
  }

  editDetail() {
    const lead = this.detail();
    if (!lead) return;
    this.form = {
      _id: lead._id,
      title: lead.title,
      description: lead.description ?? '',
      stage: lead.stage,
      value: lead.value,
      priority: lead.priority,
      ownerId: typeof lead.ownerId === 'object' ? lead.ownerId?._id ?? '' : (lead.ownerId ?? ''),
      tags: [...lead.tags],
      expectedCloseDate: lead.expectedCloseDate ? lead.expectedCloseDate.slice(0, 10) : '',
      lostReason: lead.lostReason ?? '',
      customerId: '', newCustomerName: '', newCustomerPhone: '', newCustomerEmail: '',
    };
    this.formOpen.set(true);
    this.formSnapshot = snapshotOf(this.form);
  }

  closeForm() { this.formOpen.set(false); }

  /** Foto del formulario al abrirlo, para avisar de cambios sin guardar. */
  private formSnapshot = '';
  isDirty() { return snapshotOf(this.form) !== this.formSnapshot; }

  onCustomerSearch(value: string) {
    this.customerQuery.set(value);
    this.form.customerId = '';
    this.form.newCustomerName = value;
    if (this.customerTimer) clearTimeout(this.customerTimer);
    if (!value.trim()) { this.customerOptions.set([]); return; }
    this.customerTimer = setTimeout(() => {
      this.http.get<CustomerOption[]>(`${API}/leads/customers?q=${encodeURIComponent(value.trim())}`).subscribe({
        next: c => this.customerOptions.set(c),
        error: () => this.customerOptions.set([]),
      });
    }, 300);
  }

  pickCustomer(c: CustomerOption) {
    this.form.customerId = c._id;
    this.form.newCustomerName = c.name;
    this.customerQuery.set(c.name);
    this.customerOptions.set([]);
  }

  clearCustomer() {
    this.form.customerId = '';
    this.customerQuery.set('');
    this.form.newCustomerName = '';
  }

  save() {
    if (!this.form.title.trim()) {
      this.toast.error('El título es obligatorio');
      return;
    }
    const isNew = !this.form._id;
    if (isNew && !this.form.customerId && !this.form.newCustomerName.trim()) {
      this.toast.error('Elige un contacto existente o escribe el nombre de uno nuevo');
      return;
    }
    if (this.isWon(this.form.stage) && !(Number(this.form.value) > 0)) {
      this.toast.error('Indica el monto de la venta para marcarla como ganada');
      return;
    }
    this.saving.set(true);
    const body: Record<string, unknown> = {
      title: this.form.title.trim(),
      description: this.form.description || undefined,
      stage: this.form.stage,
      value: Number(this.form.value) || 0,
      priority: this.form.priority,
      // Solo en el alta: '' la deja en la bolsa. Después se cambia con Derivar/Soltar.
      ownerId: isNew ? this.form.ownerId : undefined,
      expectedCloseDate: this.form.expectedCloseDate
        ? new Date(this.form.expectedCloseDate).toISOString()
        : undefined,
    };
    if (isNew) {
      if (this.form.customerId) body['customerId'] = this.form.customerId;
      else body['customer'] = {
        name: this.form.newCustomerName.trim(),
        phone: this.form.newCustomerPhone || undefined,
        email: this.form.newCustomerEmail || undefined,
      };
    } else if (this.isLost(this.form.stage)) {
      body['lostReason'] = this.form.lostReason || undefined;
    }

    const req = isNew
      ? this.http.post<Lead>(`${API}/leads`, body)
      : this.http.patch<Lead>(`${API}/leads/${this.form._id}`, body);
    req.subscribe({
      next: lead => {
        this.toast.success(isNew ? 'Oportunidad creada' : 'Oportunidad actualizada');
        this.saving.set(false);
        this.formOpen.set(false);
        if (this.detail()) { this.detail.set(lead); this.loadActivities(lead._id); }
        this.load(false);
      },
      error: err => {
        this.toast.error(err?.error?.message || 'No se pudo guardar');
        this.saving.set(false);
      },
    });
  }

  // ── Helpers de presentación ──
  customerName(lead: Lead): string {
    return typeof lead.customerId === 'object' ? lead.customerId.name : 'Contacto';
  }

  customerPhone(lead: Lead): string {
    return typeof lead.customerId === 'object' ? (lead.customerId.phone ?? '') : '';
  }

  customerEmail(lead: Lead): string {
    return typeof lead.customerId === 'object' ? (lead.customerId.email ?? '') : '';
  }

  waLink(lead: Lead): string {
    return `https://wa.me/${this.customerPhone(lead).replace(/\D/g, '')}`;
  }

  ownerName(lead: Lead): string {
    if (!lead.ownerId) return 'Sin asignar';
    if (typeof lead.ownerId === 'string')
      return this.owners().find(o => o._id === lead.ownerId)?.name ?? 'Sin asignar';
    return lead.ownerId.name || lead.ownerId.email;
  }

  ownerInitials(lead: Lead): string {
    const name = this.ownerName(lead);
    if (name === 'Sin asignar') return '—';
    return name.split(/\s+/).slice(0, 2).map(p => p[0]?.toUpperCase() ?? '').join('');
  }

  stageLabel(key: string): string {
    return this.stages().find(s => s.key === key)?.label ?? key;
  }

  /** Etapa de desenlace "perdido" (la clave puede ser cualquiera). */
  isWon(key: string): boolean {
    return this.stages().find(s => s.key === key)?.outcome === 'won';
  }

  isLost(key: string): boolean {
    return this.stages().find(s => s.key === key)?.outcome === 'lost';
  }

  stageColor(key: string): string {
    return this.stages().find(s => s.key === key)?.color ?? '#94A3B8';
  }

  activityLabel(type: string): string { return ACTIVITY_LABELS[type] ?? type; }
  priorityLabel(p: string): string { return PRIORITY_LABELS[p] ?? p; }

  isOverdue(date: string): boolean { return new Date(date).getTime() < Date.now(); }

  money(value: number): string {
    return new Intl.NumberFormat('es-PE', {
      style: 'currency', currency: 'PEN', maximumFractionDigits: 0,
    }).format(value ?? 0);
  }

  shortDate(date?: string): string {
    if (!date) return '—';
    const d = new Date(date);
    const today = new Date();
    const sameYear = d.getFullYear() === today.getFullYear();
    return d.toLocaleDateString('es-PE', {
      day: '2-digit', month: 'short', ...(sameYear ? {} : { year: 'numeric' }),
    });
  }
}
