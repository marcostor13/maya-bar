import { Component, inject, signal, OnInit, HostListener } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  LucideAngularModule, CheckCircle2, Save, WifiOff, Trash2, Pencil, Facebook, Link,
  Activity, AlertTriangle, Loader2, Info, PanelsTopLeft, TrendingUp, Moon,
} from 'lucide-angular';
import { ChannelAwayModalComponent } from './channel-away-modal';
import { MsProfileFormComponent } from './ms-profile-form';
import { ToastService } from '../../shared/toast';
import { ConfirmService } from '../../shared/confirm';
import { AccountsApiService } from '../../core/api/accounts-api.service';
import { ChannelHealthBadgeComponent } from '../../shared/channel-health-badge';
import { ChannelConnectWizardComponent } from '../../shared/channel-connect-wizard';
import { MsPagePickerComponent } from './ms-page-picker';
import { MsAccount, MsStatus } from '../../shared/models/accounts.model';
import { DialogFocusDirective } from '../../shared/dialog-focus';

/**
 * Páginas de Facebook (Messenger) de la empresa (HU116, HU118). Se conectan con
 * Facebook Login y el usuario elige qué Páginas entran a Maya.
 */
@Component({
  selector: 'app-messenger-settings',
  standalone: true,
  imports: [DialogFocusDirective, FormsModule, LucideAngularModule, ChannelHealthBadgeComponent, ChannelConnectWizardComponent, MsPagePickerComponent, MsProfileFormComponent, ChannelAwayModalComponent],
  template: `
    <div class="section-card">
      <div class="section-header">
        <div class="section-icon" style="background: var(--color-messenger-light);">
          <lucide-icon [img]="Facebook" [size]="22" style="color: var(--color-messenger);"></lucide-icon>
        </div>
        <div class="section-head-text">
          <h2 class="section-title">Messenger</h2>
          <p class="section-desc">Atiende los mensajes de tus Páginas de Facebook desde la Bandeja, con tu equipo o un agente de IA.</p>
        </div>
        <button class="btn btn-primary" [disabled]="connectingMs()" (click)="connectMessenger()">
          @if (connectingMs()) { <lucide-icon [img]="Loader2" [size]="16" class="spin"></lucide-icon> Redirigiendo… }
          @else { <lucide-icon [img]="Facebook" [size]="16"></lucide-icon> {{ msAccounts().length ? 'Añadir otra Página' : 'Conectar con Facebook' }} }
        </button>
      </div>

      <p class="hint">
        <lucide-icon [img]="Info" [size]="14" aria-hidden="true"></lucide-icon>
        Inicia sesión con un usuario que administre la Página. Después eliges qué Páginas conectar: solo esas recibirán mensajes en Maya.
      </p>

      @if (msAccountsLoading()) {
        <div class="loading-row"><lucide-icon [img]="Loader2" [size]="20" class="spin"></lucide-icon> Cargando Páginas…</div>
      } @else if (msAccounts().length === 0) {
        <div class="empty-accounts">
          <lucide-icon [img]="Facebook" [size]="28" [strokeWidth]="1.5" style="color: var(--color-text-muted);"></lucide-icon>
          <p>Aún no conectaste ninguna Página de Facebook.</p>
        </div>
      } @else {
        <div class="acc-list">
          @for (acc of msAccounts(); track acc._id) {
            <div class="acc-card" [class.inactive]="!acc.active">
              <div class="acc-card-head">
                <div class="acc-id">
                  <span class="account-label">
                    {{ acc.label }}
                    <!-- El token de Página no vence: sin tokenExpiresAt, solo Reconectar o Funcionando. -->
                    <app-channel-health-badge [health]="acc.health" [hasToken]="acc.hasToken" [lastError]="acc.lastError" />
                  </span>
                  <span class="account-sub">{{ acc.username ? '@' + acc.username : (acc.pageName || 'Página de Facebook') }}</span>
                </div>
                <div class="acc-card-actions">
                  <button class="btn btn-sm btn-ghost btn-icon" (click)="checkMsStatus(acc)" title="Comprobar conexión" aria-label="Comprobar conexión">
                    <lucide-icon [img]="Activity" [size]="14"></lucide-icon>
                  </button>
                  <button class="btn btn-sm btn-ghost btn-icon" (click)="subscribeMsWebhook(acc)" title="Reactivar la recepción de mensajes" aria-label="Reactivar la recepción de mensajes">
                    <lucide-icon [img]="Link" [size]="14"></lucide-icon>
                  </button>
                  <button class="btn btn-sm btn-ghost btn-icon" (click)="profileFor.set({ id: acc._id, name: acc.pageName || acc.label })" title="Saludo y menú" aria-label="Saludo y menú">
                    <lucide-icon [img]="PanelsTopLeft" [size]="14"></lucide-icon>
                  </button>
                  <button class="btn btn-sm btn-ghost btn-icon" (click)="awayFor.set(acc._id)" title="Fuera de horario" aria-label="Fuera de horario">
                    <lucide-icon [img]="Moon" [size]="14"></lucide-icon>
                  </button>
                  <button class="btn btn-sm btn-ghost btn-icon" (click)="editName(acc)" title="Cambiar nombre" aria-label="Cambiar nombre">
                    <lucide-icon [img]="Pencil" [size]="14"></lucide-icon>
                  </button>
                  <button class="btn btn-sm btn-ghost btn-icon" (click)="deleteMsAccount(acc)" title="Eliminar" aria-label="Eliminar">
                    <lucide-icon [img]="Trash2" [size]="14" style="color: var(--color-error-text);"></lucide-icon>
                  </button>
                </div>
              </div>

              @if (acc.health === 'needs_reconnect') {
                <div class="acc-alert" role="alert">
                  <lucide-icon [img]="AlertTriangle" [size]="16" aria-hidden="true"></lucide-icon>
                  <div class="acc-alert-text">
                    <strong>Esta Página perdió el acceso.</strong>
                    No recibirás ni enviarás mensajes por ella hasta reconectarla.
                    @if (acc.lastError) { <span class="acc-alert-detail">{{ acc.lastError }}</span> }
                  </div>
                  <button class="btn btn-sm btn-primary" [disabled]="connectingMs()" (click)="connectMessenger()">Reconectar</button>
                </div>
              }

              @if (msStatusMap()[acc._id]; as st) {
                <div class="acc-status" [class.ok]="st.connected" role="status">
                  <lucide-icon [img]="st.connected ? CheckCircle2 : WifiOff" [size]="13"></lucide-icon>
                  {{ st.connected ? 'Conexión correcta' : 'Sin conexión' }}{{ st.name ? ' · ' + st.name : '' }}{{ st.error ? ' · ' + st.error : '' }}
                </div>
              }

              <!-- Conversiones a Meta Ads (HU121) -->
              <div class="meta-conv">
                <div class="meta-conv-head">
                  <lucide-icon [img]="TrendingUp" [size]="15" aria-hidden="true"></lucide-icon>
                  <label class="meta-conv-label" [for]="'ms-conv-' + acc._id">Enviar conversiones a Meta Ads</label>
                  <input type="checkbox" role="switch" class="meta-conv-switch" [id]="'ms-conv-' + acc._id"
                    [checked]="!!acc.metaConversions?.enabled" [disabled]="convLoading() === acc._id"
                    (change)="toggleConversions(acc, $any($event.target))" />
                </div>
                <p class="meta-conv-desc">Avisa a Meta cuando llega un chat desde un anuncio a esta Página, cuando se califica y cuando se gana la venta, para optimizar tus campañas de Messenger.</p>
                @if (acc.metaConversions?.enabled) {
                  <p class="meta-conv-desc" role="status">Enviados: {{ acc.metaConversions!.sent || 0 }}</p>
                }
                @if (acc.metaConversions?.lastError) {
                  <div class="meta-conv-error" role="alert">
                    <lucide-icon [img]="AlertTriangle" [size]="13" aria-hidden="true"></lucide-icon>
                    <span>{{ acc.metaConversions!.lastError }}</span>
                  </div>
                }
              </div>
            </div>
          }
        </div>
      }
    </div>

    @if (nameForm(); as f) {
      <div class="overlay" (click)="nameForm.set(null)">
        <div class="name-modal animate-fade-in" role="dialog" aria-modal="true" aria-labelledby="ms-name-title" (click)="$event.stopPropagation()" appDialogFocus (dialogEscape)="nameForm.set(null)">
          <h3 id="ms-name-title">Nombre de la Página en Maya</h3>
          <input class="input" [(ngModel)]="f.label" placeholder="Ej: Página de la tienda" aria-label="Nombre de la Página" />
          <div class="modal-actions">
            <button class="btn btn-ghost" (click)="nameForm.set(null)">Cancelar</button>
            <button class="btn btn-primary" [disabled]="savingName()" (click)="saveName()">
              <lucide-icon [img]="Save" [size]="16"></lucide-icon> {{ savingName() ? 'Guardando…' : 'Guardar' }}
            </button>
          </div>
        </div>
      </div>
    }

    @if (pickerId(); as id) {
      <app-ms-page-picker [pendingId]="id" (connected)="onPagesConnected($event)" (closed)="pickerId.set(null)" />
    }

    @if (profileFor(); as p) {
      <app-ms-profile-form [accountId]="p.id" [pageName]="p.name" (closed)="profileFor.set(null)" />
    }

    @if (awayFor(); as aid) {
      <app-channel-away-modal channel="messenger" [accountId]="aid" (closed)="awayFor.set(null)" />
    }

    @if (wizard(); as w) {
      <app-channel-connect-wizard channel="messenger" [accountId]="w.id" [accountLabel]="w.label" (closed)="wizard.set(null)" />
    }
  `,
  styles: [`
    :host { display: block; }
    .section-card { background: var(--color-white); border: 1px solid var(--color-border); border-radius: var(--radius-lg); padding: 28px 32px; margin-bottom: 24px; }
    .section-header { display: flex; align-items: center; gap: 16px; margin-bottom: 16px; flex-wrap: wrap; }
    .section-head-text { flex: 1; min-width: 220px; }
    .section-icon { width: 44px; height: 44px; border-radius: var(--radius-lg); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .section-title { font-family: var(--font-heading); font-size: 17px; font-weight: 700; margin: 0 0 2px; }
    .section-desc { font-size: 13px; color: var(--color-text-muted); margin: 0; }
    .hint { display: flex; align-items: flex-start; gap: 8px; font-size: 13px; color: var(--color-text-muted); background: var(--color-bg-light); border-radius: var(--radius-lg); padding: 10px 14px; margin: 0 0 20px; line-height: 1.45; }
    .hint lucide-icon { flex-shrink: 0; margin-top: 2px; }
    .loading-row { display: flex; align-items: center; gap: 10px; color: var(--color-text-muted); font-size: 14px; padding: 12px 0; }
    .empty-accounts { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 24px; color: var(--color-text-muted); font-size: 14px; }
    .acc-list { display: flex; flex-direction: column; gap: 14px; }
    .acc-card { border: 1px solid var(--color-border); border-radius: var(--radius-lg); padding: 18px 20px; }
    .acc-card.inactive { opacity: .75; }
    .meta-conv { margin-top: 14px; padding: 14px 16px; background: var(--color-bg-app); border-radius: var(--radius-lg); }
    .meta-conv-head { display: flex; align-items: center; gap: 8px; color: var(--color-text-main); }
    .meta-conv-label { flex: 1; font-size: 13px; font-weight: 600; cursor: pointer; }
    .meta-conv-switch { appearance: none; width: 40px; height: 24px; border-radius: var(--radius-pill); background: var(--color-border); position: relative; cursor: pointer; transition: background .2s; flex-shrink: 0; margin: 0; }
    .meta-conv-switch::after { content: ''; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: var(--color-white); transition: transform .2s; }
    .meta-conv-switch:checked { background: var(--color-brand); }
    .meta-conv-switch:checked::after { transform: translateX(16px); }
    .meta-conv-switch:focus-visible { outline: 2px solid var(--color-brand); outline-offset: 2px; }
    .meta-conv-switch:disabled { opacity: .5; cursor: wait; }
    .meta-conv-desc { margin: 6px 0 0; font-size: 12px; color: var(--color-text-muted); }
    .meta-conv-error { margin-top: 8px; display: flex; align-items: flex-start; gap: 6px; font-size: 12px; color: var(--color-error-text); }
    .acc-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
    .acc-id { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
    .account-label { display: inline-flex; align-items: center; gap: 8px; flex-wrap: wrap; font-weight: 700; font-size: 15px; color: var(--color-text-main); }
    .account-sub { font-size: 12px; color: var(--color-text-muted); }
    .acc-card-actions { display: flex; gap: 2px; flex-shrink: 0; }
    .acc-status { display: inline-flex; align-items: center; gap: 6px; margin-top: 12px; font-size: 12px; font-weight: 600; color: var(--color-error-text); }
    .acc-status.ok { color: var(--color-success-text); }
    .acc-alert { display: flex; align-items: flex-start; gap: 10px; margin-top: 14px; padding: 12px 14px; border-radius: var(--radius-lg); background: color-mix(in srgb, var(--color-error) 8%, transparent); color: var(--color-error-text); font-size: 13px; }
    .acc-alert-text { flex: 1; color: var(--color-text-main); line-height: 1.45; }
    .acc-alert-detail { display: block; margin-top: 4px; font-size: 12px; color: var(--color-text-muted); word-break: break-word; }
    .acc-alert .btn { flex-shrink: 0; }
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,0.45); backdrop-filter: blur(3px); display: flex; align-items: center; justify-content: center; z-index: 100; }
    .name-modal { width: calc(100% - 48px); max-width: 420px; padding: 28px 32px; background: var(--color-white); border-radius: var(--radius-lg); box-shadow: var(--shadow-lg); transition: var(--transition-spring); }
    .name-modal h3 { font-family: var(--font-heading); font-size: 17px; margin: 0 0 14px; }
    .name-modal .input { width: 100%; box-sizing: border-box; }
    .modal-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .spin { animation: spin 1s linear infinite; display: inline-block; }
    @media (max-width: 768px) {
      .section-card { padding: 20px; }
      .section-header > .btn { width: 100%; justify-content: center; }
      .acc-card { padding: 14px 16px; }
      .acc-card-head { flex-wrap: wrap; }
      .acc-card-actions { flex-wrap: wrap; justify-content: flex-start; }
    }
    @media (max-width: 480px) { .section-card { padding: 16px; margin-bottom: 16px; } }
  `],
})
export class MessengerSettingsComponent implements OnInit {
  private api = inject(AccountsApiService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);

