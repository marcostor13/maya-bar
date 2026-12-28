import { Component, inject, signal, OnInit, HostListener } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  LucideAngularModule, CheckCircle2, Save, WifiOff, Trash2, Pencil, Instagram, Link,
  RotateCw, Activity, AlertTriangle, Loader2, Info, MessageCircleQuestion, Moon,
} from 'lucide-angular';
import { ChannelAwayModalComponent } from './channel-away-modal';
import { IgIceBreakersComponent } from './ig-ice-breakers';
import { ToastService } from '../../shared/toast';
import { ConfirmService } from '../../shared/confirm';
import { AccountsApiService } from '../../core/api/accounts-api.service';
import { ChannelHealthBadgeComponent } from '../../shared/channel-health-badge';
import { ChannelConnectWizardComponent } from '../../shared/channel-connect-wizard';
import { IgAccount, IgStatus } from '../../shared/models/accounts.model';
import { DialogFocusDirective } from '../../shared/dialog-focus';

/**
 * Cuentas de Instagram de la empresa (HU116, HU118). Solo se conectan con
 * "Conectar con Instagram": nada de tokens a mano ni datos del webhook.
 */
@Component({
  selector: 'app-instagram-settings',
  standalone: true,
  imports: [DialogFocusDirective, FormsModule, LucideAngularModule, DatePipe, ChannelHealthBadgeComponent, ChannelConnectWizardComponent, IgIceBreakersComponent, ChannelAwayModalComponent],
  template: `
    <div class="section-card">
      <div class="section-header">
        <div class="section-icon" style="background: var(--color-instagram-light);">
          <lucide-icon [img]="Instagram" [size]="22" style="color: var(--color-instagram);"></lucide-icon>
        </div>
        <div class="section-head-text">
          <h2 class="section-title">Instagram</h2>
          <p class="section-desc">Atiende los mensajes directos de Instagram desde la Bandeja, con tu equipo o un agente de IA.</p>
        </div>
        <button class="btn btn-primary" [disabled]="connectingIg()" (click)="connectInstagram()">
          @if (connectingIg()) { <lucide-icon [img]="Loader2" [size]="16" class="spin"></lucide-icon> Redirigiendo… }
          @else { <lucide-icon [img]="Instagram" [size]="16"></lucide-icon> {{ igAccounts().length ? 'Conectar otra cuenta' : 'Conectar con Instagram' }} }
        </button>
      </div>

      <p class="hint">
        <lucide-icon [img]="Info" [size]="14" aria-hidden="true"></lucide-icon>
        Necesitas una cuenta de Instagram <strong>profesional</strong> (Empresa o Creador). Inicia sesión con ella en el siguiente paso y acepta los permisos.
      </p>

      @if (igAccountsLoading()) {
        <div class="loading-row"><lucide-icon [img]="Loader2" [size]="20" class="spin"></lucide-icon> Cargando cuentas…</div>
      } @else if (igAccounts().length === 0) {
        <div class="empty-accounts">
          <lucide-icon [img]="Instagram" [size]="28" [strokeWidth]="1.5" style="color: var(--color-text-muted);"></lucide-icon>
          <p>Aún no conectaste ninguna cuenta de Instagram.</p>
        </div>
      } @else {
        <div class="acc-list">
          @for (acc of igAccounts(); track acc._id) {
            <div class="acc-card" [class.inactive]="!acc.active">
              <div class="acc-card-head">
                <div class="acc-id">
                  <span class="account-label">
                    {{ acc.label }}
                    <app-channel-health-badge [health]="acc.health" [hasToken]="acc.hasToken" [tokenExpiresAt]="acc.tokenExpiresAt" [lastError]="acc.lastError" />
                  </span>
                  <span class="account-sub">{{ acc.username ? '@' + acc.username : 'Instagram' }}</span>
                  @if (acc.tokenExpiresAt && acc.health !== 'needs_reconnect') {
                    <span class="account-sub">Acceso renovado automáticamente · vence {{ acc.tokenExpiresAt | date:'d MMM y' }}</span>
                  }
                </div>
                <div class="acc-card-actions">
                  @if (acc.tokenExpiresAt && acc.health !== 'needs_reconnect') {
                    <button class="btn btn-sm btn-ghost btn-icon" (click)="renewIgToken(acc)" title="Renovar acceso ahora" aria-label="Renovar acceso ahora">
                      <lucide-icon [img]="RotateCw" [size]="14"></lucide-icon>
                    </button>
                  }
                  <button class="btn btn-sm btn-ghost btn-icon" (click)="checkIgStatus(acc)" title="Comprobar conexión" aria-label="Comprobar conexión">
                    <lucide-icon [img]="Activity" [size]="14"></lucide-icon>
                  </button>
                  <button class="btn btn-sm btn-ghost btn-icon" (click)="subscribeIgWebhook(acc)" title="Reactivar la recepción de mensajes" aria-label="Reactivar la recepción de mensajes">
                    <lucide-icon [img]="Link" [size]="14"></lucide-icon>
                  </button>
                  <button class="btn btn-sm btn-ghost btn-icon" (click)="iceBreakers.set({ id: acc._id, username: acc.username })" title="Preguntas frecuentes" aria-label="Preguntas frecuentes">
                    <lucide-icon [img]="MessageCircleQuestion" [size]="14"></lucide-icon>
                  </button>
                  <button class="btn btn-sm btn-ghost btn-icon" (click)="awayFor.set(acc._id)" title="Fuera de horario" aria-label="Fuera de horario">
                    <lucide-icon [img]="Moon" [size]="14"></lucide-icon>
                  </button>
                  <button class="btn btn-sm btn-ghost btn-icon" (click)="editName(acc)" title="Cambiar nombre" aria-label="Cambiar nombre">
                    <lucide-icon [img]="Pencil" [size]="14"></lucide-icon>
                  </button>
                  <button class="btn btn-sm btn-ghost btn-icon" (click)="deleteIgAccount(acc)" title="Eliminar" aria-label="Eliminar">
                    <lucide-icon [img]="Trash2" [size]="14" style="color: var(--color-error-text);"></lucide-icon>
                  </button>
                </div>
              </div>

              @if (acc.health === 'needs_reconnect') {
                <div class="acc-alert" role="alert">
                  <lucide-icon [img]="AlertTriangle" [size]="16" aria-hidden="true"></lucide-icon>
                  <div class="acc-alert-text">
                    <strong>Esta cuenta perdió el acceso.</strong>
                    No recibirás ni enviarás mensajes por ella hasta reconectarla.
                    @if (acc.lastError) { <span class="acc-alert-detail">{{ acc.lastError }}</span> }
                  </div>
                  <button class="btn btn-sm btn-primary" [disabled]="connectingIg()" (click)="connectInstagram()">Reconectar</button>
                </div>
              }

              @if (igStatusMap()[acc._id]; as st) {
                <div class="acc-status" [class.ok]="st.connected" role="status">
                  <lucide-icon [img]="st.connected ? CheckCircle2 : WifiOff" [size]="13"></lucide-icon>
                  {{ st.connected ? 'Conexión correcta' : 'Sin conexión' }}{{ st.username ? ' · @' + st.username : '' }}{{ st.error ? ' · ' + st.error : '' }}
                </div>
              }
            </div>
          }
        </div>
      }
    </div>

    @if (nameForm(); as f) {
      <div class="overlay" (click)="nameForm.set(null)">
        <div class="name-modal animate-fade-in" role="dialog" aria-modal="true" aria-labelledby="ig-name-title" (click)="$event.stopPropagation()" appDialogFocus (dialogEscape)="nameForm.set(null)">
          <h3 id="ig-name-title">Nombre de la cuenta</h3>
          <input class="input" [(ngModel)]="f.label" placeholder="Ej: Instagram de la tienda" aria-label="Nombre de la cuenta" />
          <div class="modal-actions">
            <button class="btn btn-ghost" (click)="nameForm.set(null)">Cancelar</button>
            <button class="btn btn-primary" [disabled]="savingName()" (click)="saveName()">
              <lucide-icon [img]="Save" [size]="16"></lucide-icon> {{ savingName() ? 'Guardando…' : 'Guardar' }}
            </button>
          </div>
        </div>
      </div>
    }

    @if (iceBreakers(); as ib) {
      <app-ig-ice-breakers [accountId]="ib.id" [username]="ib.username" (closed)="iceBreakers.set(null)" />
    }

    @if (awayFor(); as aid) {
      <app-channel-away-modal channel="instagram" [accountId]="aid" (closed)="awayFor.set(null)" />
    }

    @if (wizard(); as w) {
      <app-channel-connect-wizard channel="instagram" [accountId]="w.id" [accountLabel]="w.label" (closed)="wizard.set(null)" />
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
export class InstagramSettingsComponent implements OnInit {
  private api = inject(AccountsApiService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);

  readonly CheckCircle2 = CheckCircle2;
  readonly Save = Save;
  readonly WifiOff = WifiOff;
  readonly Trash2 = Trash2;
  readonly Pencil = Pencil;
  readonly Instagram = Instagram;
  readonly Link = Link;
  readonly RotateCw = RotateCw;
  readonly Activity = Activity;
  readonly AlertTriangle = AlertTriangle;
  readonly Loader2 = Loader2;
  readonly Info = Info;
  readonly MessageCircleQuestion = MessageCircleQuestion;
  readonly Moon = Moon;
  awayFor = signal<string | null>(null);

  igAccounts = signal<IgAccount[]>([]);
  igAccountsLoading = signal(false);
  connectingIg = signal(false);
  igStatusMap = signal<Record<string, IgStatus>>({});
  nameForm = signal<{ id: string; label: string } | null>(null);
  savingName = signal(false);
  wizard = signal<{ id: string; label: string } | null>(null);
  iceBreakers = signal<{ id: string; username?: string } | null>(null);

  ngOnInit() {
    this.loadIgAccounts();
    this.handleIgOAuthReturn();
  }

  @HostListener('document:keydown.escape')
  onEsc() { this.nameForm.set(null); }

  /** Vuelta del callback OAuth (ver instagram-oauth-callback.controller.ts). */
  private handleIgOAuthReturn() {
    const params = new URLSearchParams(window.location.search);
    const result = params.get('ig_oauth');
    if (!result) return;
    const pending = params.get('pending');
    const username = params.get('username');
    const accountId = params.get('account');
    const reason = params.get('reason');
    for (const k of ['ig_oauth', 'reason', 'pending', 'username', 'account']) params.delete(k);
    const query = params.toString();
    history.replaceState(null, '', window.location.pathname + (query ? `?${query}` : ''));

    if (result === 'success') {
      this.toast.success('Cuenta de Instagram conectada');
      this.loadIgAccounts(accountId ?? undefined);
    } else if (result === 'conflict' && pending) {
      void this.confirmMove(pending, username);
    } else {
      this.toast.error(reason || 'No se pudo conectar la cuenta de Instagram');
    }
  }

  private async confirmMove(pending: string, username: string | null) {
    const ok = await this.confirm.confirm({
      title: 'Mover a esta empresa',
      message: `${username ? '@' + username : 'Esta cuenta'} ya está conectada en otra empresa de Maya. Si continúas, dejará de funcionar allí y se avisará a sus administradores.`,
      confirmText: 'Mover a esta empresa',
    });
    if (!ok) return;
    this.api.confirmIgPending(pending).subscribe({
      next: (acc) => { this.toast.success('Cuenta de Instagram conectada'); this.loadIgAccounts(acc._id); },
      error: (err: { error?: { message?: string } }) => this.toast.error(err.error?.message || 'No se pudo mover la cuenta'),
    });
  }

  /** Carga las cuentas; con `openWizardFor` abre el asistente de esa cuenta. */
  loadIgAccounts(openWizardFor?: string) {
    this.igAccountsLoading.set(true);
    this.api.getIgAccounts().subscribe({
      next: (a) => {
        this.igAccounts.set(a);
        this.igAccountsLoading.set(false);
        const acc = openWizardFor ? a.find((x) => x._id === openWizardFor) : undefined;
        if (acc) this.wizard.set({ id: acc._id, label: acc.username ? '@' + acc.username : acc.label });
      },
      error: () => this.igAccountsLoading.set(false),
    });
  }

  editName(a: IgAccount) { this.nameForm.set({ id: a._id, label: a.label }); }

  saveName() {
    const f = this.nameForm();
    if (!f) return;
    if (!f.label.trim()) { this.toast.error('El nombre es obligatorio'); return; }
    this.savingName.set(true);
    this.api.updateIgAccount(f.id, { label: f.label.trim() } as never).subscribe({
      next: () => { this.toast.success('Nombre guardado'); this.savingName.set(false); this.nameForm.set(null); this.loadIgAccounts(); },
      error: (err: { error?: { message?: string } }) => { this.toast.error(err.error?.message || 'Error al guardar'); this.savingName.set(false); },
    });
  }

  async deleteIgAccount(a: IgAccount) {
    const ok = await this.confirm.confirm({
      title: 'Eliminar cuenta',
      message: `¿Eliminar la cuenta de Instagram "${a.label}"? Maya dejará de recibir y enviar mensajes por ella y se quitará su suscripción en Meta. Las conversaciones se conservan en la Bandeja.`,
      confirmText: 'Eliminar', danger: true,
    });
    if (!ok) return;
    this.api.deleteIgAccount(a._id).subscribe({
      next: () => { this.toast.success('Cuenta eliminada'); this.loadIgAccounts(); },
      error: (err: { error?: { message?: string } }) => this.toast.error(err.error?.message || 'Error al eliminar'),
    });
  }

  checkIgStatus(a: IgAccount) {
    this.api.getIgStatus(a._id).subscribe({
      next: (s) => this.igStatusMap.update(m => ({ ...m, [a._id]: s })),
      error: (err: { error?: { message?: string } }) => this.igStatusMap.update(m => ({ ...m, [a._id]: { connected: false, error: err.error?.message || 'Error' } })),
    });
  }

  connectInstagram() {
    this.connectingIg.set(true);
    this.api.startIgOauth().subscribe({
      next: (r) => { window.location.href = r.url; },
      error: (err: { error?: { message?: string } }) => {
        this.toast.error(err.error?.message || 'No se pudo iniciar la conexión con Instagram');
        this.connectingIg.set(false);
      },
    });
  }

  renewIgToken(a: IgAccount) {
    this.api.refreshIgToken(a._id).subscribe({
      next: () => { this.toast.success('Acceso renovado'); this.loadIgAccounts(); },
      error: (err: { error?: { message?: string } }) => this.toast.error(err.error?.message || 'No se pudo renovar el acceso'),
    });
  }

  subscribeIgWebhook(a: IgAccount) {
    this.api.subscribeIgWebhook(a._id).subscribe({
      next: (r) => r.success ? this.toast.success('Recepción de mensajes activa') : this.toast.error(r.message),
      error: (err: { error?: { message?: string } }) => this.toast.error(err.error?.message || 'No se pudo reactivar la recepción'),
    });
  }
}
