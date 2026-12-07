import { Component, RESPONSE_INIT, computed, inject, signal, viewChild } from '@angular/core';
import { HttpBackend, HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LucideAngularModule, CheckCircle2, Clock, XCircle } from 'lucide-angular';
import { environment } from '../../../environments/environment';
import { SeoService } from '../../shared/seo';
import { ToastService } from '../../shared/toast';
import { TurnstileComponent } from '../../shared/turnstile';
import type { LegalDocKey } from './legal.data';
import { PublicLegalProfile, TENANT_LEGAL_SEGMENT, buildTenantLegalDocs } from './tenant-legal.data';
import { LEGAL_UNAVAILABLE, type DeletionStatusView } from './tenant-legal.resolver';

const STATUS_LABEL: Record<DeletionStatusView['status'], string> = {
  pending: 'En revisión',
  done: 'Completada',
  rejected: 'Rechazada',
};

/**
 * Páginas legales de una empresa (HU105): privacidad, términos y eliminación
 * de datos, con el formulario de solicitud y la consulta de su estado. Se
 * pintan en el servidor para que Meta las lea sin JavaScript.
 */
@Component({
  selector: 'app-tenant-legal',
  standalone: true,
  imports: [RouterLink, FormsModule, LucideAngularModule, TurnstileComponent],
  template: `
    @if (profile(); as p) {
      <header class="lg-header">
        <div class="lg-wrap"><span class="lg-brand">{{ p.name }}</span></div>
      </header>

      <main class="lg-wrap lg-main animate-fade-in">
        @if (isStatus()) {
          <h1>Estado de tu solicitud</h1>
          @if (statusView(); as s) {
            <section class="card lg-section lg-status">
              <lucide-icon [img]="statusIcon(s.status)" [size]="28" aria-hidden="true" />
              <div>
                <p class="lg-status-label">{{ statusLabel(s.status) }}</p>
                <p>Código <strong>{{ s.code }}</strong> · recibida el {{ date(s.createdAt) }}
                  @if (s.resolvedAt) { · resuelta el {{ date(s.resolvedAt) }} }
                </p>
              </div>
            </section>
          } @else {
            <section class="card lg-section"><p>No encontramos una solicitud con ese código.</p></section>
          }
        } @else {
          @let d = doc()!;
          <h1>{{ d.title }}</h1>
          @if (d.updated) { <p class="lg-updated">Última actualización: {{ d.updated }}</p> }
          <p class="lg-intro">{{ d.intro }}</p>

          @for (s of d.sections; track s.title) {
            <section class="card lg-section">
              <h2>{{ s.title }}</h2>
              @for (para of s.paragraphs ?? []; track $index) { <p>{{ para }}</p> }
              @if (s.items?.length) {
                <ul>@for (i of s.items; track $index) { <li>{{ i }}</li> }</ul>
              }
            </section>
          }

          @if (docKey() === 'deletion') {
            <section class="card lg-section" aria-labelledby="del-form-title">
              <h2 id="del-form-title">Solicitar la eliminación de mis datos</h2>
              @if (created(); as c) {
                <div class="lg-done" role="status">
                  <p><strong>Recibimos tu solicitud.</strong> Tu código de seguimiento es <strong>{{ c }}</strong>.</p>
                  <p><a [routerLink]="['/l', p.slug, 'eliminacion-datos', 'estado', c]">Consultar el estado</a></p>
                </div>
              } @else {
                <form class="lg-form" (ngSubmit)="submit()">
                  <label class="label" for="del-phone">Teléfono con el que nos escribiste</label>
                  <input id="del-phone" class="input" name="phone" type="tel" autocomplete="tel" [(ngModel)]="phone" placeholder="+51 999 999 999" />
                  <label class="label" for="del-email">Correo (opcional si diste el teléfono)</label>
                  <input id="del-email" class="input" name="email" type="email" autocomplete="email" [(ngModel)]="email" />
                  <label class="label" for="del-comment">Comentario (opcional)</label>
                  <textarea id="del-comment" class="textarea" name="comment" rows="3" maxlength="1000" [(ngModel)]="comment"></textarea>
                  @if (siteKey) {
                    <app-turnstile #captchaBox [siteKey]="siteKey" (token)="captcha.set($event)" />
                  }
                  @if (formError()) { <p class="lg-error" role="alert">{{ formError() }}</p> }
                  <button class="btn btn-primary" type="submit" [disabled]="sending() || !canSubmit()">
                    {{ sending() ? 'Enviando…' : 'Enviar solicitud' }}
                  </button>
                </form>
              }
            </section>
          }

          <section class="card lg-section">
            <h2>Contacto</h2>
            <p>
              {{ p.legalName }}@if (p.ruc) { · RUC {{ p.ruc }} } · {{ p.address }}<br />
              Correo: <a [href]="'mailto:' + p.privacyEmail">{{ p.privacyEmail }}</a>
              @if (p.website) { · <a [href]="p.website" rel="noopener">{{ p.website }}</a> }
            </p>
          </section>
        }

        <nav class="lg-nav" aria-label="Documentos legales">
          <a [routerLink]="['/l', p.slug, seg.privacy]">Política de privacidad</a>
          <a [routerLink]="['/l', p.slug, seg.terms]">Términos del servicio</a>
          <a [routerLink]="['/l', p.slug, seg.deletion]">Eliminación de datos</a>
        </nav>
        <p class="lg-powered">Atención gestionada con Maya CRM.</p>
      </main>
    } @else {
      <main class="lg-wrap lg-main">
        <h1>Página no disponible</h1>
        @if (unavailable) {
          <p class="lg-intro">No pudimos cargar esta página en este momento. Vuelve a intentarlo en unos minutos.</p>
        } @else {
          <p class="lg-intro">Esta empresa no tiene publicadas sus páginas legales.</p>
        }
      </main>
    }
  `,
  styles: [
    `
      :host { display: block; min-height: 100vh; min-height: 100dvh; background: var(--color-bg-app); }
      .lg-wrap { width: 100%; max-width: 820px; margin: 0 auto; padding: 0 24px; box-sizing: border-box; }
      .lg-header { background: var(--color-white); border-bottom: 1px solid var(--color-border); padding: 18px 0; }
      .lg-brand { font-family: var(--font-heading); font-weight: 700; font-size: 18px; color: var(--color-text-main); }
      .lg-main { padding-top: 40px; padding-bottom: 64px; }
      h1 { font-family: var(--font-heading); font-size: 32px; color: var(--color-text-main); margin: 0 0 8px; }
      .lg-updated { color: var(--color-text-muted); font-size: 13px; margin: 0 0 24px; }
      .lg-intro { color: var(--color-text-main); line-height: 1.7; margin: 0 0 24px; }
      .lg-section { padding: 24px; margin-bottom: 16px; }
      h2 { font-family: var(--font-heading); font-size: 18px; color: var(--color-text-main); margin: 0 0 12px; }
      p, li { color: var(--color-text-main); line-height: 1.7; font-size: 15px; }
      p { margin: 0 0 10px; }
      ul { margin: 0; padding-left: 20px; }
      li { margin-bottom: 6px; }
      a { color: var(--color-brand); }
      .lg-form { display: flex; flex-direction: column; gap: 8px; }
      .lg-form .btn { align-self: flex-start; margin-top: 8px; }
      .lg-error { color: var(--color-error); font-size: 14px; margin: 4px 0 0; }
      .lg-done p { margin-bottom: 6px; }
      .lg-status { display: flex; gap: 16px; align-items: center; color: var(--color-brand); }
      .lg-status-label { font-family: var(--font-heading); font-weight: 700; font-size: 18px; margin: 0; }
      .lg-nav { display: flex; flex-wrap: wrap; gap: 20px; margin-top: 32px; font-size: 14px; }
      .lg-powered { margin-top: 16px; font-size: 12px; color: var(--color-text-muted); }
    `,
  ],
})
export class TenantLegalComponent {
  private route = inject(ActivatedRoute);
  private seo = inject(SeoService);
  private toast = inject(ToastService);
  private http = new HttpClient(inject(HttpBackend));
  private responseInit = inject(RESPONSE_INIT, { optional: true });
  private captchaBox = viewChild<TurnstileComponent>('captchaBox');

