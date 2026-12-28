import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, HostListener, OnInit, afterNextRender, computed, inject, input, output, signal,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, CheckCircle2, Bot, MessageCircle, X, Loader2, ArrowRight } from 'lucide-angular';
import { environment } from '../../environments/environment';
import { AccountsApiService } from '../core/api/accounts-api.service';
import { ToastService } from './toast';
import type { ChannelKey } from './models/accounts.model';
import { DialogFocusDirective } from './dialog-focus';

interface AgentLite {
  _id: string;
  name: string;
  accountIds?: string[];
  instagramAccountIds?: string[];
  messengerAccountIds?: string[];
}

const FIELD: Record<ChannelKey, keyof AgentLite> = {
  whatsapp: 'accountIds',
  instagram: 'instagramAccountIds',
  messenger: 'messengerAccountIds',
};
const NAME: Record<ChannelKey, string> = {
  whatsapp: 'WhatsApp',
  instagram: 'Instagram',
  messenger: 'Facebook Messenger',
};
const POLL_MS = 3000;

/**
 * Asistente posterior a conectar un canal (HU118): 1) conectado, 2) agente de
 * IA o equipo, 3) "escríbele desde otro perfil" con detección en vivo.
 */
@Component({
  selector: 'app-channel-connect-wizard',
  standalone: true,
  imports: [DialogFocusDirective, LucideAngularModule, RouterLink, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="overlay" (click)="close()">
      <div class="modal card animate-fade-in" role="dialog" aria-modal="true" [attr.aria-label]="'Conexión de ' + channelName()" (click)="$event.stopPropagation()" appDialogFocus (dialogEscape)="close()">
        <button class="btn btn-ghost btn-icon btn-sm close" (click)="close()" aria-label="Cerrar">
          <lucide-icon [img]="X" [size]="16"></lucide-icon>
        </button>

        <ol class="steps" aria-label="Pasos">
          @for (s of [1, 2, 3]; track s) {
            <li [class.active]="step() === s" [class.done]="step() > s || (s === 3 && received())">{{ s }}</li>
          }
        </ol>

        @switch (step()) {
          @case (1) {
            <div class="hero ok"><lucide-icon [img]="CheckCircle2" [size]="34" aria-hidden="true"></lucide-icon></div>
            <h2>{{ channelName() }} conectado</h2>
            <p class="muted"><strong>{{ accountLabel() }}</strong> ya está en Maya. Dos pasos más para dejarlo atendiendo.</p>
            <div class="actions"><button class="btn btn-primary" (click)="step.set(2)">Continuar <lucide-icon [img]="ArrowRight" [size]="16"></lucide-icon></button></div>
          }
          @case (2) {
            <div class="hero"><lucide-icon [img]="Bot" [size]="30" aria-hidden="true"></lucide-icon></div>
            <h2>¿Quién responde?</h2>
            <p class="muted">Elige un agente de IA para que conteste solo, o deja que lo atienda tu equipo desde la Bandeja.</p>
            @if (loadingAgents()) {
              <p class="muted"><lucide-icon [img]="Loader2" [size]="14" class="spin"></lucide-icon> Cargando agentes…</p>
            } @else {
              <label class="label" for="wiz-agent">Agente de IA</label>
              <select id="wiz-agent" class="select" [(ngModel)]="agentId">
                <option value="">Mi equipo (sin agente de IA)</option>
                @for (a of agents(); track a._id) { <option [value]="a._id">{{ a.name }}</option> }
              </select>
            }
            <div class="actions">
              <button class="btn btn-ghost" (click)="step.set(1)">Atrás</button>
              <button class="btn btn-primary" [disabled]="saving()" (click)="saveAgent()">{{ saving() ? 'Guardando…' : 'Continuar' }}</button>
            </div>
          }
          @case (3) {
            <div class="hero" [class.ok]="received()">
              <lucide-icon [img]="received() ? CheckCircle2 : MessageCircle" [size]="30" aria-hidden="true"></lucide-icon>
            </div>
            @if (received()) {
              <h2>¡Llegó el primer mensaje!</h2>
              <p class="muted" role="status">{{ contactName() ? 'De ' + contactName() + '. ' : '' }}Todo funciona: los mensajes de {{ channelName() }} ya entran a Maya.</p>
              <div class="actions">
                <button class="btn btn-ghost" (click)="close()">Cerrar</button>
                <a class="btn btn-primary" [routerLink]="['/inbox']" [queryParams]="{ c: conversationId() }" (click)="close()">Abrir en la Bandeja</a>
              </div>
            } @else {
              <h2>Pruébalo</h2>
              <p class="muted">Desde otro perfil (no desde {{ accountLabel() }}), envía un mensaje a tu cuenta de {{ channelName() }}. Lo detectamos al instante.</p>
              <p class="waiting" role="status"><lucide-icon [img]="Loader2" [size]="14" class="spin"></lucide-icon> Esperando el primer mensaje…</p>
              <div class="actions">
                <button class="btn btn-ghost" (click)="close()">Lo pruebo después</button>
              </div>
            }
          }
        }
      </div>
    </div>
  `,
  styles: [`
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,0.45); backdrop-filter: blur(3px); display: flex; align-items: center; justify-content: center; z-index: 100; }
    .modal { position: relative; width: calc(100% - 48px); max-width: 480px; padding: 28px 32px; border-radius: var(--radius-lg); background: var(--color-white); box-shadow: var(--shadow-lg); text-align: center; transition: var(--transition-spring); }
    .close { position: absolute; top: 14px; right: 14px; }
    .steps { list-style: none; display: flex; justify-content: center; gap: 10px; padding: 0; margin: 0 0 20px; }
    .steps li { width: 28px; height: 28px; border-radius: var(--radius-pill); display: grid; place-items: center; font-size: 12px; font-weight: 700; background: var(--color-bg-app); color: var(--color-text-muted); border: 1px solid var(--color-border); }
    .steps li.active { background: var(--color-brand); color: var(--color-white); border-color: var(--color-brand); }
    .steps li.done { background: var(--color-success); color: var(--color-white); border-color: var(--color-success); }
    .hero { width: 64px; height: 64px; margin: 0 auto 14px; border-radius: var(--radius-pill); display: grid; place-items: center; background: var(--color-brand-light); color: var(--color-brand); }
    .hero.ok { background: color-mix(in srgb, var(--color-success) 14%, transparent); color: var(--color-success-text); }
    h2 { font-family: var(--font-heading); font-size: 19px; margin: 0 0 8px; }
    .muted { color: var(--color-text-muted); font-size: 14px; line-height: 1.5; margin: 0 0 16px; }
    .label { display: block; text-align: left; font-size: 13px; font-weight: 600; margin-bottom: 6px; }
    .select { width: 100%; }
    .waiting { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; color: var(--color-text-main); background: var(--color-bg-app); padding: 8px 14px; border-radius: var(--radius-pill); }
    .actions { display: flex; justify-content: center; gap: 10px; margin-top: 22px; flex-wrap: wrap; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .spin { animation: spin 1s linear infinite; display: inline-block; }
    @media (max-width: 480px) { .modal { padding: 24px 20px; } .actions .btn { flex: 1; justify-content: center; } }
  `],
})
export class ChannelConnectWizardComponent implements OnInit {
  private api = inject(AccountsApiService);
  private http = inject(HttpClient);
  private toast = inject(ToastService);
  private destroyRef = inject(DestroyRef);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  // El foco entra al diálogo al abrirlo (teclado y lectores de pantalla).
  private readonly focusOnOpen = afterNextRender(() =>
    this.host.nativeElement.querySelector<HTMLElement>('[role=dialog] .btn-primary, [role=dialog] button')?.focus(),
  );

  channel = input.required<ChannelKey>();
  accountId = input.required<string>();
  accountLabel = input<string>('');
  closed = output<void>();

  readonly CheckCircle2 = CheckCircle2;
  readonly Bot = Bot;
  readonly MessageCircle = MessageCircle;
  readonly X = X;
  readonly Loader2 = Loader2;
  readonly ArrowRight = ArrowRight;

  step = signal(1);
  agents = signal<AgentLite[]>([]);
  loadingAgents = signal(true);
  saving = signal(false);
  received = signal(false);
  conversationId = signal<string | null>(null);
  contactName = signal<string | null>(null);
  agentId = '';
  channelName = computed(() => NAME[this.channel()]);

  private readonly since = new Date().toISOString();
  private timer?: ReturnType<typeof setInterval>;

  ngOnInit() {
    this.http.get<AgentLite[]>(`${environment.apiUrl}/ai-agents`).subscribe({
      next: (list) => {
        this.agents.set(list);
        const field = FIELD[this.channel()];
        const current = list.find((a) => ((a[field] as string[] | undefined) ?? []).includes(this.accountId()));
        this.agentId = current?._id ?? '';
        this.loadingAgents.set(false);
      },
      error: () => this.loadingAgents.set(false),
    });
    this.timer = setInterval(() => this.poll(), POLL_MS);
    this.destroyRef.onDestroy(() => clearInterval(this.timer));
  }

  @HostListener('document:keydown.escape')
  close() {
    clearInterval(this.timer);
    this.closed.emit();
  }

  saveAgent() {
    const agent = this.agents().find((a) => a._id === this.agentId);
    if (!agent) { this.step.set(3); return; }
    const field = FIELD[this.channel()];
    const ids = new Set([...((agent[field] as string[] | undefined) ?? []), this.accountId()]);
    this.saving.set(true);
    this.http.patch(`${environment.apiUrl}/ai-agents/${agent._id}`, { [field]: [...ids] }).subscribe({
      next: () => { this.saving.set(false); this.toast.success(`${agent.name} responderá en ${this.channelName()}`); this.step.set(3); },
      error: (err: { error?: { message?: string } }) => { this.saving.set(false); this.toast.error(err.error?.message || 'No se pudo asignar el agente'); },
    });
  }

  private poll() {
    if (this.received()) return;
    this.api.getFirstMessage(this.channel(), this.accountId(), this.since).subscribe({
      next: (r) => {
        if (!r.received) return;
        this.received.set(true);
        this.conversationId.set(r.conversationId ?? null);
        this.contactName.set(r.contactName ?? null);
        clearInterval(this.timer);
      },
      error: () => undefined,
    });
  }
}
