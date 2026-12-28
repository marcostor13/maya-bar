import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { forkJoin, of, catchError } from 'rxjs';
import { LucideAngularModule, Instagram, Facebook, Copy, Link, Activity, RefreshCw, CheckCircle2, XCircle } from 'lucide-angular';
import { environment } from '../../../environments/environment';
import { AccountsApiService } from '../../core/api/accounts-api.service';
import { ToastService } from '../../shared/toast';
import type { WebhookConfig } from '../../shared/models/accounts.model';

/** Fila del panel de salud (HU123). */
export interface HealthRow {
  channel: 'whatsapp' | 'instagram' | 'messenger';
  accountId: string; tenantId: string; tenantName: string; label: string; handle: string | null;
  active: boolean; health: string; lastError: string | null; conversations: number;
  lastInboundAt: string | null; lastSentAt: string | null; failed24h: number; stale: boolean;
}
export interface HealthReport {
  generatedAt: string; staleHours: number;
  server: { instagramAppSecret: boolean; facebookAppSecret: boolean; instagramAppId: boolean; facebookAppId: boolean };
  rows: HealthRow[];
}

interface WebhookRow { key: string; name: string; icon: typeof Instagram; color: string; bg: string; where: string; config: WebhookConfig; }

/**
 * Canales de Meta de la plataforma (solo SUPERADMIN, HU118): los datos del
 * webhook de la app de Maya ya no se muestran a las empresas.
 */
