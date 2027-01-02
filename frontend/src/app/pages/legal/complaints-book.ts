import { Component, inject, signal, viewChild } from '@angular/core';
import { HttpBackend, HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideAngularModule, CheckCircle2, Printer } from 'lucide-angular';
import { environment } from '../../../environments/environment';
import { COMPANY } from '../../shared/company';
import { SeoService } from '../../shared/seo';
import { SiteFooterComponent } from '../../shared/site-footer';
import { SiteHeaderComponent } from '../../shared/site-header';
import { ToastService } from '../../shared/toast';
import { TurnstileComponent } from '../../shared/turnstile';
import { ComplaintSheetComponent, type ComplaintSheetView } from './complaint-sheet';

export const COMPLAINTS_PATH = 'libro-de-reclamaciones';

const emptyForm = () => ({
  type: 'reclamo' as 'reclamo' | 'queja',
  name: '', docType: 'DNI', docNumber: '', address: '', email: '', phone: '',
  isMinor: false, guardianName: '', guardianAddress: '', guardianPhone: '', guardianEmail: '',
  goodType: 'servicio' as 'servicio' | 'producto', goodDescription: '',
  amount: null as number | null, currency: 'PEN' as 'PEN' | 'USD',
  detail: '', request: '', accepted: false,
});

/**
 * Libro de Reclamaciones virtual de Maya CRM (HU136), según el D.S.
 * 011-2011-PCM y la Ley 31435: propio, con los campos del Anexo I, hoja
 * numerada que se imprime y copia automática por correo.
 */
