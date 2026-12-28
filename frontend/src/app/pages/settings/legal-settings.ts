import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, Copy, ExternalLink, FileText, Pencil, ShieldCheck, Trash2, X } from 'lucide-angular';
import { ToastService } from '../../shared/toast';
import { ConfirmService } from '../../shared/confirm';
import { FormPageComponent, snapshotOf } from '../../shared/form-page';
import type { LegalDoc, LegalDocKey } from '../legal/legal.data';
import { buildTenantLegalDocs } from '../legal/tenant-legal.data';
import {
  DeletionRequest,
  DeletionStatus,
  LegalPagesApiService,
  LegalPagesState,
  LegalProfileInput,
} from '../../core/api/legal-pages-api.service';
import { DialogFocusDirective } from '../../shared/dialog-focus';

const STATUS_LABEL: Record<DeletionStatus, string> = {
  pending: 'Pendiente',
  done: 'Completada',
  rejected: 'Rechazada',
};
const STATUS_TONE: Record<DeletionStatus, string> = {
  pending: 'warning',
  done: 'success',
  rejected: 'neutral',
};

type ApiError = { error?: { message?: string | string[] } };
const messageOf = (err: ApiError, fallback: string) => {
  const m = err.error?.message;
  return (Array.isArray(m) ? m[0] : m) || fallback;
};

/**
 * Configuración → Páginas legales (HU105). La empresa genera sus URL de
 * privacidad, términos y eliminación de datos para su propia app de Meta, y
 * resuelve las solicitudes de borrado de sus contactos. Solo el admin.
 */