  readonly seg = TENANT_LEGAL_SEGMENT;
  readonly siteKey = environment.turnstileSiteKey;
  readonly CheckCircle2 = CheckCircle2;

  private readonly resolved = this.route.snapshot.data['profile'] as PublicLegalProfile | null | typeof LEGAL_UNAVAILABLE | undefined;
  /** La API falló por otra causa que "no existe" (se responde 503, no 404). */
  readonly unavailable = this.resolved === LEGAL_UNAVAILABLE;
  readonly profile = signal<PublicLegalProfile | null>(
    this.resolved && this.resolved !== LEGAL_UNAVAILABLE ? this.resolved : null,
  );
  readonly docKey = signal<LegalDocKey>(this.route.snapshot.data['doc'] as LegalDocKey);
  readonly isStatus = signal<boolean>(!!this.route.snapshot.data['statusPage']);
  readonly statusView = signal<DeletionStatusView | null>(this.route.snapshot.data['status'] ?? null);
  readonly doc = computed(() => {
    const p = this.profile();
    return p ? buildTenantLegalDocs(p)[this.docKey()] : null;
  });

  phone = '';
  email = '';
  comment = '';
  readonly captcha = signal<string | null>(null);
  readonly sending = signal(false);
  readonly created = signal<string | null>(null);
  readonly formError = signal('');

