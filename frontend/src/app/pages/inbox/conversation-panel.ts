import { Component, ElementRef, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  LucideAngularModule, ArrowLeft, Ban, Bot, BotMessageSquare, CalendarClock, CalendarPlus, Check, CircleDollarSign, ContactRound,
  ListChecks, ListTodo, Mail, Megaphone, Phone, PhoneCall, RefreshCw, RotateCcw, ShieldBan, ShieldCheck, Target, Trash2,
  UserPlus, UserRound, Users, X,
} from 'lucide-angular';
import { ToastService } from '../../shared/toast';
import { ConfirmService } from '../../shared/confirm';
import { silentRequest } from '../../shared/loader';
import { DialogFocusDirective } from '../../shared/dialog-focus';
import { environment } from '../../../environments/environment';
import type { ActionKind } from './inbox-actions';
import { Conv, LEAD_STAGE_LABELS, PIPELINE_STAGES, SUGGESTED_TAGS, campaignOrigin } from './inbox-model';

const API = environment.apiUrl;

export interface PanelLead { _id: string; title: string; stage: string; status?: string; currency?: string }
interface PanelCustomer { name: string; phone?: string; email?: string; notes?: string; tags?: string[] }

/**
 * Detalles y acciones del chat abierto: la única lista de lo que se puede hacer
 * con una conversación (HU138). En escritorio es la tercera columna; donde no
 * cabe se abre sobre el hilo, y en el móvil ocupa la pantalla.
 *
 * Etiquetas, seguimiento y «No contactar» los resuelve aquí; el resto lo pide a
 * la bandeja, que ya tiene los diálogos.
 */