  readonly CheckCircle2 = CheckCircle2;
  readonly Save = Save;
  readonly WifiOff = WifiOff;
  readonly Trash2 = Trash2;
  readonly Pencil = Pencil;
  readonly Facebook = Facebook;
  readonly Link = Link;
  readonly Activity = Activity;
  readonly AlertTriangle = AlertTriangle;
  readonly Loader2 = Loader2;
  readonly Info = Info;
  readonly PanelsTopLeft = PanelsTopLeft;
  readonly Moon = Moon;
  awayFor = signal<string | null>(null);
  readonly TrendingUp = TrendingUp;
  convLoading = signal('');

  /** Activa o desactiva el envío de conversiones de esta Página a Meta Ads (HU121). */
  toggleConversions(a: MsAccount, input: HTMLInputElement) {
    const enabled = input.checked;
    this.convLoading.set(a._id);
    this.api.setMsMetaConversions(a._id, enabled).subscribe({
      next: (metaConversions) => {
        this.msAccounts.update((list) => list.map((x) => (x._id === a._id ? { ...x, metaConversions } : x)));
        this.convLoading.set('');
        this.toast.success(enabled ? 'Conversiones a Meta Ads activadas' : 'Conversiones a Meta Ads desactivadas');
      },
      error: (err: { error?: { message?: string } }) => {
        input.checked = !enabled;
        this.convLoading.set('');
        this.toast.error(err.error?.message || 'No se pudo cambiar el envío de conversiones a Meta');
      },
    });
  }

