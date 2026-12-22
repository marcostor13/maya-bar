import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Copy, KeyRound, LucideAngularModule, Play, Save, ShieldCheck, TrendingUp } from 'lucide-angular';
import { ToastService } from '../../shared/toast';
import { ConfirmService } from '../../shared/confirm';
import { environment } from '../../../environments/environment';
import { SeoDraftsComponent } from './seo-drafts';

export interface TechIssue { url: string; code: string; detail: string }
export interface GeoAnswer {
  questionId: string;
  question: string;
  provider: 'claude' | 'openai';
  model: string;
  mentioned: boolean;
  cited: boolean;
  competitors: string[];
  sources: string[];
  excerpt: string;
  error?: string;
}
export interface GscRow { key: string; clicks: number; impressions: number; ctr: number; position: number }
export interface GscSummary {
  startDate: string; endDate: string; clicks: number; impressions: number; ctr: number; position: number;
  queries: GscRow[]; pages: GscRow[];
}
export interface SeoRun {
  _id: string;
  date: string;
  status: 'running' | 'done';
  trigger: 'cron' | 'manual';
  technical?: { checked: number; issues: TechIssue[] };
  indexnow?: { sent: string[]; status?: number };
  geo: GeoAnswer[];
  gsc?: GscSummary | { configured: false };
  failures: Record<string, string>;
  alerts: string[];
  finishedAt?: string;
}
export interface SeoConfigView {
  notifyEmail: string;
  defaultNotifyEmail: string;
  questionsPerDay: number;
  gscProperty: string;
  gscConfigured: boolean;
  geoProviders: ('claude' | 'openai')[];
  cronEnabled: boolean;
}

const PROVIDER_LABEL = { claude: 'Claude', openai: 'ChatGPT' } as const;
export const isGsc = (g: SeoRun['gsc']): g is GscSummary => !!g && 'impressions' in g;

