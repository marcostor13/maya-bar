import { ChangeDetectionStrategy, Component, HostListener, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  LucideAngularModule, CheckCircle2, Clock, AlertTriangle, Circle, RefreshCw, ExternalLink, KeyRound, Eye, X, ChevronDown, ChevronUp,
} from 'lucide-angular';
import { AccountsApiService } from '../../core/api/accounts-api.service';
import { ToastService } from '../../shared/toast';
import type { WaAccount } from '../../shared/models/accounts.model';
import { DialogFocusDirective } from '../../shared/dialog-focus';

type StepState = 'ok' | 'wait' | 'warn' | 'bad' | 'todo';

interface SetupStep {
  key: string;
  title: string;
  detail: string;
  state: StepState;
  action?: { label: string; run?: () => void; href?: string };
}

const LIMITS: Record<string, string> = {
  TIER_50: 'hasta 50 contactos nuevos al día',
  TIER_250: 'hasta 250 contactos nuevos al día',
  TIER_1K: 'hasta 1.000 contactos nuevos al día',
  TIER_10K: 'hasta 10.000 contactos nuevos al día',
  TIER_100K: 'hasta 100.000 contactos nuevos al día',
  TIER_UNLIMITED: 'sin límite de contactos nuevos',
};

/**
 * Puesta en marcha de un número de WhatsApp (HU125): registro, webhook,
 * revisión de Meta, nombre, pago, calidad y primer mensaje, cada uno con su
 * acción. Emite la cuenta actualizada tras cada acción.
 */