@Component({
  selector: 'app-legal-settings',
  standalone: true,
  imports: [DialogFocusDirective, FormsModule, DatePipe, LucideAngularModule, FormPageComponent],
  template: `
    <div class="page animate-fade-in">
      <div class="page-header">
        <h1 class="page-title">Páginas legales</h1>
        <p class="page-subtitle">Política de privacidad, términos y eliminación de datos para tu app de Meta</p>
      </div>

      <section class="card section">
        <div class="section-head">
          <div class="section-icon"><lucide-icon [img]="ShieldCheck" [size]="20" /></div>
          <h2 class="section-title">Tus URL</h2>
          @if (state()) {
            <button class="btn btn-secondary btn-sm head-action" type="button" (click)="openForm()">
              <lucide-icon [img]="Pencil" [size]="14" /> {{ state()!.profile ? 'Editar ficha' : 'Completar ficha' }}
            </button>
          }
        </div>

        @if (loadFailed()) {
          <p class="muted">No se pudo cargar la ficha. Recarga la página.</p>
        } @else if (!state()) {
          <p class="muted">Cargando…</p>
        } @else if (!published()) {
          <p class="muted">
            Completa y publica tu ficha legal para obtener las URL que Meta pide en la configuración básica de tu app
            (política de privacidad, términos del servicio y eliminación de datos). Solo las necesitas si conectaste
            WhatsApp con tu propia app de Meta.
          </p>
        } @else {
          <p class="muted">Pega estas URL en tu app de Meta: Configuración de la app → Básica.</p>
          <ul class="url-list">
            @for (u of urlRows(); track u.label) {
              <li class="url-row">
                <span class="url-label">{{ u.label }}</span>
                <code>{{ u.url }}</code>
                <button class="btn btn-ghost btn-icon btn-sm" type="button" (click)="copy(u.url)" [attr.aria-label]="'Copiar ' + u.label">
                  <lucide-icon [img]="Copy" [size]="14" />
                </button>
                <a class="btn btn-ghost btn-icon btn-sm" [href]="u.url" target="_blank" rel="noopener" [attr.aria-label]="'Abrir ' + u.label">
                  <lucide-icon [img]="ExternalLink" [size]="14" />
                </a>
              </li>
            }
          </ul>
        }
      </section>

      <section class="card section">
        <div class="section-head">
          <div class="section-icon"><lucide-icon [img]="Trash2" [size]="20" /></div>
          <h2 class="section-title">Solicitudes de eliminación de datos</h2>
        </div>
        @if (requestsState() === 'loading') {
          <p class="muted">Cargando…</p>
        } @else if (requestsState() === 'error') {
          <p class="muted">No se pudieron cargar las solicitudes. <button class="btn btn-ghost btn-sm" type="button" (click)="loadRequests()">Reintentar</button></p>
        } @else if (requests().length === 0) {
          <p class="muted">Aún no hay solicitudes. Llegan desde tu página de eliminación de datos.</p>
        } @else {
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr><th>Fecha</th><th>Teléfono / correo</th><th>Comentario</th><th>Estado</th><th></th></tr>
              </thead>
              <tbody>
                @for (r of requests(); track r._id) {
                  <tr>
                    <td>{{ r.createdAt | date: 'd MMM y, HH:mm' }}</td>
                    <td>
                      @if (r.phone || r.email) {
                        {{ r.phone || '' }}@if (r.phone && r.email) {<br />}{{ r.email || '' }}
                      } @else {
                        <span class="muted small">Datos borrados</span>
                      }
                    </td>
                    <td class="comment">{{ r.comment || '—' }}</td>
                    <td>
                      <span [class]="'badge badge-' + tone(r.status)">{{ label(r.status) }}</span>
                      @if (r.status === 'done' && r.deleted) {
                        <div class="muted small">{{ r.deleted.contacts }} contacto(s), {{ r.deleted.conversations }} conversación(es)</div>
                      }
                      @if (r.status === 'rejected' && r.reason) { <div class="muted small">{{ r.reason }}</div> }
                    </td>
                    <td class="actions">
                      @if (r.status === 'pending') {
                        <button class="btn btn-danger btn-sm" type="button" (click)="approve(r)" [disabled]="busyId() === r._id">Borrar datos</button>
                        <button class="btn btn-ghost btn-sm" type="button" (click)="openReject(r)" [disabled]="busyId() === r._id">Rechazar</button>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    </div>

    @if (form(); as f) {
      <app-form-page title="Ficha legal" subtitle="Con estos datos se generan tus tres páginas" backLabel="Páginas legales"
        urlKey="ficha" [dirty]="dirty()" (closed)="closeForm()">
        <div formActions>
          <button class="btn btn-ghost" type="button" (click)="closeForm()">Cancelar</button>
          <button class="btn btn-primary" type="button" (click)="save()" [disabled]="saving()">{{ saving() ? 'Guardando…' : 'Guardar' }}</button>
        </div>

        <div class="form-grid">
          <div class="field">
            <label class="label" for="lg-name">Razón social *</label>
            <input id="lg-name" class="input" [(ngModel)]="f.legalName" maxlength="160" />
          </div>
          <div class="field">
            <label class="label" for="lg-ruc">RUC</label>
            <input id="lg-ruc" class="input" [(ngModel)]="f.ruc" inputmode="numeric" maxlength="11" placeholder="11 dígitos" />
          </div>
          <div class="field wide">
            <label class="label" for="lg-address">Dirección *</label>
            <input id="lg-address" class="input" [(ngModel)]="f.address" maxlength="240" />
          </div>
          <div class="field">
            <label class="label" for="lg-email">Correo de privacidad *</label>
            <input id="lg-email" class="input" type="email" [(ngModel)]="f.privacyEmail" maxlength="160" />
          </div>
          <div class="field">
            <label class="label" for="lg-web">Sitio web</label>
            <input id="lg-web" class="input" type="url" [(ngModel)]="f.website" placeholder="https://" maxlength="240" />
          </div>
          <div class="field">
            <label class="label" for="lg-keep">Meses que conservas los datos *</label>
            <input id="lg-keep" class="input" type="number" min="1" max="120" [(ngModel)]="f.retentionMonths" />
          </div>
          <div class="field wide">
            <label class="check">
              <input type="checkbox" [(ngModel)]="f.enabled" /> Publicar mis páginas legales
            </label>
            @if (f.enabled) {
              <label class="check">
                <input type="checkbox" [(ngModel)]="f.accepted" />
                Revisé el texto y lo adopto como mío. Entiendo que Maya CRM lo ofrece como plantilla y no es asesoría legal.
              </label>
            }
          </div>
        </div>
        @if (formError()) { <p class="form-error" role="alert">{{ formError() }}</p> }

        <section class="preview" aria-labelledby="pv-title">
          <h3 id="pv-title" class="preview-title">
            <lucide-icon [img]="FileText" [size]="16" /> Vista previa del texto que publicarás
          </h3>
          <p class="muted">Léelo antes de aceptar. Se actualiza con lo que escribes arriba.</p>
          <div class="preview-tabs" role="tablist">
            @for (t of previewTabs; track t.key) {
              <button type="button" role="tab" class="btn btn-sm" [class.btn-primary]="previewTab() === t.key"
                [class.btn-ghost]="previewTab() !== t.key" [attr.aria-selected]="previewTab() === t.key"
                (click)="previewTab.set(t.key)">{{ t.label }}</button>
            }
          </div>
          @let d = previewDoc(f);
          <article class="preview-doc" data-testid="legal-preview">
            <h4>{{ d.title }}</h4>
            <p>{{ d.intro }}</p>
            @for (sec of d.sections; track sec.title) {
              <h5>{{ sec.title }}</h5>
              @for (para of sec.paragraphs ?? []; track $index) { <p>{{ para }}</p> }
              @if (sec.items?.length) { <ul>@for (i of sec.items; track $index) { <li>{{ i }}</li> }</ul> }
            }
          </article>
        </section>
      </app-form-page>
    }

    @if (rejecting(); as r) {
      <div class="overlay" (click)="rejecting.set(null)">
        <div class="modal card" role="dialog" aria-modal="true" aria-labelledby="rej-title" (click)="$event.stopPropagation()" appDialogFocus (dialogEscape)="rejecting.set(null)">
          <div class="modal-head">
            <h2 id="rej-title" class="section-title">Rechazar solicitud</h2>
            <button class="btn btn-ghost btn-icon btn-sm" type="button" aria-label="Cerrar" (click)="rejecting.set(null)">
              <lucide-icon [img]="X" [size]="16" />
            </button>
          </div>
          <label class="label" for="rej-reason">Motivo *</label>
          <textarea id="rej-reason" class="textarea" rows="3" maxlength="500" [(ngModel)]="rejectReason" autofocus></textarea>
          <div class="modal-actions">
            <button class="btn btn-ghost" type="button" (click)="rejecting.set(null)">Cancelar</button>
            <button class="btn btn-primary" type="button" (click)="reject(r)" [disabled]="!rejectReason.trim() || busyId() === r._id">Rechazar</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .page { width: 100%; box-sizing: border-box; padding: 32px 40px; }
    .section { padding: 24px; margin-bottom: 24px; }
    .section-head { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; flex-wrap: wrap; }
    .section-icon { width: 40px; height: 40px; border-radius: var(--radius-lg); background: var(--color-bg-app); display: flex; align-items: center; justify-content: center; color: var(--color-brand); }
    .section-title { font-family: var(--font-heading); font-size: 17px; font-weight: 700; margin: 0; }
    .head-action { margin-left: auto; }
    .muted { color: var(--color-text-muted); font-size: 14px; line-height: 1.6; margin: 0 0 8px; }
    .small { font-size: 12px; margin: 4px 0 0; }
    .url-list { list-style: none; padding: 0; margin: 12px 0 0; display: flex; flex-direction: column; gap: 10px; }
    .url-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .url-label { font-weight: 600; font-size: 14px; min-width: 200px; }
    .url-row code { background: var(--color-bg-app); padding: 4px 10px; border-radius: 8px; font-size: 12px; word-break: break-all; }
    .comment { max-width: 280px; white-space: pre-wrap; }
    .actions { white-space: nowrap; text-align: right; }
    .actions .btn + .btn { margin-left: 6px; }
    .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .field { display: flex; flex-direction: column; gap: 6px; }
    .field.wide { grid-column: 1 / -1; }
    .check { display: flex; gap: 10px; align-items: flex-start; font-size: 14px; line-height: 1.5; margin-bottom: 8px; cursor: pointer; }
    .check input { margin-top: 3px; width: 18px; height: 18px; }
    .form-error { color: var(--color-error-text); font-size: 14px; margin-top: 12px; }
    .preview { margin-top: 28px; border-top: 1px solid var(--color-border); padding-top: 20px; }
    .preview-title { font-family: var(--font-heading); font-size: 16px; margin: 0 0 6px; display: flex; align-items: center; gap: 8px; }
    .preview-tabs { display: flex; gap: 8px; flex-wrap: wrap; margin: 12px 0; }
    .preview-doc { background: var(--color-bg-app); border-radius: var(--radius-lg); padding: 24px; max-height: 480px; overflow-y: auto; }
    .preview-doc h4 { font-family: var(--font-heading); font-size: 18px; margin: 0 0 8px; }
    .preview-doc h5 { font-size: 14px; margin: 16px 0 6px; }
    .preview-doc p, .preview-doc li { font-size: 14px; line-height: 1.6; color: var(--color-text-main); margin: 0 0 6px; }
    .preview-doc ul { padding-left: 20px; margin: 0; }
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,0.45); backdrop-filter: blur(3px); display: flex; align-items: center; justify-content: center; z-index: 100; }
    .modal { width: calc(100% - 48px); max-width: 480px; padding: 28px 32px; display: flex; flex-direction: column; gap: 10px; animation: fadeInUp var(--transition-spring); }
    .modal-head { display: flex; align-items: center; justify-content: space-between; }
    .modal-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px; }
    @media (max-width: 768px) {
      .page { padding: 20px 16px; }
      .form-grid { grid-template-columns: 1fr; }
      .url-label { min-width: 0; width: 100%; }
    }
  `],
})
export class LegalSettingsComponent implements OnInit {
  private api = inject(LegalPagesApiService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);