/** Superadmin: monitoreo diario de SEO y GEO (HU103) y guías en borrador (HU104). */
@Component({
  selector: 'app-admin-seo',
  standalone: true,
  imports: [DecimalPipe, FormsModule, LucideAngularModule, SeoDraftsComponent],
  template: `
    <div class="page animate-fade-in">
      <div class="page-header">
        <div>
          <h1>SEO y GEO</h1>
          <p class="subtitle">
            Cada día a las 7:00 se revisa el sitio, se avisa a IndexNow, se pregunta a ChatGPT y a Claude
            y se traen los datos de Search Console. Si algo cambia, te llega un correo.
          </p>
        </div>
        @if (tab() === 'resumen') {
          <button type="button" class="btn btn-primary" (click)="runNow()" [disabled]="running()" data-test="run">
            <lucide-icon [img]="Play" [size]="16" /> {{ running() ? 'Corriendo… (unos minutos)' : 'Correr ahora' }}
          </button>
        }
      </div>

      <div class="tabs" role="tablist" aria-label="Secciones">
        @for (t of tabs; track t.id) {
          <button type="button" role="tab" class="tab" [class.active]="tab() === t.id" [attr.aria-selected]="tab() === t.id"
                  (click)="tab.set(t.id)">{{ t.label }}</button>
        }
      </div>

      @if (tab() === 'resumen') {
        @if (loading()) {
          <div class="card box"><p class="muted">Cargando…</p></div>
        } @else if (!latest()) {
          <div class="card box empty" data-test="empty">
            <lucide-icon [img]="TrendingUp" [size]="28" />
            <p>Todavía no hay corridas. La primera sale mañana a las 7:00, o pulsa «Correr ahora».</p>
          </div>
        } @else {
          @if (latest(); as r) {
            <p class="muted small">Última corrida: {{ r.date }} ({{ r.trigger === 'manual' ? 'manual' : 'automática' }})</p>

            <div class="stats">
              <div class="card stat" data-test="stat-tech">
                <span class="stat-label">Problemas técnicos</span>
                <strong>{{ r.technical?.issues?.length ?? '—' }}</strong>
                <span class="muted small">{{ r.technical?.checked ?? 0 }} páginas revisadas</span>
              </div>
              <div class="card stat" data-test="stat-geo">
                <span class="stat-label">Respuestas de IA que nos mencionan</span>
                <strong>{{ geoStats().mentioned }} / {{ geoStats().total }}</strong>
                <span class="muted small">{{ geoStats().cited }} citan mayacrm.site</span>
              </div>
              <div class="card stat" data-test="stat-gsc">
                <span class="stat-label">Google (28 días)</span>
                @if (gsc(); as g) {
                  <strong>{{ g.clicks }} clics</strong>
                  <span class="muted small">{{ g.impressions }} impresiones · posición {{ g.position | number: '1.1-1' }}</span>
                } @else {
                  <strong>Sin configurar</strong>
                  <button type="button" class="link" (click)="tab.set('config')">Conectar Search Console</button>
                }
              </div>
              <div class="card stat">
                <span class="stat-label">IndexNow</span>
                <strong>{{ r.indexnow?.sent?.length ?? 0 }}</strong>
                <span class="muted small">URL nuevas o cambiadas enviadas</span>
              </div>
            </div>

            @if (r.alerts.length) {
              <div class="card box alerts" data-test="alerts">
                <h2>Cambios de esta corrida</h2>
                <ul>@for (a of r.alerts; track $index) { <li>{{ a }}</li> }</ul>
              </div>
            }

            <div class="card box">
              <h2>Panel GEO: ¿nos recomiendan los asistentes de IA?</h2>
              @if (!r.geo.length) {
                <p class="muted">Sin respuestas en esta corrida (falta la clave de IA o falló la consulta).</p>
              } @else {
                <div class="table-wrap">
                  <table data-test="geo">
                    <thead><tr><th>Pregunta</th>@for (p of providers(); track p) { <th>{{ label(p) }}</th> }</tr></thead>
                    <tbody>
                      @for (q of geoRows(); track q.id) {
                        <tr>
                          <td class="q">{{ q.question }}</td>
                          @for (p of providers(); track p) {
                            <td>
                              @if (q.byProvider[p]; as a) {
                                @if (a.error) {
                                  <span class="badge badge-danger" [title]="a.error">Error</span>
                                } @else {
                                  <div class="badges">
                                    <span class="badge" [class.badge-success]="a.mentioned" [class.badge-neutral]="!a.mentioned">
                                      {{ a.mentioned ? 'Menciona a Maya' : 'No menciona' }}
                                    </span>
                                    @if (a.cited) { <span class="badge badge-success">Cita mayacrm.site</span> }
                                  </div>
                                  @if (a.competitors.length) { <p class="muted small">{{ a.competitors.join(', ') }}</p> }
                                  <details><summary class="small">Ver respuesta</summary><p class="small excerpt">{{ a.excerpt }}</p></details>
                                }
                              } @else { <span class="muted">—</span> }
                            </td>
                          }
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </div>

            <div class="card box">
              <h2>Revisión técnica</h2>
              @if (r.failures['technical']; as f) { <p class="error">No se pudo revisar: {{ f }}</p> }
              @if (r.technical?.issues?.length) {
                <div class="table-wrap">
                  <table data-test="issues">
                    <thead><tr><th>URL</th><th>Problema</th></tr></thead>
                    <tbody>
                      @for (i of r.technical!.issues; track i.url + i.code) {
                        <tr><td class="url">{{ i.url }}</td><td>{{ i.detail }}</td></tr>
                      }
                    </tbody>
                  </table>
                </div>
              } @else if (r.technical) {
                <p class="muted">Todo en orden: cada página responde 200, con título, descripción, canonical y JSON-LD.</p>
              }
            </div>

            @if (gsc(); as g) {
              <div class="card box">
                <h2>Búsquedas en Google ({{ g.startDate }} a {{ g.endDate }})</h2>
                <div class="table-wrap">
                  <table data-test="queries">
                    <thead><tr><th>Consulta</th><th>Clics</th><th>Impresiones</th><th>Posición</th></tr></thead>
                    <tbody>
                      @for (q of g.queries; track q.key) {
                        <tr><td>{{ q.key }}</td><td>{{ q.clicks }}</td><td>{{ q.impressions }}</td><td>{{ q.position | number: '1.1-1' }}</td></tr>
                      } @empty { <tr><td colspan="4" class="muted">Sin consultas todavía.</td></tr> }
                    </tbody>
                  </table>
                </div>
              </div>
            }

            <div class="card box">
              <h2>Tendencia</h2>
              <div class="table-wrap">
                <table data-test="trend">
                  <thead><tr><th>Día</th><th>Problemas técnicos</th><th>Menciones de IA</th><th>Impresiones (28 días)</th><th>Cambios</th></tr></thead>
                  <tbody>
                    @for (t of trend(); track t.date) {
                      <tr>
                        <td>{{ t.date }}</td><td>{{ t.issues }}</td><td>{{ t.mentions }}</td>
                        <td>{{ t.impressions ?? '—' }}</td><td>{{ t.alerts }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>
          }
        }
      }

      @if (tab() === 'borradores') { <app-seo-drafts /> }

      @if (tab() === 'config') {
        <div class="card box form">
          @if (cfg(); as c) {
            @if (!c.cronEnabled) {
              <p class="hint warn">La corrida automática está apagada en este servidor (solo corre en producción).</p>
            }
            <div class="field">
              <label class="label" for="seo-email">Correo para los avisos</label>
              <input id="seo-email" class="input" type="email" [(ngModel)]="form.notifyEmail" [placeholder]="c.defaultNotifyEmail" />
              <p class="hint">Vacío: {{ c.defaultNotifyEmail }}.</p>
            </div>
            <div class="field">
              <label class="label" for="seo-q">Preguntas de IA por día</label>
              <input id="seo-q" class="input" type="number" min="1" max="40" [(ngModel)]="form.questionsPerDay" />
              <p class="hint">
                Cada pregunta se hace a {{ c.geoProviders.length }} asistente(s) ({{ providerNames(c.geoProviders) }}) y cuesta unos
                US$ 0,05 cada una. Con 6 al día se recorre el banco de 30 preguntas cada 5 días.
              </p>
            </div>
            <div class="field">
              <label class="label" for="seo-prop">Propiedad de Search Console</label>
              <input id="seo-prop" class="input" [(ngModel)]="form.gscProperty" />
            </div>
            <div class="field">
              <label class="label" for="seo-gsc">
                Cuenta de servicio de Google (JSON)
                <span class="badge" [class.badge-success]="c.gscConfigured" [class.badge-neutral]="!c.gscConfigured">
                  {{ c.gscConfigured ? 'Conectada' : 'Sin conectar' }}
                </span>
              </label>
              <textarea id="seo-gsc" class="textarea mono" rows="5" autocomplete="off" spellcheck="false" [(ngModel)]="form.gscCredentials"
                        placeholder='Pega aquí el archivo .json completo ({"type": "service_account", …})'></textarea>
              <p class="hint">Se guarda cifrada y no se vuelve a mostrar. Déjalo vacío para conservar la guardada.</p>
              <details class="steps">
                <summary>Cómo crear la cuenta de servicio (5 minutos)</summary>
                <ol>
                  <li>En console.cloud.google.com crea un proyecto (o usa uno) y activa la API «Google Search Console API».</li>
                  <li>En IAM y administración → Cuentas de servicio, crea una cuenta (sin roles) y en «Claves» agrega una clave JSON.</li>
                  <li>Activa también la API «Site Verification API» en el mismo proyecto.</li>
                  <li>Pega aquí el contenido del archivo JSON y guarda.</li>
                  <li>Search Console no deja agregar cuentas de servicio como usuarias («correo no encontrado»): usa «Verificar con DNS» de abajo.</li>
                </ol>
              </details>
              @if (c.gscConfigured) {
                <div class="verify card" data-test="gsc-verify">
                  <strong>Dar acceso a la cuenta de servicio (verificación por DNS)</strong>
                  <p class="hint">
                    La cuenta de servicio se vuelve propietaria del dominio con un registro TXT, igual que te verificaste tú.
                    1) Pide el código. 2) Agrégalo como registro TXT en el DNS del dominio. 3) Pulsa «Verificar».
                  </p>
                  @if (txt(); as t) {
                    <div class="txt">
                      <span>Tipo <b>{{ t.type }}</b> · Nombre <b>{{ t.host }}</b> ({{ t.domain }}) · Valor:</span>
                      <code class="mono" data-test="gsc-txt">{{ t.value }}</code>
                      <button type="button" class="btn btn-ghost btn-sm" (click)="copyTxt(t.value)">
                        <lucide-icon [img]="Copy" [size]="14" /> Copiar
                      </button>
                    </div>
                  }
                  <div class="row">
                    <button type="button" class="btn btn-secondary btn-sm" (click)="requestTxt()" [disabled]="verifying()" data-test="gsc-token">
                      <lucide-icon [img]="KeyRound" [size]="14" /> {{ txt() ? 'Pedir el código otra vez' : 'Pedir código TXT' }}
                    </button>
                    <button type="button" class="btn btn-primary btn-sm" (click)="verifyGsc()" [disabled]="verifying() || !txt()" data-test="gsc-check">
                      <lucide-icon [img]="ShieldCheck" [size]="14" /> {{ verifying() ? 'Verificando…' : 'Verificar' }}
                    </button>
                  </div>
                </div>
                <button type="button" class="btn btn-ghost btn-sm" (click)="disconnectGsc()" data-test="gsc-off">Desconectar Search Console</button>
              }
            </div>
            <div>
              <button type="button" class="btn btn-primary" (click)="save()" [disabled]="saving()" data-test="save">
                <lucide-icon [img]="Save" [size]="16" /> {{ saving() ? 'Guardando…' : 'Guardar' }}
              </button>
            </div>
          } @else { <p class="muted">Cargando…</p> }
        </div>
      }
    </div>
  `,
  styles: [`
    .page { padding: 32px 40px; width: 100%; box-sizing: border-box; }
    .page-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 20px; }
    .page-header h1 { margin-bottom: 4px; font-size: 26px; font-family: var(--font-heading); }
    .subtitle { color: var(--color-text-muted); margin: 0; max-width: 720px; }
    .tabs { display: flex; gap: 8px; margin-bottom: 20px; flex-wrap: wrap; }
    .tab { border: 1px solid var(--color-border); background: var(--color-surface); border-radius: 9999px; padding: 8px 18px; cursor: pointer; font: inherit; color: var(--color-text); }
    .tab.active { background: var(--color-primary); border-color: var(--color-primary); color: var(--color-on-primary, #fff); }
    .box { padding: 24px; display: grid; gap: 14px; margin-bottom: 20px; }
    .box h2 { font-size: 17px; margin: 0; font-family: var(--font-heading); }
    .empty { justify-items: center; text-align: center; color: var(--color-text-muted); }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin: 12px 0 20px; }
    .stat { padding: 20px 24px; display: grid; gap: 4px; }
    .stat strong { font-size: 24px; font-family: var(--font-heading); }
    .stat-label { font-size: 13px; color: var(--color-text-muted); }
    .alerts ul { margin: 0; padding-left: 20px; display: grid; gap: 6px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid var(--color-border); vertical-align: top; font-size: 14px; }
    td.q { min-width: 260px; font-weight: 500; }
    td.url { word-break: break-all; }
    .badges { display: flex; gap: 6px; flex-wrap: wrap; }
    .excerpt { white-space: pre-wrap; max-width: 420px; }
    .muted { color: var(--color-text-muted); }
    .small { font-size: 12px; margin: 4px 0 0; }
    .error { color: var(--color-danger); margin: 0; }
    .link { background: none; border: 0; padding: 0; color: var(--color-primary); cursor: pointer; font: inherit; font-size: 13px; text-align: left; }
    .form { max-width: 720px; gap: 20px; }
    .field { display: grid; gap: 6px; }
    .label { display: flex; align-items: center; gap: 8px; font-weight: 600; font-size: 14px; }
    .hint { font-size: 12px; color: var(--color-text-muted); margin: 0; }
    .hint.warn { color: var(--color-warning); }
    .mono { font-family: ui-monospace, monospace; font-size: 12px; }
    .steps { font-size: 13px; color: var(--color-text-muted); }
    .steps ol { padding-left: 20px; display: grid; gap: 4px; }
    .verify { padding: 20px 24px; display: grid; gap: 10px; }
    .verify .txt { display: grid; gap: 6px; font-size: 13px; }
    .verify code { word-break: break-all; background: var(--color-surface-muted, var(--color-bg)); padding: 8px 12px; border-radius: var(--radius-md, 12px); }
    .verify .row { display: flex; gap: 8px; flex-wrap: wrap; }
    @media (max-width: 640px) { .page { padding: 20px 16px; } .page-header { flex-direction: column; } }
  `],
})
export class AdminSeoComponent implements OnInit {
  private http = inject(HttpClient);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  private api = `${environment.apiUrl}/admin/seo`;