@Component({
  selector: 'app-conversation-panel',
  standalone: true,
  imports: [DatePipe, FormsModule, LucideAngularModule, DialogFocusDirective],
  template: `
    <div class="panel" [attr.role]="modal() ? 'dialog' : 'complementary'" [attr.aria-modal]="modal() ? true : null"
      aria-label="Detalles del chat" [appDialogFocus]="modal()" (dialogEscape)="modal() && closed.emit()">
      <header class="p-head">
        <button type="button" class="btn-icon btn-ghost" (click)="closed.emit()" [attr.aria-label]="modal() ? 'Volver al chat' : 'Ocultar detalles'"
          [title]="modal() ? 'Volver al chat' : 'Ocultar detalles'">
          <lucide-icon [img]="modal() ? ArrowLeft : X" [size]="18" [strokeWidth]="2.4"></lucide-icon>
        </button>
        <div class="p-who">
          <h2>{{ name() }}</h2>
          <span>{{ handle() }}@if (account()) { · vía {{ account() }} }</span>
        </div>
      </header>

      <div class="p-body">
        <section aria-labelledby="p-care">
          <h3 id="p-care">Atención</h3>
          <label class="p-row" [class.on]="conv().autoReply">
            <lucide-icon [img]="conv().autoReply ? Bot : UserRound" [size]="18" [strokeWidth]="2.2"></lucide-icon>
            <span class="p-row-text">Responde el agente IA
              <small>{{ conv().autoReply ? 'Apágalo para responder tú' : 'Apagado: responde una persona' }}</small></span>
            <input #aiBox type="checkbox" role="switch" class="p-switch" [checked]="conv().autoReply" (change)="toggleAi.emit($event)" />
          </label>
          <button type="button" class="p-row" [disabled]="replying()" [attr.aria-busy]="replying()" (click)="forceReply()">
            <lucide-icon [img]="BotMessageSquare" [size]="18" [strokeWidth]="2.2"></lucide-icon>
            <span class="p-row-text">{{ replying() ? 'El agente está respondiendo…' : 'Responder ahora con el agente' }}
              <small>Si se quedó sin contestar: lee toda la conversación y responde</small></span>
          </button>
          <button type="button" class="p-row" [disabled]="resetting()" (click)="resetContext()">
            <lucide-icon [img]="RotateCcw" [size]="18" [strokeWidth]="2.2"></lucide-icon>
            <span class="p-row-text">Reiniciar contexto del agente
              <small>@if (conv().agentContextFrom; as from) { Reiniciado el {{ from | date: 'd MMM, HH:mm' }} } @else { El agente olvida lo anterior; el historial no se borra }</small></span>
          </button>
          <button type="button" class="p-row" (click)="assign.emit()">
            <lucide-icon [img]="Users" [size]="18" [strokeWidth]="2.2"></lucide-icon>
            <span class="p-row-text">Asignación <small>{{ conv().autoReply ? 'Lo atiende el agente IA' : owner() }}</small></span>
            <span class="p-link" aria-hidden="true">Cambiar</span>
          </button>
          @if (conv().campaign; as camp) {
            <p class="p-origin"><lucide-icon [img]="Megaphone" [size]="14" [strokeWidth]="2.3"></lucide-icon> {{ origin(camp) }}</p>
          }
        </section>

        <section aria-labelledby="p-contact">
          <h3 id="p-contact">Contacto</h3>
          @if (conv().customerId) {
            @if (customer(); as cu) {
              <dl class="p-data">
                @if (cu.phone) { <div><dt><lucide-icon [img]="Phone" [size]="14"></lucide-icon><span class="sr-only">Teléfono</span></dt><dd>{{ cu.phone }}</dd></div> }
                @if (cu.email) { <div><dt><lucide-icon [img]="Mail" [size]="14"></lucide-icon><span class="sr-only">Correo</span></dt><dd>{{ cu.email }}</dd></div> }
                @if (cu.notes) { <div class="p-notes"><dt class="sr-only">Notas</dt><dd>{{ cu.notes }}</dd></div> }
              </dl>
            }
            <button type="button" class="btn btn-sm btn-secondary p-wide" (click)="contact.emit()">
              <lucide-icon [img]="ContactRound" [size]="15" [strokeWidth]="2.3"></lucide-icon> Ver y editar contacto
            </button>
          } @else {
            <button type="button" class="btn btn-sm btn-secondary p-wide" (click)="contact.emit()">
              <lucide-icon [img]="UserPlus" [size]="15" [strokeWidth]="2.3"></lucide-icon> Guardar contacto
            </button>
          }
        </section>

        <section aria-labelledby="p-tags">
          <h3 id="p-tags">Etiquetas</h3>
          <div class="p-tags" role="group" aria-labelledby="p-tags">
            @for (t of tagOptions(); track t) {
              <button type="button" class="p-tag" [class.on]="tags().includes(t)" [attr.aria-pressed]="tags().includes(t)" (click)="toggleTag(t)">
                @if (tags().includes(t)) { <lucide-icon [img]="Check" [size]="13" [strokeWidth]="3"></lucide-icon> }
                {{ t }}
              </button>
            }
          </div>
          <div class="p-inline">
            <input class="input" [(ngModel)]="newTag" placeholder="Nueva etiqueta" maxlength="40" aria-label="Nueva etiqueta"
              (keydown.enter)="$event.preventDefault(); addTag()" />
            <button type="button" class="btn btn-sm btn-secondary" [disabled]="!newTag.trim()" (click)="addTag()">Añadir</button>
          </div>
          @if (tagsDirty()) {
            <div class="p-inline">
              <button type="button" class="btn btn-sm btn-primary p-wide" [disabled]="saving()" (click)="saveTags()">
                {{ saving() ? 'Guardando…' : 'Guardar etiquetas' }}
              </button>
              <button type="button" class="btn btn-sm btn-ghost" [disabled]="saving()" (click)="draftTags.set(null)">Descartar</button>
            </div>
          }
        </section>

        <section aria-labelledby="p-lead">
          <h3 id="p-lead">Seguimiento</h3>
          @if (lead(); as l) {
            <button type="button" class="p-row" (click)="goToLeads()">
              <lucide-icon [img]="Target" [size]="18" [strokeWidth]="2.2"></lucide-icon>
              <span class="p-row-text">{{ l.title }} <small>{{ stageLabel(l.stage) }}</small></span>
              <span class="p-link" aria-hidden="true">Ver</span>
            </button>
          } @else {
            <div class="p-inline">
              <select class="select" [(ngModel)]="stage" aria-label="Etapa del embudo">
                @for (st of stages(); track st) { <option [value]="st">{{ stageLabel(st) }}</option> }
              </select>
              <button type="button" class="btn btn-sm btn-secondary" [disabled]="saving()" (click)="createLead()">Crear</button>
            </div>
          }
          <button type="button" class="btn btn-sm btn-secondary p-wide" (click)="sale.emit(lead()?.currency)">
            <lucide-icon [img]="CircleDollarSign" [size]="15" [strokeWidth]="2.3"></lucide-icon> Marcar como venta
          </button>
        </section>

        <section aria-labelledby="p-agenda">
          <h3 id="p-agenda">Agenda</h3>
          <div class="p-grid">
            <button type="button" (click)="action.emit('call')"><lucide-icon [img]="CalendarPlus" [size]="18" [strokeWidth]="2.2"></lucide-icon> Agendar llamada</button>
            <button type="button" (click)="action.emit('callback')"><lucide-icon [img]="PhoneCall" [size]="18" [strokeWidth]="2.2"></lucide-icon> Volver a llamar</button>
            <button type="button" (click)="action.emit('schedule')" [disabled]="!canWrite()" [title]="canWrite() ? '' : 'Ahora no se puede escribir en este chat'"><lucide-icon [img]="CalendarClock" [size]="18" [strokeWidth]="2.2"></lucide-icon> {{ conv().channel === 'email' ? 'Programar correo' : 'Programar mensaje' }}</button>
            <button type="button" (click)="action.emit('task')"><lucide-icon [img]="ListTodo" [size]="18" [strokeWidth]="2.2"></lucide-icon> Nueva tarea</button>
          </div>
          <button type="button" class="p-row" (click)="action.emit('pending')">
            <lucide-icon [img]="ListChecks" [size]="18" [strokeWidth]="2.2"></lucide-icon>
            <span class="p-row-text">Pendientes del chat
              <small>{{ pending() === 0 ? 'Nada pendiente' : pending() === 1 ? '1 pendiente' : pending() + ' pendientes' }}</small></span>
          </button>
        </section>

        <section aria-labelledby="p-more">
          <h3 id="p-more">Más acciones</h3>
          <button type="button" class="p-row" (click)="status.emit()">
            <lucide-icon [img]="conv().status === 'closed' ? RefreshCw : Check" [size]="18" [strokeWidth]="2.2"></lucide-icon>
            <span class="p-row-text">{{ conv().status === 'closed' ? 'Reabrir conversación' : 'Cerrar conversación' }}</span>
          </button>
          <label class="p-row" [class.warn]="conv().doNotContact">
            <lucide-icon [img]="Ban" [size]="18" [strokeWidth]="2.2"></lucide-icon>
            <span class="p-row-text">No contactar
              <small>{{ conv().doNotContact ? 'Fuera de campañas y sin respuestas automáticas' : 'Si pidió no recibir mensajes' }}</small></span>
            <input #dncBox type="checkbox" role="switch" class="p-switch" [checked]="!!conv().doNotContact" [disabled]="savingDnc()"
              (change)="toggleDoNotContact($event)" />
          </label>
          <button type="button" class="p-row" [class.danger]="!conv().blocked" (click)="block.emit()">
            <lucide-icon [img]="conv().blocked ? ShieldCheck : ShieldBan" [size]="18" [strokeWidth]="2.2"></lucide-icon>
            <span class="p-row-text">{{ conv().blocked ? 'Desbloquear contacto' : 'Bloquear contacto' }}</span>
          </button>
          @if (canDelete()) {
            <button type="button" class="p-row danger" (click)="remove.emit()">
              <lucide-icon [img]="Trash2" [size]="18" [strokeWidth]="2.2"></lucide-icon>
              <span class="p-row-text">Eliminar conversación <small>Va a la papelera 30 días</small></span>
            </button>
            @if (!conv().blocked) {
              <button type="button" class="p-row danger" (click)="removeAndBlock.emit()">
                <lucide-icon [img]="ShieldBan" [size]="18" [strokeWidth]="2.2"></lucide-icon>
                <span class="p-row-text">Eliminar y bloquear <small>Para spam: no vuelve a escribirte</small></span>
              </button>
            }
          }
        </section>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; min-width: 0; min-height: 0; height: 100%; }
    .panel { height: 100%; display: flex; flex-direction: column; background: var(--color-white); box-sizing: border-box; }
    .p-head {
      display: flex; align-items: center; gap: 8px; flex-shrink: 0; min-height: 68px; box-sizing: border-box;
      padding: 10px 16px 10px 12px; border-bottom: 1px solid var(--color-border);
    }
    .btn-icon { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; cursor: pointer; }
    .p-who { min-width: 0; flex: 1; display: flex; flex-direction: column; }
    .p-who h2 { margin: 0; font-size: 15.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .p-who span { font-size: 12.5px; color: var(--color-text-subtle); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .p-body { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 4px 16px calc(24px + var(--safe-bottom)); }
    section { display: flex; flex-direction: column; gap: 8px; padding: 16px 0; border-bottom: 1px solid var(--color-border); }
    section:last-child { border-bottom: none; }
    h3 { margin: 0; font-size: 13px; letter-spacing: 0; color: var(--color-text-subtle); }

    .p-row {
      display: flex; align-items: center; gap: 12px; min-height: 44px; box-sizing: border-box;
      padding: 6px 8px; margin: 0 -8px; width: calc(100% + 16px); border: none; border-radius: var(--radius-sm);
      background: none; font: 600 13.5px/1.35 var(--font-base); color: var(--color-text-main); text-align: left; cursor: pointer;
      transition: background var(--transition-fast);
    }
    .p-row:hover { background: var(--color-bg-light); }
    .p-row:disabled { opacity: .5; cursor: not-allowed; }
    .p-row > lucide-icon { flex-shrink: 0; color: var(--color-text-subtle); }
    .p-row.on > lucide-icon { color: var(--color-ai-text); }
    .p-row.warn > lucide-icon { color: var(--color-error-text); }
    .p-row.danger, .p-row.danger > lucide-icon { color: var(--color-error-text); }
    .p-row-text { flex: 1; min-width: 0; overflow-wrap: anywhere; }
    .p-row-text small { display: block; font-size: 12px; font-weight: 500; color: var(--color-text-subtle); }
    .p-link { font-size: 12.5px; color: var(--color-brand-text); flex-shrink: 0; }

    .p-switch {
      appearance: none; flex-shrink: 0; position: relative; width: 38px; height: 22px; margin: 0; cursor: pointer;
      border-radius: var(--radius-pill); background: var(--color-text-muted); transition: background var(--transition-fast);
    }
    .p-switch::after {
      content: ''; position: absolute; top: 3px; left: 3px; width: 16px; height: 16px; border-radius: 50%;
      background: var(--color-white); transition: transform var(--transition-fast);
    }
    .p-switch:checked { background: var(--color-ai-text); }
    .p-switch:checked::after { transform: translateX(16px); }
    .warn .p-switch:checked { background: var(--color-error-text); }
    .p-switch:disabled { opacity: .5; }

    .p-origin { display: flex; align-items: flex-start; gap: 8px; margin: 0; font-size: 12.5px; line-height: 1.4; color: var(--color-text-subtle); overflow-wrap: anywhere; }
    .p-origin lucide-icon { flex-shrink: 0; margin-top: 1px; }
    .p-data { margin: 0; display: flex; flex-direction: column; gap: 6px; font-size: 13.5px; }
    .p-data div { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .p-data dt { display: flex; color: var(--color-text-subtle); }
    .p-data dd { margin: 0; min-width: 0; overflow-wrap: anywhere; user-select: text; }
    .p-notes dd { padding: 8px 12px; border-radius: var(--radius-sm); background: var(--color-bg-light); color: var(--color-text-subtle); white-space: pre-line; }
    .p-wide { flex: 1; }

    .p-tags { display: flex; flex-wrap: wrap; gap: 6px; }
    .p-tag {
      display: inline-flex; align-items: center; gap: 5px; min-height: 32px; padding: 5px 12px; cursor: pointer; max-width: 100%;
      border: 1px solid var(--color-border); border-radius: var(--radius-pill); background: var(--color-white);
      font: 600 12.5px var(--font-base); color: var(--color-text-subtle); overflow-wrap: anywhere;
    }
    .p-tag:hover { border-color: var(--color-brand); }
    .p-tag.on { background: var(--color-brand-light); border-color: var(--color-brand); color: var(--color-brand-text); }
    .p-inline { display: flex; align-items: center; gap: 8px; }
    .p-inline .input, .p-inline .select { flex: 1; min-width: 0; padding-top: 8px; padding-bottom: 8px; font-size: 13.5px; }
    .p-inline .btn { flex-shrink: 0; }

    .p-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .p-grid button {
      display: flex; flex-direction: column; align-items: flex-start; gap: 6px; padding: 10px 12px; cursor: pointer;
      border: 1px solid var(--color-border); border-radius: var(--radius-sm); background: var(--color-white);
      font: 600 12.5px/1.3 var(--font-base); color: var(--color-text-main); text-align: left;
    }
    .p-grid button:hover:not(:disabled) { border-color: var(--color-brand); background: var(--color-brand-light); }
    .p-grid button:disabled { opacity: .5; cursor: not-allowed; }
    .p-grid lucide-icon { color: var(--color-brand); }

    @media (max-width: 968px) {
      .p-head { padding-top: calc(10px + var(--safe-top)); }
      .p-row { min-height: 52px; font-size: 15px; }
      .p-row-text small, .p-who span, .p-origin { font-size: 13px; }
      .p-tag { min-height: 40px; font-size: 14px; padding: 7px 14px; }
      .p-grid button { font-size: 14px; min-height: 72px; }
      h3 { font-size: 14px; }
      .p-who h2 { font-size: 17px; }
    }
  `],
})
export class ConversationPanelComponent {
  private http = inject(HttpClient);
  private toast = inject(ToastService);
  private confirmSvc = inject(ConfirmService);
  private router = inject(Router);