  readonly ShieldCheck = ShieldCheck;
  readonly Copy = Copy;
  readonly ExternalLink = ExternalLink;
  readonly Pencil = Pencil;
  readonly Trash2 = Trash2;
  readonly FileText = FileText;
  readonly X = X;

  readonly state = signal<LegalPagesState | null>(null);
  readonly loadFailed = signal(false);
  readonly requests = signal<DeletionRequest[]>([]);
  readonly requestsState = signal<'loading' | 'ready' | 'error'>('loading');
  readonly previewTab = signal<LegalDocKey>('privacy');
  readonly previewTabs: { key: LegalDocKey; label: string }[] = [
    { key: 'privacy', label: 'Privacidad' },
    { key: 'terms', label: 'Términos' },
    { key: 'deletion', label: 'Eliminación de datos' },
  ];
  readonly published = computed(() => !!this.state()?.profile?.enabled);
  readonly urlRows = computed(() => {
    const u = this.state()?.urls;
    return u
      ? [
          { label: 'Política de privacidad', url: u.privacy },
          { label: 'Términos del servicio', url: u.terms },
          { label: 'Eliminación de datos', url: u.deletion },
        ]
      : [];
  });

  readonly form = signal<LegalProfileInput | null>(null);
  private formSnapshot = '';
  readonly saving = signal(false);
  readonly formError = signal('');
  readonly busyId = signal('');
  readonly rejecting = signal<DeletionRequest | null>(null);
  rejectReason = '';