  readonly Play = Play;
  readonly Save = Save;
  readonly TrendingUp = TrendingUp;
  readonly Copy = Copy;
  readonly KeyRound = KeyRound;
  readonly ShieldCheck = ShieldCheck;
  verifying = signal(false);
  txt = signal<{ domain: string; type: string; host: string; value: string } | null>(null);
  readonly tabs = [
    { id: 'resumen', label: 'Resumen' },
    { id: 'borradores', label: 'Guías en borrador' },
    { id: 'config', label: 'Configuración' },
  ] as const;

  tab = signal<'resumen' | 'borradores' | 'config'>('resumen');
  loading = signal(true);
  running = signal(false);
  saving = signal(false);
  runs = signal<SeoRun[]>([]);
  cfg = signal<SeoConfigView | null>(null);
  form = { notifyEmail: '', questionsPerDay: 6, gscProperty: '', gscCredentials: '' };

  latest = computed(() => this.runs()[0] ?? null);
  gsc = computed(() => {
    const g = this.latest()?.gsc;
    return isGsc(g) ? g : null;
  });
  providers = computed(() => {
    const set = new Set((this.latest()?.geo ?? []).map((a) => a.provider));
    return (['openai', 'claude'] as const).filter((p) => set.has(p));
  });
  geoStats = computed(() => {
    const ok = (this.latest()?.geo ?? []).filter((a) => !a.error);
    return { total: ok.length, mentioned: ok.filter((a) => a.mentioned).length, cited: ok.filter((a) => a.cited).length };
  });
  geoRows = computed(() => {
    const rows = new Map<string, { id: string; question: string; byProvider: Partial<Record<'claude' | 'openai', GeoAnswer>> }>();
    for (const a of this.latest()?.geo ?? []) {
      const row = rows.get(a.questionId) ?? { id: a.questionId, question: a.question, byProvider: {} };
      row.byProvider[a.provider] = a;
      rows.set(a.questionId, row);
    }
    return [...rows.values()];
  });
  trend = computed(() =>
    this.runs().slice(0, 14).map((r) => {
      const ok = r.geo.filter((a) => !a.error);
      return {
        date: r.date,
        issues: r.technical?.issues.length ?? '—',
        mentions: ok.length ? `${ok.filter((a) => a.mentioned).length} / ${ok.length}` : '—',
        impressions: isGsc(r.gsc) ? r.gsc.impressions : null,
        alerts: r.alerts.length,
      };
    }),
  );