  readonly ArrowLeft = ArrowLeft;
  readonly Ban = Ban;
  readonly Bot = Bot;
  readonly CalendarClock = CalendarClock;
  readonly CalendarPlus = CalendarPlus;
  readonly Check = Check;
  readonly CircleDollarSign = CircleDollarSign;
  readonly ContactRound = ContactRound;
  readonly ListChecks = ListChecks;
  readonly ListTodo = ListTodo;
  readonly Mail = Mail;
  readonly Megaphone = Megaphone;
  readonly Phone = Phone;
  readonly PhoneCall = PhoneCall;
  readonly RefreshCw = RefreshCw;
  readonly RotateCcw = RotateCcw;
  readonly BotMessageSquare = BotMessageSquare;
  readonly ShieldBan = ShieldBan;
  readonly ShieldCheck = ShieldCheck;
  readonly Target = Target;
  readonly Trash2 = Trash2;
  readonly UserPlus = UserPlus;
  readonly UserRound = UserRound;
  readonly Users = Users;
  readonly X = X;
  readonly origin = campaignOrigin;

  conv = input.required<Conv>();
  name = input('');
  handle = input('');
  account = input('');
  /** Quién atiende el chat, en palabras. */
  owner = input('');
  /** Tareas y envíos programados sin cerrar. */
  pending = input(0);
  canDelete = input(false);
  /** Se puede escribir al cliente ahora. */
  canWrite = input(true);
  /** Ocupa la pantalla (móvil): retiene el foco como un diálogo. */
  modal = input(false);