@Component({
  selector: 'app-complaints-book',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule, TurnstileComponent, SiteHeaderComponent, SiteFooterComponent, ComplaintSheetComponent],
  template: `
    <app-site-header />
    <main class="wrap">
      @if (created(); as c) {
        <section class="done" role="status" data-test="registrada">
          <lucide-icon [img]="CheckCircle2" [size]="40" aria-hidden="true" />
          <h1>Hoja N.º {{ c.code }} registrada</h1>
          <p>
            @if (c.copySent) { Enviamos la copia a <strong>{{ c.consumer.email }}</strong>. }
            @else { No pudimos enviarte la copia por correo. Tu hoja sí quedó registrada: imprímela o guárdala ahora. }
            Te responderemos por escrito en un máximo de 15 días hábiles.
          </p>
          <div class="done-actions">
            <button type="button" class="btn btn-primary btn-lg" (click)="print()"><lucide-icon [img]="Printer" [size]="18" /> Imprimir o guardar en PDF</button>
            <a class="btn btn-secondary btn-lg" routerLink="/">Volver al inicio</a>
          </div>
        </section>
        <app-complaint-sheet [sheet]="c" />
      } @else {
        <header class="head">
          <h1>Libro de Reclamaciones</h1>
          <p>Conforme a lo establecido en el Código de Protección y Defensa del Consumidor, contamos con un Libro de Reclamaciones virtual a tu disposición. Te respondemos en un máximo de 15 días hábiles.</p>
          <p class="prov" data-test="proveedor-libro"><strong>{{ company.legalName }}</strong>@if (company.ruc) { · RUC {{ company.ruc }} }<br />{{ company.address }}</p>
        </header>

        <form (ngSubmit)="submit()" novalidate>
          <fieldset class="types">
            <legend class="sr-only">Tipo de registro</legend>
            <label class="type" [class.on]="f.type === 'reclamo'">
              <input type="radio" name="type" value="reclamo" [(ngModel)]="f.type" />
              <span><strong>Reclamo</strong>No estoy conforme con el producto o servicio.</span>
            </label>
            <label class="type" [class.on]="f.type === 'queja'">
              <input type="radio" name="type" value="queja" [(ngModel)]="f.type" />
              <span><strong>Queja</strong>Me molesta la atención, no el producto o servicio.</span>
            </label>
          </fieldset>

          <fieldset class="card">
            <legend>1. Tus datos</legend>
            <div class="grid">
              <label class="wide">Nombre completo
                <input class="input" name="name" autocomplete="name" maxlength="160" [(ngModel)]="f.name" /></label>
              <label>Documento
                <select class="select" name="docType" [(ngModel)]="f.docType">
                  <option value="DNI">DNI</option><option value="CE">Carné de extranjería</option>
                  <option value="PASAPORTE">Pasaporte</option><option value="RUC">RUC</option>
                </select></label>
              <label>Número
                <input class="input" name="docNumber" maxlength="15" [(ngModel)]="f.docNumber" /></label>
              <label class="wide">Domicilio
                <input class="input" name="address" autocomplete="street-address" maxlength="240" [(ngModel)]="f.address" /></label>
              <label>Correo
                <input class="input" name="email" type="email" autocomplete="email" maxlength="160" [(ngModel)]="f.email" /></label>
              <label><span>Teléfono <small>(opcional)</small></span>
                <input class="input" name="phone" type="tel" autocomplete="tel" maxlength="32" [(ngModel)]="f.phone" /></label>
              <label class="wide check"><input type="checkbox" name="isMinor" [(ngModel)]="f.isMinor" /> Soy menor de edad</label>
              @if (f.isMinor) {
                <p class="wide hint">Datos de tu padre, madre o representante</p>
                <label class="wide">Su nombre completo
                  <input class="input" name="guardianName" maxlength="160" [(ngModel)]="f.guardianName" /></label>
                <label class="wide">Su domicilio
                  <input class="input" name="guardianAddress" maxlength="240" [(ngModel)]="f.guardianAddress" /></label>
                <label>Su correo
                  <input class="input" name="guardianEmail" type="email" maxlength="160" [(ngModel)]="f.guardianEmail" /></label>
                <label>Su teléfono
                  <input class="input" name="guardianPhone" type="tel" maxlength="32" [(ngModel)]="f.guardianPhone" /></label>
              }
            </div>
          </fieldset>

          <fieldset class="card">
            <legend>2. Qué contrataste</legend>
            <div class="grid">
              <label>Tipo
                <select class="select" name="goodType" [(ngModel)]="f.goodType">
                  <option value="servicio">Servicio</option><option value="producto">Producto</option>
                </select></label>
              <div class="amount">
                <label><span>Monto reclamado <small>(opcional)</small></span>
                  <input class="input" name="amount" type="number" inputmode="decimal" min="0" step="0.01" [(ngModel)]="f.amount" /></label>
                <label>Moneda
                  <select class="select" name="currency" [(ngModel)]="f.currency"><option value="PEN">S/</option><option value="USD">US$</option></select></label>
              </div>
              <label class="wide">Descripción
                <input class="input" name="goodDescription" maxlength="500" placeholder="Por ejemplo: plan Recepción IA mensual" [(ngModel)]="f.goodDescription" /></label>
            </div>
          </fieldset>

          <fieldset class="card">
            <legend>3. Qué pasó y qué pides</legend>
            <div class="grid">
              <label class="wide">Detalle
                <textarea class="textarea" name="detail" rows="5" maxlength="4000" [(ngModel)]="f.detail"></textarea></label>
              <label class="wide"><span>Pedido @if (f.type === 'queja') { <small>(opcional)</small> }</span>
                <textarea class="textarea" name="request" rows="3" maxlength="2000" [(ngModel)]="f.request"></textarea></label>
            </div>
          </fieldset>

          <label class="check"><input type="checkbox" name="accepted" [(ngModel)]="f.accepted" /> Confirmo que los datos son correctos y estoy conforme con los términos de mi reclamo o queja.</label>
          @if (siteKey) { <app-turnstile #captchaBox [siteKey]="siteKey" (token)="captcha.set($event)" /> }
          @if (formError()) { <p class="error" role="alert">{{ formError() }}</p> }
          <button class="btn btn-primary btn-lg" type="submit" [disabled]="sending()">{{ sending() ? 'Enviando…' : 'Enviar hoja de reclamación' }}</button>
          <p class="legal">
            La formulación del reclamo no impide acudir a otras vías de solución de controversias ni es requisito previo para interponer una denuncia ante el INDECOPI.
            Usamos tus datos solo para atenderte: <a routerLink="/privacidad">Política de privacidad</a>.
          </p>
        </form>
      }
    </main>
    <app-site-footer />
  `,
  styles: [
    `
      :host { display: block; min-height: 100vh; min-height: 100dvh; background: var(--color-bg-app); }
      .wrap { width: 100%; max-width: 760px; margin: 0 auto; padding: 40px 24px 64px; box-sizing: border-box; }
      h1 { font-family: var(--font-heading); font-size: clamp(34px, 5.4vw, 60px); font-weight: 800; letter-spacing: -0.03em; line-height: 1; color: var(--color-ink); margin: 0 0 16px; text-wrap: balance; }
      .head p { margin: 0 0 12px; line-height: 1.65; color: var(--color-text-muted); }
      .head .prov { margin-bottom: 28px; font-size: 14px; color: var(--color-text-main); }
      form { display: grid; gap: 20px; }
      fieldset { border: 0; margin: 0; min-width: 0; }
      fieldset.card:hover { transform: none; box-shadow: var(--shadow-sm); }
      legend { float: left; width: 100%; font-family: var(--font-heading); font-weight: 600; font-size: 18px; margin-bottom: 16px; padding: 0; }
      .grid { clear: both; display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
      .wide { grid-column: 1 / -1; }
      .grid label, .amount label { display: grid; gap: 6px; align-content: start; font-size: 13.5px; font-weight: 600; min-width: 0; }
      small { font-weight: 400; color: var(--color-text-muted); font-size: 13px; }
      .amount { display: grid; grid-template-columns: 1fr 96px; gap: 10px; }
      .hint { margin: 4px 0 0; font-size: 14px; color: var(--color-text-muted); }
      .types { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; padding: 0; }
      .type { display: flex; gap: 12px; align-items: flex-start; padding: 20px 24px; border: 2px solid var(--color-border); border-radius: var(--radius-lg); background: var(--color-white); cursor: pointer; }
      .type.on { border-color: var(--color-brand); background: var(--color-brand-light); }
      .type:focus-within { box-shadow: 0 0 0 4px var(--color-brand-light); }
      .type span { display: grid; gap: 4px; font-size: 14px; line-height: 1.5; color: var(--color-text-muted); }
      .type strong { font-family: var(--font-heading); font-size: 16px; color: var(--color-text-main); }
      input[type='radio'], input[type='checkbox'] { accent-color: var(--color-brand); width: 18px; height: 18px; flex: none; margin: 2px 0 0; }
      .check, .grid label.check { display: flex; gap: 10px; align-items: flex-start; font-size: 14px; font-weight: 400; line-height: 1.5; cursor: pointer; }
      .error { margin: 0; color: var(--color-error); font-size: 14px; font-weight: 600; }
      form > .btn { justify-self: start; }
      .legal { margin: 0; font-size: 13px; line-height: 1.6; color: var(--color-text-muted); }
      .legal a { color: var(--color-brand); }
      .done { text-align: center; margin-bottom: 32px; }
      .done lucide-icon { color: var(--color-success); }
      .done p { line-height: 1.65; color: var(--color-text-muted); max-width: 54ch; margin: 0 auto 20px; }
      .done-actions { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }
      .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
      @media (max-width: 600px) {
        .wrap { padding: 28px 16px 48px; }
        .grid, .types { grid-template-columns: 1fr; }
        fieldset.card { padding: 20px 16px; }
        form > .btn, .done-actions .btn { width: 100%; }
      }
      @media print { :host { background: var(--color-white); min-height: 0; } .done { display: none; } .wrap { padding: 0; max-width: none; } }
    `,
  ],
})
export class ComplaintsBookComponent {
  /** Sin interceptores: es un formulario público, no lleva la sesión. */
  private http = new HttpClient(inject(HttpBackend));
  private toast = inject(ToastService);
  private captchaBox = viewChild<TurnstileComponent>('captchaBox');