  ngOnInit(): void {
    this.load();
    this.loadConfig();
  }

  label(p: 'claude' | 'openai') {
    return PROVIDER_LABEL[p];
  }

  providerNames(ps: ('claude' | 'openai')[]) {
    return ps.length ? ps.map((p) => PROVIDER_LABEL[p]).join(' y ') : 'ninguno: falta la clave de IA';
  }

  load() {
    this.http.get<SeoRun[]>(`${this.api}/runs`, { params: { limit: 30 } }).subscribe({
      next: (r) => { this.runs.set(r); this.loading.set(false); },
      error: (err) => { this.loading.set(false); this.toast.error(err.error?.message || 'No se pudo cargar el monitoreo'); },
    });
  }

  loadConfig() {
    this.http.get<SeoConfigView>(`${this.api}/config`).subscribe({
      next: (c) => {
        this.cfg.set(c);
        this.form = { notifyEmail: c.notifyEmail, questionsPerDay: c.questionsPerDay, gscProperty: c.gscProperty, gscCredentials: '' };
      },
      error: (err) => this.toast.error(err.error?.message || 'No se pudo cargar la configuración'),
    });
  }

  runNow() {
    this.running.set(true);
    this.http.post<SeoRun>(`${this.api}/run`, {}).subscribe({
      next: (r) => {
        this.running.set(false);
        this.runs.update((list) => [r, ...list.filter((x) => x.date !== r.date)]);
        this.toast.success(r.alerts.length ? `Listo: ${r.alerts.length} cambio(s)` : 'Listo: sin cambios');
      },
      error: (err) => { this.running.set(false); this.toast.error(err.error?.message || 'No se pudo correr el monitoreo'); },
    });
  }