  closed = output<void>();
  toggleAi = output<Event>();
  assign = output<void>();
  contact = output<void>();
  /** Registrar venta; lleva la moneda de la oportunidad abierta. */
  sale = output<string | undefined>();
  action = output<ActionKind>();
  status = output<void>();
  block = output<void>();
  remove = output<void>();
  removeAndBlock = output<void>();
  /** El servidor devolvió la conversación cambiada. */
  changed = output<Conv>();

  customer = signal<PanelCustomer | null>(null);
  lead = signal<PanelLead | null>(null);
  saving = signal(false);
  savingDnc = signal(false);
  resetting = signal(false);
  replying = signal(false);
  private knownTags = signal<string[]>([]);
  private leadStages = signal<{ key: string; label: string; outcome?: string }[]>([]);
  /** Etiquetas en edición; null = las guardadas. Se guardan con un botón porque
   *  poner una etiqueta puede disparar automatizaciones que escriben al cliente. */
  draftTags = signal<string[] | null>(null);
  newTag = '';
  stage: string = PIPELINE_STAGES[0];

  tags = computed(() => this.draftTags() ?? this.conv().tags ?? []);
  tagsDirty = computed(() => {
    const d = this.draftTags();
    if (!d) return false;
    const saved = this.conv().tags ?? [];
    return d.length !== saved.length || d.some(t => !saved.includes(t));
  });
  tagOptions = computed(() => {
    const known = this.knownTags();
    return [...new Set([...(this.conv().tags ?? []), ...this.tags(), ...(known.length ? known : SUGGESTED_TAGS)])];
  });
  stages = computed(() => {
    const open = this.leadStages().filter(s => !s.outcome).map(s => s.key);
    return open.length ? open : [...PIPELINE_STAGES];
  });