  msAccounts = signal<MsAccount[]>([]);
  msAccountsLoading = signal(false);
  connectingMs = signal(false);
  msStatusMap = signal<Record<string, MsStatus>>({});
  nameForm = signal<{ id: string; label: string } | null>(null);
  savingName = signal(false);
  pickerId = signal<string | null>(null);
  wizard = signal<{ id: string; label: string } | null>(null);
  profileFor = signal<{ id: string; name?: string } | null>(null);

  ngOnInit() {
    this.loadMsAccounts();
    this.handleMsOAuthReturn();
  }

  @HostListener('document:keydown.escape')
  onEsc() { this.nameForm.set(null); }

  /** Vuelta del callback OAuth (ver messenger-oauth-callback.controller.ts). */
  private handleMsOAuthReturn() {
    const params = new URLSearchParams(window.location.search);
    const result = params.get('ms_oauth');
    if (!result) return;
    const pending = params.get('pending');
    const reason = params.get('reason');
    for (const k of ['ms_oauth', 'connected', 'reason', 'pending']) params.delete(k);
    const query = params.toString();
    history.replaceState(null, '', window.location.pathname + (query ? `?${query}` : ''));

    if (result === 'select' && pending) this.pickerId.set(pending);
    else if (result === 'success') { this.toast.success('Página de Facebook conectada'); this.loadMsAccounts(); }
    else this.toast.error(reason || 'No se pudo conectar la Página de Facebook');
  }