  save(extra: Partial<typeof this.form> = {}) {
    const body: Record<string, unknown> = {
      notifyEmail: this.form.notifyEmail.trim(),
      questionsPerDay: Number(this.form.questionsPerDay),
      gscProperty: this.form.gscProperty.trim(),
      ...(this.form.gscCredentials.trim() ? { gscCredentials: this.form.gscCredentials.trim() } : {}),
      ...extra,
    };
    this.saving.set(true);
    this.http.put<SeoConfigView>(`${this.api}/config`, body).subscribe({
      next: (c) => {
        this.saving.set(false);
        this.cfg.set(c);
        this.form.gscCredentials = '';
        this.toast.success('Configuración guardada');
      },
      error: (err) => { this.saving.set(false); this.toast.error(err.error?.message || 'No se pudo guardar'); },
    });
  }

  /** Search Console no acepta cuentas de servicio como usuarias: se verifican por DNS. */
  requestTxt() {
    this.verifying.set(true);
    this.http.post<{ domain: string; type: string; host: string; value: string }>(`${this.api}/gsc/verification-token`, {}).subscribe({
      next: (t) => { this.verifying.set(false); this.txt.set(t); this.toast.success('Código listo: agrégalo como registro TXT'); },
      error: (err) => { this.verifying.set(false); this.toast.error(err.error?.message || 'No se pudo pedir el código'); },
    });
  }

  verifyGsc() {
    this.verifying.set(true);
    this.http.post<{ verified: boolean; domain: string }>(`${this.api}/gsc/verify`, {}).subscribe({
      next: (r) => {
        this.verifying.set(false);
        this.txt.set(null);
        this.toast.success(`Listo: la cuenta de servicio ya es propietaria de ${r.domain}`);
      },
      error: (err) => { this.verifying.set(false); this.toast.error(err.error?.message || 'No se pudo verificar'); },
    });
  }

  copyTxt(value: string) {
    navigator.clipboard?.writeText(value).then(
      () => this.toast.success('Copiado'),
      () => this.toast.error('No se pudo copiar'),
    );
  }

  async disconnectGsc() {
    const ok = await this.confirm.confirm({
      title: 'Desconectar Search Console',
      message: 'Se borra la cuenta de servicio guardada y el monitoreo deja de traer los datos de Google.',
      confirmText: 'Desconectar',
      danger: true,
    });
    if (ok) this.save({ gscCredentials: '' });
  }
}