  constructor() {
    const p = this.profile();
    if (this.unavailable) {
      if (this.responseInit) this.responseInit.status = 503;
    } else if (!p || (this.isStatus() && !this.statusView())) {
      if (this.responseInit) this.responseInit.status = 404;
    }
    const d = this.doc();
    const slug = this.route.snapshot.paramMap.get('slug') ?? '';
    this.seo.apply({
      title: p && d ? `${d.title} — ${p.name}` : 'Página no disponible',
      description: d?.intro.slice(0, 155) ?? '',
      path: `/l/${encodeURIComponent(slug)}/${this.seg[this.docKey()]}`,
      siteUrl: environment.siteUrl,
      siteName: p?.name,
    });
  }

  canSubmit(): boolean {
    const hasId = !!this.phone.trim() || !!this.email.trim();
    return hasId && (!this.siteKey || !!this.captcha());
  }

  submit() {
    const p = this.profile();
    if (!p || !this.canSubmit()) return;
    this.sending.set(true);
    this.formError.set('');
    this.http
      .post<{ code: string }>(`${environment.apiUrl}/public/legal/${encodeURIComponent(p.slug)}/data-deletion`, {
        phone: this.phone.trim() || undefined,
        email: this.email.trim() || undefined,
        comment: this.comment.trim() || undefined,
        captchaToken: this.captcha() ?? undefined,
      })
      .subscribe({
        next: (res) => {
          this.sending.set(false);
          this.created.set(res.code);
          this.toast.success('Solicitud enviada');
        },
        error: (err: { error?: { message?: string | string[] } }) => {
          this.sending.set(false);
          const m = err.error?.message;
          const msg = (Array.isArray(m) ? m[0] : m) || 'No se pudo enviar la solicitud';
          this.formError.set(msg);
          this.toast.error(msg);
          // Cada token de Turnstile vale una vez.
          this.captcha.set(null);
          this.captchaBox()?.reset();
        },
      });
  }

  statusLabel(s: DeletionStatusView['status']): string {
    return STATUS_LABEL[s];
  }

  statusIcon(s: DeletionStatusView['status']) {
    return s === 'done' ? CheckCircle2 : s === 'rejected' ? XCircle : Clock;
  }

  date(iso: string): string {
    return new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Lima' }).format(new Date(iso));
  }
}