  readonly CheckCircle2 = CheckCircle2;
  readonly Printer = Printer;
  readonly company = COMPANY;
  readonly siteKey = environment.turnstileSiteKey;
  readonly f = emptyForm();
  readonly captcha = signal<string | null>(null);
  readonly sending = signal(false);
  readonly formError = signal('');
  readonly created = signal<(ComplaintSheetView & { copySent: boolean }) | null>(null);

  constructor() {
    const seo = inject(SeoService);
    const site = environment.siteUrl.replace(/\/$/, '');
    const title = 'Libro de Reclamaciones — Maya CRM';
    const description = 'Libro de Reclamaciones virtual de Maya CRM: registra un reclamo o una queja y recibe tu copia por correo. Respuesta en un máximo de 15 días hábiles.';
    seo.apply({ title, description, path: `/${COMPLAINTS_PATH}`, siteUrl: environment.siteUrl });
    seo.setJsonLd('webpage', {
      '@context': 'https://schema.org', '@type': 'WebPage', name: title, description,
      url: `${site}/${COMPLAINTS_PATH}`, inLanguage: 'es',
      publisher: { '@type': 'Organization', name: 'Maya CRM', url: site },
    });
  }

  /** Primer dato que falta; el formato fino lo valida la API. */
  private missing(): string {
    const f = this.f;
    const checks: [boolean, string][] = [
      [!f.name.trim(), 'Escribe tu nombre completo'],
      [!f.docNumber.trim(), 'Escribe tu número de documento'],
      [!f.address.trim(), 'Escribe tu domicilio'],
      [!/^\S+@\S+\.\S+$/.test(f.email.trim()), 'Escribe un correo válido: ahí te enviamos la copia y la respuesta'],
      [f.isMinor && !(f.guardianName.trim() && f.guardianAddress.trim() && f.guardianPhone.trim() && f.guardianEmail.trim()), 'Completa los datos de tu padre, madre o representante'],
      [!f.goodDescription.trim(), 'Describe el producto o servicio'],
      [!f.detail.trim(), 'Cuéntanos qué pasó'],
      [f.type === 'reclamo' && !f.request.trim(), 'Escribe qué solución pides'],
      [!f.accepted, 'Confirma que los datos de tu hoja son correctos'],
      [!!this.siteKey && !this.captcha(), 'Espera a que termine la verificación de seguridad'],
    ];
    return checks.find(([bad]) => bad)?.[1] ?? '';
  }