  private aiBox = viewChild<ElementRef<HTMLInputElement>>('aiBox');
  private dncBox = viewChild<ElementRef<HTMLInputElement>>('dncBox');
  private convId = computed(() => this.conv()._id);
  private customerId = computed(() => this.conv().customerId);

  constructor() {
    const ctx = { context: silentRequest() };
    this.http.get<{ key: string; label: string; outcome?: string }[]>(`${API}/leads/stages`, ctx).subscribe({
      next: list => {
        this.leadStages.set(list ?? []);
        if (!this.stages().includes(this.stage)) this.stage = this.stages()[0];
      },
      // Sin acceso a Seguimiento se queda con los nombres por defecto.
      error: () => undefined,
    });
    this.loadTags();
    effect(() => {
      this.convId();
      untracked(() => {
        this.draftTags.set(null);
        this.newTag = '';
        this.savingDnc.set(false);
        this.resetting.set(false);
        this.replying.set(false);
        // Un cambio a medias en el chat anterior no se queda pintado en este.
        const ai = this.aiBox()?.nativeElement;
        const dnc = this.dncBox()?.nativeElement;
        if (ai) ai.checked = this.conv().autoReply;
        if (dnc) dnc.checked = !!this.conv().doNotContact;
      });
    });
    effect(() => {
      this.convId();
      this.customerId();
      untracked(() => { this.customer.set(null); this.lead.set(null); this.reload(); });
    });
  }