  ngOnInit() {
    this.load();
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    if (this.rejecting()) this.rejecting.set(null);
  }

  load() {
    this.api.getMine().subscribe({
      next: (s) => this.state.set(s),
      error: () => this.loadFailed.set(true),
    });
    this.loadRequests();
  }

  loadRequests() {
    this.requestsState.set('loading');
    this.api.listRequests().subscribe({
      next: (r) => {
        this.requests.set(r);
        this.requestsState.set('ready');
      },
      error: (err: ApiError) => {
        this.requestsState.set('error');
        this.toast.error(messageOf(err, 'No se pudieron cargar las solicitudes'));
      },
    });
  }

  /** Texto que se publicaría con lo que hay ahora en la ficha (sin guardar). */
  previewDoc(f: LegalProfileInput): LegalDoc {
    const docs = buildTenantLegalDocs({
      slug: this.state()?.slug ?? '',
      name: f.legalName || 'Tu empresa',
      legalName: f.legalName.trim() || '[Razón social]',
      ruc: f.ruc?.trim() || undefined,
      address: f.address.trim() || '[Dirección]',
      privacyEmail: f.privacyEmail.trim() || '[Correo de privacidad]',
      website: f.website?.trim() || undefined,
      retentionMonths: Number(f.retentionMonths) || 1,
      updatedAt: new Date().toISOString(),
    });
    return docs[this.previewTab()];
  }