  submit(): void {
    if (this.sending()) return;
    const missing = this.missing();
    this.formError.set(missing);
    if (missing) {
      this.toast.error(missing);
      return;
    }
    const f = this.f;
    const guardian = f.isMinor
      ? { guardianName: f.guardianName, guardianAddress: f.guardianAddress, guardianPhone: f.guardianPhone, guardianEmail: f.guardianEmail }
      : {};
    this.sending.set(true);
    this.http
      .post<ComplaintSheetView & { copySent: boolean }>(`${environment.apiUrl}/public/complaints`, {
        type: f.type, name: f.name, docType: f.docType, docNumber: f.docNumber.trim(), address: f.address, email: f.email,
        phone: f.phone.trim() || undefined, isMinor: f.isMinor, ...guardian,
        goodType: f.goodType, goodDescription: f.goodDescription,
        amount: f.amount ?? undefined, currency: f.amount == null ? undefined : f.currency,
        detail: f.detail, request: f.request.trim() || undefined, accepted: f.accepted,
        captchaToken: this.captcha() ?? undefined,
      })
      .subscribe({
        next: (r) => {
          this.sending.set(false);
          this.created.set(r);
          this.toast.success('Hoja de reclamación registrada');
          window.scrollTo(0, 0);
        },
        error: (err: { error?: { message?: string | string[] } }) => {
          this.sending.set(false);
          const m = err.error?.message;
          const msg = (Array.isArray(m) ? m[0] : m) || 'No se pudo registrar tu hoja. Inténtalo de nuevo.';
          this.formError.set(msg);
          this.toast.error(msg);
          // Cada token de Turnstile vale una vez.
          this.captchaBox()?.reset();
        },
      });
  }

  print(): void {
    window.print();
  }
}