  /** Vuelve a pedir el contacto y su oportunidad (tras guardar, vender…). */
  reload() {
    const { _id, customerId } = this.conv();
    if (!customerId) return;
    this.http.get<{ customer: PanelCustomer | null; leads: PanelLead[] }>(
      `${API}/conversations/${_id}/contact`, { context: silentRequest() },
    ).subscribe({
      next: card => {
        if (this.convId() !== _id) return;
        this.customer.set(card.customer);
        // Las etiquetas pudieron cambiar en la ficha: partir de las viejas las borraría al guardar.
        const fresh = card.customer?.tags;
        const mine = this.conv().tags ?? [];
        if (fresh && (fresh.length !== mine.length || fresh.some(t => !mine.includes(t))))
          this.changed.emit({ ...this.conv(), tags: fresh });
        // Con una oportunidad abierta no se ofrece crear otra.
        this.lead.set((card.leads ?? []).find(l => l.status !== 'won' && l.status !== 'lost') ?? null);
      },
      error: () => undefined,
    });
  }

  private loadTags() {
    this.http.get<string[]>(`${API}/conversations/tags`, { context: silentRequest() })
      .subscribe({ next: t => this.knownTags.set(t ?? []), error: () => undefined });
  }

  stageLabel(key: string) {
    return this.leadStages().find(s => s.key === key)?.label ?? LEAD_STAGE_LABELS[key] ?? key;
  }

  goToLeads() { void this.router.navigate(['/leads']); }

  toggleTag(tag: string) {
    const list = this.tags();
    this.draftTags.set(list.includes(tag) ? list.filter(t => t !== tag) : [...list, tag]);
  }

  addTag() {
    const tag = this.newTag.trim();
    if (!tag) return;
    if (!this.tags().includes(tag)) this.draftTags.set([...this.tags(), tag]);
    this.newTag = '';
  }

