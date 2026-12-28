import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, Store, Loader2, Unplug, CheckCircle2, RefreshCw, KeyRound, AlertTriangle } from 'lucide-angular';
import { AuthService } from '../../auth/auth.service';
import { ToastService } from '../../shared/toast';
import { ConfirmService } from '../../shared/confirm';
import { StoreApiService, StoreStatus } from '../../core/api/store-api.service';

/** Conexión con la tienda WooCommerce de la empresa (HU134). */
@Component({
  selector: 'app-store-settings',
  standalone: true,
  imports: [LucideAngularModule, FormsModule, DatePipe, DecimalPipe],
  template: `
    <div class="section-card">
      <div class="section-header">
        <div class="section-icon"><lucide-icon [img]="Store" [size]="22"></lucide-icon></div>
        <div>
          <h2 class="section-title">Tienda online (WooCommerce)</h2>
          <p class="section-desc">Conecta tu tienda de WordPress para ver los pedidos de cada contacto y que el agente de IA informe el estado de un pedido a quien lo hizo.</p>
        </div>
      </div>

      @if (loading()) {
        <div class="loading-row"><lucide-icon [img]="Loader2" [size]="18" class="spin"></lucide-icon> Cargando…</div>
      } @else if (status(); as s) {
        @if (s.connected) {
          <div class="acc-card">
            <div class="acc-id">
              <span class="acc-label">
                <lucide-icon [img]="CheckCircle2" [size]="16" class="ok"></lucide-icon>
                <strong>{{ s.storeUrl }}</strong>
                <span class="badge badge-success">Maya solo lee</span>
              </span>
              <span class="acc-sub">Conectada el {{ s.connectedAt | date: 'dd/MM/yyyy HH:mm' }}</span>
            </div>
            @if (isAdmin()) {
              <button type="button" class="btn btn-sm btn-ghost danger" (click)="disconnect()" [disabled]="busy()">
                <lucide-icon [img]="Unplug" [size]="14"></lucide-icon> Desconectar
              </button>
            }
          </div>
          @if (s.lastError) {
            <p class="warn" role="alert"><lucide-icon [img]="AlertTriangle" [size]="16"></lucide-icon> <span>{{ s.lastError }}</span></p>
          }
          @if (s.catalog; as c) {
            <div class="acc-card">
              <div class="acc-id">
                <strong>Catálogo que consulta el agente</strong>
                <span class="acc-sub">
                  {{ c.count | number }} productos
                  @if (c.syncedAt) { · actualizado el {{ c.syncedAt | date: 'dd/MM/yyyy HH:mm' }} }
                  @if (c.syncing) { · leyendo la tienda… }
                </span>
                @if (c.lastError) { <span class="acc-sub err">{{ c.lastError }}</span> }
              </div>
              <button type="button" class="btn btn-sm btn-secondary" (click)="sync()" [disabled]="busy() || c.syncing">
                <lucide-icon [img]="RefreshCw" [size]="14"></lucide-icon> Actualizar catálogo
              </button>
            </div>
            <p class="field-hint">Se actualiza solo cada 6 horas. El precio y el stock siempre se confirman en tu tienda al responder.</p>
          } @else {
            <p class="field-hint">Ningún agente publicado usa esta tienda. Escribe su dirección en Agentes IA, pestaña Tienda, para que busque productos y consulte pedidos.</p>
          }
        } @else if (isAdmin()) {
          <label class="field-label" for="store-url">Dirección de tu tienda</label>
          <div class="row">
            <input id="store-url" class="input" type="url" [(ngModel)]="storeUrl" placeholder="https://mitienda.com" />
            @if (!manual()) {
              <button type="button" class="btn btn-primary" (click)="connect()" [disabled]="busy() || !storeUrl.trim()">
                <lucide-icon [img]="Store" [size]="16"></lucide-icon> {{ busy() ? 'Comprobando…' : 'Conectar WooCommerce' }}
              </button>
            }
          </div>
          @if (manual()) {
            <p class="field-hint">En WordPress: WooCommerce → Ajustes → Avanzado → API REST → Añadir clave, con permiso <strong>Lectura</strong>. Copia aquí las dos claves.</p>
            <label class="field-label" for="store-key">Clave del cliente</label>
            <input id="store-key" class="input" [(ngModel)]="consumerKey" placeholder="ck_…" autocomplete="off" />
            <label class="field-label" for="store-secret">Clave secreta de cliente</label>
            <input id="store-secret" class="input" type="password" [(ngModel)]="consumerSecret" placeholder="cs_…" autocomplete="off" />
            <div class="row end">
              <button type="button" class="btn btn-ghost" (click)="manual.set(false)">Volver</button>
              <button type="button" class="btn btn-primary" (click)="connectManual()"
                [disabled]="busy() || !storeUrl.trim() || !consumerKey.trim() || !consumerSecret.trim()">
                {{ busy() ? 'Comprobando…' : 'Guardar claves' }}
              </button>
            </div>
          } @else {
            <p class="field-hint">Te llevamos a tu WordPress para que apruebes el acceso con tu usuario administrador. Maya solo puede leer: no cambia productos, precios ni pedidos.</p>
            <button type="button" class="btn btn-sm btn-ghost" (click)="manual.set(true)">
              <lucide-icon [img]="KeyRound" [size]="14"></lucide-icon> ¿No funciona? Conectar con claves
            </button>
          }
        } @else {
          <p class="field-hint">Un administrador de tu empresa puede conectar la tienda.</p>
        }
      } @else {
        <p class="field-hint">No se pudo cargar el estado de la tienda.</p>
      }
    </div>
  `,
  styles: [`
    :host { display: block; }
    .section-card { background: var(--color-white); border: 1px solid var(--color-border); border-radius: var(--radius-lg); padding: 28px 32px; margin-bottom: 24px; }
    .section-header { display: flex; align-items: center; gap: 16px; margin-bottom: 24px; }
    .section-icon { width: 44px; height: 44px; border-radius: var(--radius-lg); display: grid; place-items: center; flex-shrink: 0;
      background: color-mix(in srgb, var(--color-brand) 10%, var(--color-white)); color: var(--color-brand); }
    .section-title { font-family: var(--font-heading); font-size: 17px; font-weight: 700; margin: 0 0 2px; }
    .section-desc { font-size: 13px; color: var(--color-text-muted); margin: 0; }
    .loading-row { display: flex; align-items: center; gap: 10px; color: var(--color-text-muted); font-size: 14px; }
    .acc-card { border: 1px solid var(--color-border); border-radius: var(--radius-lg); padding: 16px 20px; margin-bottom: 12px;
      display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    .acc-id { display: flex; flex-direction: column; gap: 4px; min-width: 0; overflow-wrap: anywhere; }
    .acc-label { display: inline-flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .acc-sub { font-size: 12.5px; color: var(--color-text-muted); }
    .row { display: flex; gap: 12px; align-items: center; margin: 6px 0 4px; }
    .row .input { flex: 1; min-width: 0; }
    .row.end { justify-content: flex-end; margin-top: 16px; }
    .field-label { display: block; margin-top: 12px; }
    .ok { color: var(--color-success-text); }
    .err, .danger { color: var(--color-error-text) !important; }
    .warn { display: flex; gap: 8px; align-items: flex-start; color: var(--color-error-text); font-size: 13px; margin: 0 0 12px; }
    .field-hint { display: block; font-size: 12px; color: var(--color-text-muted); margin: 8px 0; line-height: 1.5; }
    .spin { animation: spin 1s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (max-width: 768px) {
      .section-card { padding: 20px; }
      .acc-card, .row { flex-direction: column; align-items: stretch; }
    }
  `],
})
export class StoreSettingsComponent implements OnInit {
  readonly Store = Store; readonly Loader2 = Loader2; readonly Unplug = Unplug; readonly CheckCircle2 = CheckCircle2;
  readonly RefreshCw = RefreshCw; readonly KeyRound = KeyRound; readonly AlertTriangle = AlertTriangle;
  private api = inject(StoreApiService);
  private auth = inject(AuthService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  status = signal<StoreStatus | null>(null);
  loading = signal(true);
  busy = signal(false);
  manual = signal(false);
  storeUrl = '';
  consumerKey = '';
  consumerSecret = '';

  ngOnInit() { this.load(this.takeReturn()); }

  hasUnsavedChanges() { return this.manual() && !!(this.consumerKey.trim() || this.consumerSecret.trim()); }

  isAdmin() { return this.auth.currentUser()?.role === 'TENANT_ADMIN'; }

  /** `returned`: vuelve de su WordPress, con el resultado de la autorización. */
  load(returned: boolean | null = null) {
    this.api.status().subscribe({
      next: s => {
        this.status.set(s);
        this.loading.set(false);
        this.storeUrl ||= s.suggestedUrl ?? '';
        if (returned === null) return;
        document.getElementById('cfg-store')?.scrollIntoView?.({ block: 'start' });
        if (returned && s.connected) this.toast.success('Tienda conectada');
        else this.toast.error('La tienda no quedó conectada. Inténtalo otra vez o usa la conexión con claves.');
      },
      error: () => this.loading.set(false),
    });
  }

  private takeReturn(): boolean | null {
    const params = new URLSearchParams(window.location.search);
    if (params.get('woo') !== 'return') return null;
    const ok = params.get('success') === '1';
    ['woo', 'success', 'user_id'].forEach(k => params.delete(k));
    const query = params.toString();
    history.replaceState(null, '', window.location.pathname + (query ? `?${query}` : '') + window.location.hash);
    return ok;
  }

  connect() {
    this.busy.set(true);
    this.api.connect(this.storeUrl.trim()).subscribe({
      next: r => this.go(r.url),
      error: err => this.fail(err, 'No se pudo iniciar la conexión'),
    });
  }

  /** Aparte para poder probar la conexión sin salir de la página. */
  go(url: string) { window.location.href = url; }

  connectManual() {
    this.busy.set(true);
    this.api.connectManual({
      storeUrl: this.storeUrl.trim(), consumerKey: this.consumerKey.trim(), consumerSecret: this.consumerSecret.trim(),
    }).subscribe({
      next: () => {
        this.busy.set(false);
        this.consumerKey = this.consumerSecret = '';
        this.manual.set(false);
        this.toast.success('Tienda conectada');
        this.load();
      },
      error: err => this.fail(err, 'No se pudieron guardar las claves'),
    });
  }

  sync() {
    this.busy.set(true);
    this.api.sync().subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.success('Leyendo tu tienda: tarda uno o dos minutos');
        this.load();
      },
      error: err => this.fail(err, 'No se pudo actualizar el catálogo'),
    });
  }

  async disconnect() {
    const ok = await this.confirm.confirm({
      title: 'Desconectar la tienda',
      message: 'Dejarás de ver los pedidos en los contactos y el agente no podrá consultarlos. Borramos las claves de Maya; puedes eliminarlas también en WooCommerce → Ajustes → Avanzado → API REST.',
      confirmText: 'Desconectar',
      danger: true,
    });
    if (!ok) return;
    this.busy.set(true);
    this.api.disconnect().subscribe({
      next: () => { this.busy.set(false); this.toast.success('Tienda desconectada'); this.load(); },
      error: err => this.fail(err, 'No se pudo desconectar'),
    });
  }

  private fail(err: { error?: { message?: string } }, fallback: string) {
    this.busy.set(false);
    this.toast.error(err.error?.message || fallback);
  }
}