  dirty(): boolean {
    return !!this.form() && snapshotOf(this.form()) !== this.formSnapshot;
  }

  openForm() {
    const s = this.state();
    if (!s) return;
    const p = s.profile;
    const f: LegalProfileInput = {
      legalName: p?.legalName ?? s.suggested.legalName ?? '',
      ruc: p?.ruc ?? s.suggested.ruc ?? '',
      address: p?.address ?? s.suggested.address ?? '',
      privacyEmail: p?.privacyEmail ?? s.suggested.privacyEmail ?? '',
      website: p?.website ?? '',
      retentionMonths: p?.retentionMonths ?? 24,
      enabled: p?.enabled ?? true,
      // Cada publicación exige volver a aceptar el texto (puede haber cambiado).
      accepted: false,
    };
    this.formSnapshot = snapshotOf(f);
    this.formError.set('');
    this.form.set(f);
  }

  closeForm() {
    this.form.set(null);
  }

  save() {
    const f = this.form();
    if (!f) return;
    if (f.enabled && !f.accepted) {
      const msg = 'Para publicar, confirma que revisaste el texto y lo adoptas como tuyo';
      this.formError.set(msg);
      this.toast.error(msg);
      return;
    }
    const body: LegalProfileInput = {
      legalName: f.legalName.trim(),
      address: f.address.trim(),
      privacyEmail: f.privacyEmail.trim(),
      retentionMonths: Number(f.retentionMonths),
      enabled: f.enabled,
      accepted: f.enabled ? !!f.accepted : undefined,
      ...(f.ruc?.trim() ? { ruc: f.ruc.trim() } : {}),
      ...(f.website?.trim() ? { website: f.website.trim() } : {}),
    };
    this.saving.set(true);
    this.formError.set('');
    this.api.save(body).subscribe({
      next: (s) => {
        this.saving.set(false);
        this.state.set(s);
        this.form.set(null);
        this.toast.success(s.profile?.enabled ? 'Páginas legales publicadas' : 'Ficha guardada sin publicar');
      },
      error: (err: ApiError) => {
        this.saving.set(false);
        const msg = messageOf(err, 'No se pudo guardar la ficha');
        this.formError.set(msg);
        this.toast.error(msg);
      },
    });
  }

  async copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      this.toast.success('URL copiada');
    } catch {
      this.toast.error('No se pudo copiar la URL');
    }
  }

  async approve(r: DeletionRequest) {
    const who = [r.phone, r.email].filter(Boolean).join(' / ');
    const ok = await this.confirm.confirm({
      title: 'Borrar datos del contacto',
      message: `Se borrarán para siempre el contacto, sus oportunidades, sus conversaciones y sus mensajes de ${who}. No se puede deshacer.`,
      confirmText: 'Borrar datos',
      danger: true,
    });
    if (!ok) return;
    this.busyId.set(r._id);
    this.api.approve(r._id).subscribe({
      next: (res) => {
        this.busyId.set('');
        this.replace(res);
        this.toast.success('Datos borrados y solicitud completada');
      },
      error: (err: ApiError) => {
        this.busyId.set('');
        this.toast.error(messageOf(err, 'No se pudo completar la solicitud'));
      },
    });
  }

  openReject(r: DeletionRequest) {
    this.rejectReason = '';
    this.rejecting.set(r);
  }

  reject(r: DeletionRequest) {
    const reason = this.rejectReason.trim();
    if (!reason) return;
    this.busyId.set(r._id);
    this.api.reject(r._id, reason).subscribe({
      next: (res) => {
        this.busyId.set('');
        this.rejecting.set(null);
        this.replace(res);
        this.toast.success('Solicitud rechazada');
      },
      error: (err: ApiError) => {
        this.busyId.set('');
        this.toast.error(messageOf(err, 'No se pudo rechazar la solicitud'));
      },
    });
  }

  label(s: DeletionStatus): string {
    return STATUS_LABEL[s];
  }

  tone(s: DeletionStatus): string {
    return STATUS_TONE[s];
  }

  private replace(updated: DeletionRequest) {
    // Se reemplaza entera: tras el borrado la solicitud ya no trae teléfono ni correo.
    this.requests.update((list) => list.map((x) => (x._id === updated._id ? updated : x)));
  }
}