  onPagesConnected(accounts: MsAccount[]) {
    this.pickerId.set(null);
    this.loadMsAccounts();
    const first = accounts[0];
    if (first) this.wizard.set({ id: first._id, label: first.pageName || first.label });
  }

  loadMsAccounts() {
    this.msAccountsLoading.set(true);
    this.api.getMsAccounts().subscribe({
      next: (a) => { this.msAccounts.set(a); this.msAccountsLoading.set(false); },
      error: () => this.msAccountsLoading.set(false),
    });
  }

  editName(a: MsAccount) { this.nameForm.set({ id: a._id, label: a.label }); }

  saveName() {
    const f = this.nameForm();
    if (!f) return;
    if (!f.label.trim()) { this.toast.error('El nombre es obligatorio'); return; }
    this.savingName.set(true);
    this.api.updateMsAccount(f.id, { label: f.label.trim() } as never).subscribe({
      next: () => { this.toast.success('Nombre guardado'); this.savingName.set(false); this.nameForm.set(null); this.loadMsAccounts(); },
      error: (err: { error?: { message?: string } }) => { this.toast.error(err.error?.message || 'Error al guardar'); this.savingName.set(false); },
    });
  }

  async deleteMsAccount(a: MsAccount) {
    const ok = await this.confirm.confirm({
      title: 'Eliminar Página',
      message: `¿Eliminar la Página de Facebook "${a.label}"? Maya dejará de recibir y enviar mensajes por ella y se quitará su suscripción en Meta. Las conversaciones se conservan en la Bandeja.`,
      confirmText: 'Eliminar', danger: true,
    });
    if (!ok) return;
    this.api.deleteMsAccount(a._id).subscribe({
      next: () => { this.toast.success('Página eliminada'); this.loadMsAccounts(); },
      error: (err: { error?: { message?: string } }) => this.toast.error(err.error?.message || 'Error al eliminar'),
    });
  }

  checkMsStatus(a: MsAccount) {
    this.api.getMsStatus(a._id).subscribe({
      next: (s) => this.msStatusMap.update(m => ({ ...m, [a._id]: s })),
      error: (err: { error?: { message?: string } }) => this.msStatusMap.update(m => ({ ...m, [a._id]: { connected: false, error: err.error?.message || 'Error' } })),
    });
  }

  connectMessenger() {
    this.connectingMs.set(true);
    this.api.startMsOauth().subscribe({
      next: (r) => { window.location.href = r.url; },
      error: (err: { error?: { message?: string } }) => {
        this.toast.error(err.error?.message || 'No se pudo iniciar la conexión con Facebook');
        this.connectingMs.set(false);
      },
    });
  }

  subscribeMsWebhook(a: MsAccount) {
    this.api.subscribeMsWebhook(a._id).subscribe({
      next: (r) => r.success ? this.toast.success('Recepción de mensajes activa') : this.toast.error(r.message),
      error: (err: { error?: { message?: string } }) => this.toast.error(err.error?.message || 'No se pudo reactivar la recepción'),
    });
  }
}