  saveTags() {
    const conv = this.conv();
    const tags = this.tags();
    if (this.saving()) return;
    this.saving.set(true);
    this.http.patch<{ conversation: Conv }>(`${API}/conversations/${conv._id}/tags`, { tags }).subscribe({
      next: res => {
        this.saving.set(false);
        this.changed.emit({ ...res.conversation, tags });
        if (this.convId() === conv._id) this.draftTags.set(null);
        this.loadTags();
        this.toast.success('Etiquetas guardadas');
      },
      error: err => {
        this.saving.set(false);
        this.toast.error(err.error?.message || 'No se pudieron guardar las etiquetas');
      },
    });
  }

  /** El agente contesta ya lo que quedó pendiente (p. ej. tras fallar la clave de IA). */
  async forceReply() {
    const id = this.convId();
    const ok = await this.confirmSvc.confirm({
      title: 'Responder ahora con el agente',
      message: `El agente IA leerá la conversación y enviará una respuesta a ${this.name() || 'este contacto'}.`,
      confirmText: 'Responder',
    });
    if (!ok || this.replying()) return;
    this.replying.set(true);
    const done = () => { if (this.convId() === id) this.replying.set(false); };
    this.http.post<Conv>(`${API}/conversations/${id}/agent-reply`, {}).subscribe({
      next: conv => {
        done();
        this.changed.emit(conv);
        this.toast.success('El agente respondió al cliente');
      },
      error: err => {
        done();
        this.toast.error(err.error?.message || 'El agente no pudo responder');
      },
    });
  }

  /** El agente deja de leer lo anterior a ahora; los mensajes no se borran. */
  async resetContext() {
    const id = this.convId();
    const ok = await this.confirmSvc.confirm({
      title: 'Reiniciar contexto del agente',
      message: `El agente IA atenderá a ${this.name() || 'este contacto'} como si fuera una conversación nueva. Los mensajes no se borran: tu equipo los seguirá viendo.`,
      confirmText: 'Reiniciar',
    });
    if (!ok || this.resetting()) return;
    this.resetting.set(true);
    const done = () => { if (this.convId() === id) this.resetting.set(false); };
    this.http.patch<Conv>(`${API}/conversations/${id}/reset-context`, {}).subscribe({
      next: conv => {
        done();
        this.changed.emit(conv);
        this.toast.success('Contexto reiniciado: el agente empieza de nuevo en este chat');
      },
      error: err => {
        done();
        this.toast.error(err.error?.message || 'No se pudo reiniciar el contexto');
      },
    });
  }

  createLead() {
    const conv = this.conv();
    if (this.saving()) return;
    this.saving.set(true);
    this.http.post<{ conversation: Conv; lead: PanelLead; created: boolean }>(
      `${API}/conversations/${conv._id}/lead`, { stage: this.stage },
    ).subscribe({
      next: res => {
        this.saving.set(false);
        this.changed.emit({ ...res.conversation, tags: conv.tags });
        if (this.convId() === conv._id) this.lead.set(res.lead);
        this.toast.success(res.created ? 'Enviado a Seguimiento' : 'Este cliente ya tenía una oportunidad abierta');
      },
      error: err => {
        this.saving.set(false);
        this.toast.error(err.error?.message || 'No se pudo enviar a seguimiento');
      },
    });
  }

  /** Se aplica al instante: es una petición explícita del cliente. */
  toggleDoNotContact(event: Event) {
    const conv = this.conv();
    const box = event.target as HTMLInputElement;
    const blocked = box.checked;
    this.savingDnc.set(true);
    this.http.patch<{ conversation: Conv; doNotContact: boolean }>(
      `${API}/conversations/${conv._id}/do-not-contact`, { blocked },
    ).subscribe({
      next: res => {
        this.savingDnc.set(false);
        this.changed.emit({ ...conv, ...res.conversation, doNotContact: res.doNotContact });
        this.toast.success(res.doNotContact
          ? 'Ya no recibirá campañas ni respuestas automáticas'
          : 'Vuelve a recibir comunicaciones');
      },
      error: err => {
        this.savingDnc.set(false);
        // El interruptor vuelve a mostrar el estado real.
        if (this.convId() === conv._id) box.checked = !blocked;
        this.toast.error(err.error?.message || 'No se pudo actualizar la lista');
      },
    });
  }
}