@Component({
  selector: 'app-admin-channels',
  standalone: true,
  imports: [LucideAngularModule, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page animate-fade-in">
      <header class="page-head">
        <h1>Canales de Meta</h1>
        <p class="muted">Webhooks de la app de Maya en Meta. Se configuran una sola vez y sirven para todas las empresas.</p>
      </header>

      <section class="card health" aria-labelledby="health-title">
        <div class="card-head">
          <span class="icon neutral"><lucide-icon [img]="Activity" [size]="20" aria-hidden="true"></lucide-icon></span>
          <div class="grow">
            <h2 id="health-title">Salud de las cuentas</h2>
            <p class="muted small">Último mensaje recibido y último envío de cada cuenta de todas las empresas. Se marca la cuenta activa que lleva más de {{ report()?.staleHours ?? 48 }} h sin recibir.</p>
          </div>
          <button class="btn btn-sm btn-secondary" (click)="loadHealth()" [disabled]="healthLoading()">
            <lucide-icon [img]="RefreshCw" [size]="14" aria-hidden="true"></lucide-icon> Actualizar
          </button>
        </div>
        @if (report(); as r) {
          <div class="server" aria-label="Configuración del servidor">
            @for (s of serverChecks(r); track s.label) {
              <span class="chip" [class.ok]="s.ok" [class.bad]="!s.ok">
                <lucide-icon [img]="s.ok ? CheckCircle2 : XCircle" [size]="13" aria-hidden="true"></lucide-icon> {{ s.label }}
              </span>
            }
          </div>
          @if (!r.rows.length) {
            <p class="muted">No hay cuentas de canales conectadas.</p>
          } @else {
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Estado</th><th scope="col">Empresa</th><th scope="col">Cuenta</th>
                    <th scope="col">Último recibido</th><th scope="col">Último envío</th>
                    <th scope="col" class="num">Fallos 24 h</th><th scope="col" class="num">Chats</th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of r.rows; track row.accountId) {
                    <tr>
                      <td><span class="badge" [class]="'badge ' + state(row).cls">{{ state(row).label }}</span></td>
                      <td>{{ row.tenantName || '—' }}</td>
                      <th scope="row" class="acc">
                        <span class="ch ch-{{ row.channel }}">{{ channelName(row.channel) }}</span>
                        {{ row.label }} @if (row.handle) { <span class="muted small">· {{ row.handle }}</span> }
                        @if (row.lastError && row.health !== 'ok') { <span class="err">{{ row.lastError }}</span> }
                      </th>
                      <td>{{ row.lastInboundAt ? (row.lastInboundAt | date:'dd/MM HH:mm') : 'Hace más de 30 días' }}</td>
                      <td>{{ row.lastSentAt ? (row.lastSentAt | date:'dd/MM HH:mm') : '—' }}</td>
                      <td class="num" [class.bad-num]="row.failed24h > 0">{{ row.failed24h }}</td>
                      <td class="num">{{ row.conversations }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        } @else if (healthLoading()) {
          <p class="muted" role="status">Cargando…</p>
        }
      </section>

      <section class="grid">
        @for (w of webhooks(); track w.key) {
          <article class="card">
            <div class="card-head">
              <span class="icon" [style.background]="w.bg" [style.color]="w.color"><lucide-icon [img]="w.icon" [size]="20"></lucide-icon></span>
              <div>
                <h2>{{ w.name }}</h2>
                <p class="muted small">{{ w.where }}</p>
              </div>
            </div>
            <div class="row">
              <span class="label">URL de devolución de llamada</span>
              <div class="value">
                <code>{{ w.config.url || '(falta PUBLIC_API_URL)' }}</code>
                @if (w.config.url) {
                  <button class="btn btn-sm btn-ghost btn-icon" (click)="copy(w.config.url!, 'URL copiada')" aria-label="Copiar URL" title="Copiar URL"><lucide-icon [img]="Copy" [size]="14"></lucide-icon></button>
                }
              </div>
            </div>
            <div class="row">
              <span class="label">Token de verificación</span>
              <div class="value">
                <code>{{ w.config.verifyToken ? '••••••••' : '(no configurado en el servidor)' }}</code>
                @if (w.config.verifyToken) {
                  <button class="btn btn-sm btn-ghost btn-icon" (click)="copy(w.config.verifyToken!, 'Token copiado')" aria-label="Copiar token" title="Copiar token"><lucide-icon [img]="Copy" [size]="14"></lucide-icon></button>
                }
              </div>
            </div>
          </article>
        }
      </section>

      <section class="card compliance">
        <div class="card-head">
          <span class="icon neutral"><lucide-icon [img]="Link" [size]="20"></lucide-icon></span>
          <div>
            <h2>Desautorizar y borrar datos</h2>
            <p class="muted small">URL que Meta exige con la app en modo Activo (Instagram → Configuración de la API, y Facebook Login → Configuración).</p>
          </div>
        </div>
        @for (u of complianceUrls(); track u) {
          <div class="value"><code>{{ u }}</code>
            <button class="btn btn-sm btn-ghost btn-icon" (click)="copy(u, 'URL copiada')" aria-label="Copiar URL" title="Copiar URL"><lucide-icon [img]="Copy" [size]="14"></lucide-icon></button>
          </div>
        }
      </section>
    </div>
  `,
  styles: [`
    .page { width: 100%; box-sizing: border-box; padding: 32px 40px; }
    .page-head h1 { font-family: var(--font-heading); font-size: 26px; margin: 0 0 4px; }
    .muted { color: var(--color-text-muted); margin: 0; font-size: 14px; }
    .small { font-size: 13px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 20px; margin: 24px 0; }
    .card { background: var(--color-white); border: 1px solid var(--color-border); border-radius: var(--radius-lg); padding: 24px; }
    .card-head { display: flex; gap: 12px; align-items: flex-start; margin-bottom: 16px; }
    .card-head h2 { font-family: var(--font-heading); font-size: 16px; margin: 0 0 2px; }
    .icon { width: 40px; height: 40px; border-radius: var(--radius-lg); display: grid; place-items: center; flex-shrink: 0; }
    .icon.neutral { background: var(--color-bg-light); color: var(--color-text-main); }
    .row { display: flex; flex-direction: column; gap: 6px; margin-top: 12px; }
    .label { font-size: 12px; font-weight: 600; color: var(--color-text-muted); }
    .value { display: flex; align-items: center; gap: 6px; margin-top: 6px; }
    code { background: var(--color-bg-app); padding: 6px 10px; border-radius: 8px; font-size: 12px; word-break: break-all; flex: 1; }
    .health { margin-top: 24px; }
    .grow { flex: 1; }
    .server { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
    .chip { display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; border-radius: var(--radius-pill); font-size: 12px; font-weight: 600; }
    .chip.ok { background: color-mix(in srgb, var(--color-success) 12%, transparent); color: var(--color-success-text); }
    .chip.bad { background: color-mix(in srgb, var(--color-error) 10%, transparent); color: var(--color-error-text); }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 12px 10px; text-align: left; vertical-align: middle; border-bottom: 1px solid var(--color-border); font-size: 14px; }
    thead th { font-size: 12px; font-weight: 600; color: var(--color-text-muted); text-transform: uppercase; letter-spacing: .03em; }
    tbody tr:last-child > * { border-bottom: none; }
    th.num, td.num { text-align: right; white-space: nowrap; }
    .acc { text-align: left; font-weight: 600; }
    .ch { display: inline-block; margin-right: 6px; padding: 2px 8px; border-radius: var(--radius-pill); font-size: 11px; font-weight: 700; color: var(--color-white); }
    .ch-whatsapp { background: var(--color-whatsapp); }
    .ch-instagram { background: var(--color-instagram); }
    .ch-messenger { background: var(--color-messenger); }
    .err { display: block; font-size: 12px; font-weight: 400; color: var(--color-error-text); margin-top: 2px; }
    .bad-num { color: var(--color-error-text); font-weight: 700; }
    @media (max-width: 768px) { .page { padding: 20px 16px; } }
  `],
})
export class AdminChannelsComponent implements OnInit {
  private api = inject(AccountsApiService);
  private toast = inject(ToastService);
  private http = inject(HttpClient);

  readonly Copy = Copy;
  readonly Link = Link;
  readonly Activity = Activity;
  readonly RefreshCw = RefreshCw;
  readonly CheckCircle2 = CheckCircle2;
  readonly XCircle = XCircle;

  report = signal<HealthReport | null>(null);
  healthLoading = signal(false);

  loadHealth() {
    this.healthLoading.set(true);
    this.http.get<HealthReport>(`${environment.apiUrl}/admin/channels/health`).subscribe({
      next: (r) => { this.report.set(r); this.healthLoading.set(false); },
      error: (err: { error?: { message?: string } }) => {
        this.healthLoading.set(false);
        this.toast.error(err.error?.message || 'No se pudo cargar la salud de las cuentas');
      },
    });
  }

  /** Estado legible de una cuenta: lo más grave primero. */
  state(r: HealthRow): { label: string; cls: string } {
    if (!r.active) return { label: 'Inactiva', cls: 'badge-neutral' };
    if (r.health !== 'ok') return { label: 'Reconectar', cls: 'badge-danger' };
    if (r.stale) return { label: 'Sin recibir', cls: 'badge-warning' };
    if (r.failed24h > 0) return { label: 'Con fallos', cls: 'badge-warning' };
    if (!r.conversations) return { label: 'Sin chats aún', cls: 'badge-neutral' };
    return { label: 'Funcionando', cls: 'badge-success' };
  }

  channelName(c: string) { return c === 'whatsapp' ? 'WhatsApp' : c === 'instagram' ? 'Instagram' : 'Messenger'; }

  serverChecks(r: HealthReport) {
    return [
      { label: 'Secreto de Instagram', ok: r.server.instagramAppSecret },
      { label: 'Secreto de Facebook', ok: r.server.facebookAppSecret },
      { label: 'App ID de Instagram', ok: r.server.instagramAppId },
      { label: 'App ID de Facebook', ok: r.server.facebookAppId },
    ];
  }

  webhooks = signal<WebhookRow[]>([]);
  complianceUrls = signal<string[]>([]);

  ngOnInit() {
    this.loadHealth();
    forkJoin({
      ig: this.api.getIgWebhookConfig().pipe(catchError(() => of({} as WebhookConfig))),
      ms: this.api.getMsWebhookConfig().pipe(catchError(() => of({} as WebhookConfig))),
    }).subscribe(({ ig, ms }) => {
      this.webhooks.set([
        { key: 'ig', name: 'Instagram', icon: Instagram, color: 'var(--color-instagram)', bg: 'var(--color-instagram-light)', where: 'App Dashboard → Instagram → Webhooks', config: ig },
        { key: 'ms', name: 'Messenger', icon: Facebook, color: 'var(--color-messenger)', bg: 'var(--color-messenger-light)', where: 'App Dashboard → Messenger → Webhooks', config: ms },
      ]);
      const base = (ig.url || ms.url || '').replace(/\/(ig|messenger)\/webhook$/, '');
      if (base)
        this.complianceUrls.set(['instagram', 'facebook'].flatMap((p) => [
          `${base}/meta/deauthorize?platform=${p}`,
          `${base}/meta/data-deletion?platform=${p}`,
        ]));
    });
  }

  copy(text: string, message: string) {
    navigator.clipboard.writeText(text).then(
      () => this.toast.success(message),
      () => this.toast.error('No se pudo copiar al portapapeles'),
    );
  }
}