@Component({
  selector: 'app-wa-setup-checklist',
  standalone: true,
  imports: [DialogFocusDirective, LucideAngularModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="setup" aria-label="Puesta en marcha del número">
      <div class="setup-head">
        <button type="button" class="setup-toggle" (click)="open.set(!open())" [attr.aria-expanded]="isOpen()">
          <span class="setup-title">Puesta en marcha</span>
          <span class="badge" [class.badge-success]="allOk()" [class.badge-warning]="!allOk()">{{ doneCount() }}/{{ steps().length }}</span>
          <lucide-icon [img]="isOpen() ? ChevronUp : ChevronDown" [size]="14" aria-hidden="true"></lucide-icon>
        </button>
        <button type="button" class="btn btn-ghost btn-sm" (click)="refresh()" [disabled]="busy() !== ''">
          <lucide-icon [img]="RefreshCw" [size]="13" [class.spin]="busy() === 'status'"></lucide-icon>
          Actualizar estado
        </button>
      </div>

      @if (isOpen()) {
        <ul class="steps">
          @for (s of steps(); track s.key) {
            <li class="step" [attr.data-state]="s.state">
              <lucide-icon class="ico" [img]="iconFor(s.state)" [size]="16" aria-hidden="true"></lucide-icon>
              <div class="txt">
                <span class="t">{{ s.title }}</span>
                <span class="d">{{ s.detail }}</span>
              </div>
              @if (s.action) {
                @if (s.action.href) {
                  <a class="btn btn-secondary btn-sm" [href]="s.action.href" target="_blank" rel="noopener">
                    {{ s.action.label }} <lucide-icon [img]="ExternalLink" [size]="12"></lucide-icon>
                  </a>
                } @else {
                  <button type="button" class="btn btn-secondary btn-sm" (click)="s.action.run?.()" [disabled]="busy() !== ''">{{ s.action.label }}</button>
                }
              }
            </li>
          }
        </ul>
        @if (account().metaStatus?.error) {
          <p class="note">Meta no devolvió todo el estado: {{ account().metaStatus?.error }}</p>
        }
        @if (account().setup) {
          <div class="pin-row">
            <lucide-icon [img]="KeyRound" [size]="13" aria-hidden="true"></lucide-icon>
            <span>PIN de verificación en dos pasos:</span>
            @if (pin()) { <code>{{ pin() }}</code> } @else { <code>••••••</code> }
            <button type="button" class="btn btn-ghost btn-sm" (click)="showPin()" [disabled]="busy() !== ''">
              <lucide-icon [img]="Eye" [size]="13"></lucide-icon> Ver
            </button>
          </div>
        }
      }
    </section>

    @if (pinOpen()) {
      <div class="overlay" (click)="pinOpen.set(false)">
        <div class="modal card animate-fade-in" role="dialog" aria-modal="true" aria-labelledby="pin-title" (click)="$event.stopPropagation()" appDialogFocus (dialogEscape)="pinOpen.set(false)">
          <button type="button" class="btn btn-ghost btn-icon btn-sm close" (click)="pinOpen.set(false)" aria-label="Cerrar">
            <lucide-icon [img]="X" [size]="16"></lucide-icon>
          </button>
          <h3 id="pin-title">PIN de verificación en dos pasos</h3>
          <p class="muted">Tu número ya tenía un PIN de 6 dígitos. Lo ves o lo cambias en WhatsApp Manager → Números de teléfono → Verificación en dos pasos.</p>
          <label class="field">
            <span>PIN</span>
            <input class="input" name="pin" [(ngModel)]="pinValue" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000" />
          </label>
          <div class="actions">
            <button type="button" class="btn btn-ghost" (click)="pinOpen.set(false)">Cancelar</button>
            <button type="button" class="btn btn-primary" (click)="submitPin()" [disabled]="busy() !== ''">Registrar número</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .setup { margin-top: 14px; border: 1px solid var(--color-border); border-radius: var(--radius-lg); padding: 12px 14px; background: var(--color-bg-light); }
    .setup-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
    .setup-toggle { display: inline-flex; align-items: center; gap: 8px; background: none; border: 0; padding: 4px 0; cursor: pointer; color: var(--color-text-main); font: inherit; }
    .setup-title { font-weight: 600; font-size: 13px; }
    .steps { list-style: none; margin: 10px 0 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
    .step { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: var(--radius-md, 12px); background: var(--color-white); }
    .step .ico { flex-shrink: 0; }
    .step[data-state="ok"] .ico { color: var(--color-success-text); }
    .step[data-state="wait"] .ico { color: var(--color-info-text); }
    .step[data-state="warn"] .ico { color: var(--color-warning-text); }
    .step[data-state="bad"] .ico { color: var(--color-error-text); }
    .step[data-state="todo"] .ico { color: var(--color-text-muted); }
    .txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
    .t { font-size: 13px; font-weight: 600; color: var(--color-text-main); }
    .d { font-size: 12px; color: var(--color-text-muted); }
    .note { margin: 8px 0 0; font-size: 11px; color: var(--color-text-muted); }
    .pin-row { margin-top: 10px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 12px; color: var(--color-text-muted); }
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,0.45); backdrop-filter: blur(3px); display: flex; align-items: center; justify-content: center; z-index: 100; }
    .modal { position: relative; width: calc(100% - 48px); max-width: 420px; padding: 28px 32px; }
    .modal h3 { margin: 0 0 8px; font-family: var(--font-heading); }
    .close { position: absolute; top: 12px; right: 12px; }
    .muted { color: var(--color-text-muted); font-size: 13px; }
    .field { display: flex; flex-direction: column; gap: 6px; margin-top: 14px; font-size: 13px; font-weight: 600; }
    .actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 20px; }
    @media (max-width: 600px) { .step { flex-wrap: wrap; } .modal { padding: 24px 20px; } }
  `],
})
export class WaSetupChecklistComponent {
  private api = inject(AccountsApiService);
  private toast = inject(ToastService);

  account = input.required<WaAccount>();
  /** La cuenta actualizada tras reintentar o leer el estado. */
  changed = output<WaAccount>();

  open = signal<boolean | null>(null);
  busy = signal<'' | 'status' | 'retry' | 'pin'>('');
  pin = signal('');
  pinOpen = signal(false);
  pinValue = '';

  readonly CheckCircle2 = CheckCircle2; readonly Clock = Clock; readonly AlertTriangle = AlertTriangle;
  readonly Circle = Circle; readonly RefreshCw = RefreshCw; readonly ExternalLink = ExternalLink;
  readonly KeyRound = KeyRound; readonly Eye = Eye; readonly X = X;
  readonly ChevronDown = ChevronDown; readonly ChevronUp = ChevronUp;

  private managerUrl = computed(() => {
    const waba = this.account().waBusinessAccountId;
    return `https://business.facebook.com/wa/manage/home/${waba ? `?waba_id=${waba}` : ''}`;
  });

  steps = computed<SetupStep[]>(() => {
    const a = this.account();
    const st = a.metaStatus ?? {};
    const out: SetupStep[] = [];

    if (a.setup) {
      out.push(a.setup.webhook
        ? { key: 'webhook', title: 'Recibe mensajes', detail: 'Maya está suscrita a los mensajes de este número.', state: 'ok' }
        : { key: 'webhook', title: 'No recibe mensajes', detail: a.setup.webhookError || 'Meta no aceptó la suscripción.', state: 'bad', action: { label: 'Reintentar', run: () => this.retry() } });
      out.push(a.setup.registered
        ? { key: 'register', title: 'Número registrado', detail: 'Listo para enviar y recibir por la API oficial.', state: 'ok' }
        : a.setup.needsPin
          ? { key: 'register', title: 'Falta el PIN del número', detail: a.setup.registerError || 'Escribe el PIN de verificación en dos pasos.', state: 'bad', action: { label: 'Escribir PIN', run: () => this.askPin() } }
          : { key: 'register', title: 'Número sin registrar', detail: a.setup.registerError || 'Meta no registró el número.', state: 'bad', action: { label: 'Reintentar', run: () => this.retry() } });
    }

    const review = st.accountReview;
    out.push(review === 'APPROVED'
      ? { key: 'review', title: 'Empresa aprobada por Meta', detail: 'Pasó la revisión de la política de WhatsApp Business.', state: 'ok' }
      : review === 'REJECTED'
        ? { key: 'review', title: 'Meta rechazó la empresa', detail: 'Revisa el motivo y apela en WhatsApp Manager.', state: 'bad', action: { label: 'Abrir', href: this.managerUrl() } }
        : review
          ? { key: 'review', title: 'Meta está revisando tu empresa', detail: 'Puede tardar hasta 24 h. Mientras tanto ya puedes recibir y responder chats.', state: 'wait' }
          : { key: 'review', title: 'Revisión de Meta', detail: 'Sin dato todavía: pulsa «Actualizar estado».', state: 'todo' });

    const name = st.nameStatus;
    out.push(name === 'APPROVED' || name === 'AVAILABLE_WITHOUT_REVIEW'
      ? { key: 'name', title: 'Nombre visible aprobado', detail: `Tus clientes ven «${st.requestedName || a.label}».`, state: 'ok' }
      : name === 'DECLINED' || name === 'REJECTED'
        ? { key: 'name', title: 'Meta rechazó el nombre visible', detail: st.nameRejection ? `Motivo: ${st.nameRejection}. Cámbialo en WhatsApp Manager.` : 'Cámbialo en WhatsApp Manager.', state: 'bad', action: { label: 'Abrir', href: this.managerUrl() } }
        : name
          ? { key: 'name', title: 'Nombre visible en revisión', detail: 'Mientras tanto los clientes ven tu número.', state: 'wait' }
          : { key: 'name', title: 'Nombre visible', detail: 'Sin dato todavía.', state: 'todo' });

    out.push(st.paymentMethod
      ? { key: 'payment', title: 'Método de pago agregado', detail: 'Puedes enviar plantillas y campañas.', state: 'ok' }
      : { key: 'payment', title: 'Agrega un método de pago', detail: 'Lo pide Meta para enviar plantillas y campañas. Responder chats no lo necesita.', state: st.paymentMethod === false ? 'warn' : 'todo', action: { label: 'Agregar en WhatsApp Manager', href: this.managerUrl() } });

    if (st.quality || st.messagingLimit) {
      const limit = st.messagingLimit ? LIMITS[st.messagingLimit] ?? st.messagingLimit : '';
      const q = st.quality;
      out.push({
        key: 'quality',
        title: q === 'RED' ? 'Calidad baja' : q === 'YELLOW' ? 'Calidad media' : 'Calidad buena',
        detail: [q === 'RED' ? 'Muchos clientes bloquean o reportan: revisa tus envíos.' : '', limit ? `Límite: ${limit}.` : ''].filter(Boolean).join(' '),
        state: q === 'RED' ? 'bad' : q === 'YELLOW' ? 'warn' : 'ok',
      });
    }

    const phone = (a.phoneNumber ?? '').replace(/\D/g, '');
    out.push(a.firstInboundAt
      ? { key: 'first', title: 'Primer mensaje recibido', detail: 'El número ya está atendiendo en la Bandeja.', state: 'ok' }
      : { key: 'first', title: 'Haz la prueba', detail: `Escríbele «hola» a ${a.phoneNumber || 'tu número'} desde tu celular y míralo llegar a la Bandeja.`, state: 'todo', ...(phone ? { action: { label: 'Abrir WhatsApp', href: `https://wa.me/${phone}?text=hola` } } : {}) });
    return out;
  });

  doneCount = computed(() => this.steps().filter((s) => s.state === 'ok').length);
  allOk = computed(() => this.doneCount() === this.steps().length);
  /** Abierta mientras falte algo, salvo que el usuario la cierre o abra. */
  isOpen = computed(() => this.open() ?? !this.allOk());

  iconFor(state: StepState) {
    return state === 'ok' ? CheckCircle2 : state === 'wait' ? Clock : state === 'todo' ? Circle : AlertTriangle;
  }

  @HostListener('document:keydown.escape')
  onEsc() { if (this.pinOpen()) this.pinOpen.set(false); }

  refresh() {
    this.busy.set('status');
    this.api.refreshWaMetaStatus(this.account()._id).subscribe({
      next: (acc) => { this.busy.set(''); this.changed.emit(acc); this.toast.success('Estado actualizado'); },
      error: (err: { error?: { message?: string } }) => { this.busy.set(''); this.toast.error(err.error?.message || 'No se pudo leer el estado en Meta'); },
    });
  }

  retry(pin?: string) {
    this.busy.set(pin ? 'pin' : 'retry');
    this.api.retryWaSetup(this.account()._id, pin).subscribe({
      next: (acc) => {
        this.busy.set('');
        this.changed.emit(acc);
        const s = acc.setup;
        if (s?.registered && s.webhook) { this.pinOpen.set(false); this.toast.success('Número listo'); }
        else if (s?.needsPin) { this.pinOpen.set(true); this.toast.error(s.registerError || 'El PIN no coincide'); }
        else this.toast.error(s?.webhookError || s?.registerError || 'Meta no terminó la puesta en marcha');
      },
      error: (err: { error?: { message?: string | string[] } }) => {
        this.busy.set('');
        const m = err.error?.message;
        this.toast.error((Array.isArray(m) ? m[0] : m) || 'No se pudo reintentar');
      },
    });
  }

  askPin() { this.pinValue = ''; this.pinOpen.set(true); }

  submitPin() {
    const pin = this.pinValue.trim();
    if (!/^\d{6}$/.test(pin)) { this.toast.error('El PIN son 6 dígitos'); return; }
    this.retry(pin);
  }

  showPin() {
    this.busy.set('pin');
    this.api.revealWaPin(this.account()._id).subscribe({
      next: ({ pin }) => {
        this.busy.set('');
        if (!pin) { this.toast.info('Este número se conectó antes de guardar el PIN.'); return; }
        this.pin.set(pin);
        setTimeout(() => this.pin.set(''), 20_000);
      },
      error: (err: { error?: { message?: string } }) => { this.busy.set(''); this.toast.error(err.error?.message || 'No se pudo leer el PIN'); },
    });
  }
}
