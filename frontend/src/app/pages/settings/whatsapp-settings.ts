import { Component, computed, inject, signal, OnInit, OnDestroy, HostListener } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  LucideAngularModule, MessageSquare, CheckCircle2, RefreshCw, Save, WifiOff,
  Eye, EyeOff, Plus, Trash2, Smartphone, Pencil, Star, Link, Copy, Phone, TrendingUp, AlertTriangle, Users, Info, XCircle,
} from 'lucide-angular';
import { CallSettingsComponent } from './call-settings';
import { WaSetupChecklistComponent } from './wa-setup-checklist';
import { ChannelConnectWizardComponent } from '../../shared/channel-connect-wizard';
import { ToastService } from '../../shared/toast';
import { ConfirmService } from '../../shared/confirm';
import { AccountsApiService } from '../../core/api/accounts-api.service';
import { AdAccountOption, WaAccount, WaPendingSignup, WaSignupEventPayload, WaStatus, WaTestResult, WebhookConfig, blankWaAccount } from '../../shared/models/accounts.model';
import { AuthService } from '../../auth/auth.service';
import { LegalPagesApiService, LegalPagesState } from '../../core/api/legal-pages-api.service';

declare const FB: any;

@Component({
  selector: 'app-whatsapp-settings',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, DatePipe, RouterLink, CallSettingsComponent, WaSetupChecklistComponent, ChannelConnectWizardComponent],
  template: `
    <!-- WhatsApp Accounts Card -->
    <div class="section-card">
      <div class="section-header">
        <div class="section-icon">
          <lucide-icon [img]="MessageSquare" [size]="22" style="color: #16A34A;"></lucide-icon>
        </div>
        <div>
          <h2 class="section-title">WhatsApp</h2>
          <p class="section-desc">Conecta uno o varios números con la API oficial de WhatsApp (Cloud API). La cuenta predeterminada se usa para campañas y envíos.</p>
        </div>
      </div>

      @if (!accForm()) {
        <button class="btn btn-primary" style="margin-bottom:20px" [disabled]="connectingWa()" (click)="connectWhatsApp()">
          <lucide-icon [img]="Smartphone" [size]="16"></lucide-icon>
          {{ connectingWa() ? 'Conectando…' : 'Conectar con WhatsApp' }}
        </button>
        <button class="btn btn-secondary" style="margin: 0 0 20px 8px" [disabled]="connectingWa()" (click)="connectWhatsApp(true)"
          title="El número sigue funcionando en la app WhatsApp Business del celular y además en Maya">
          <lucide-icon [img]="Smartphone" [size]="16"></lucide-icon>
          Conectar número de la app WhatsApp Business
        </button>
        <p class="es-hint" data-testid="es-hint">
          <lucide-icon [img]="Info" [size]="14" aria-hidden="true"></lucide-icon>
          <span>Se abre una ventana de Meta. En la última pantalla pulsa <strong>«Ir a la configuración de la función»</strong> para terminar. El método de pago lo agregas después. Te recomendamos <strong>no marcar</strong> «Indica a Meta que identifique automáticamente los eventos» si usarás las conversiones de Maya.</span>
        </p>
        @if (pendingSignup(); as p) {
          <div class="es-pending" role="status" data-testid="es-pending">
            <lucide-icon [img]="AlertTriangle" [size]="18" aria-hidden="true"></lucide-icon>
            <div class="es-pending-txt">
              <strong>Falta un paso para conectar tu WhatsApp</strong>
              <span>Meta {{ p.metaConfirmed ? 'confirmó' : 'creó' }} tu cuenta, pero la ventana se cerró antes de terminar. Pulsa «Terminar conexión» y elige la misma cuenta y número.</span>
            </div>
            <div class="es-pending-actions">
              <button class="btn btn-primary btn-sm" [disabled]="connectingWa()" (click)="connectWhatsApp(!!p.coexistence)">Terminar conexión</button>
              <button class="btn btn-ghost btn-sm" (click)="dismissPending()">Descartar</button>
            </div>
          </div>
        }
        @if (accountsLoading()) {
          <div class="loading-row">
            <lucide-icon [img]="RefreshCw" [size]="20" class="spin"></lucide-icon> Cargando cuentas…
          </div>
        } @else if (accounts().length === 0) {
          <div class="empty-accounts">
            <lucide-icon [img]="Smartphone" [size]="28" [strokeWidth]="1.5" style="color: var(--color-text-muted);"></lucide-icon>
            <p>Aún no hay cuentas de WhatsApp.</p>
          </div>
        } @else {
          <div class="acc-list">
            @for (acc of accounts(); track acc._id) {
              <div class="acc-card">
                <div class="acc-card-head">
                  <div class="acc-id">
                    <span class="account-label">{{ acc.label }}</span>
                    @if (acc.isDefault) {
                      <span class="badge-default"><lucide-icon [img]="Star" [size]="11"></lucide-icon> Predeterminada</span>
                    }
                    <span class="account-sub">Cloud API{{ acc.phoneNumber ? ' · ' + acc.phoneNumber : '' }}</span>
                  </div>
                  <div class="acc-card-actions">
                    @if (!acc.isDefault) {
                      <button class="btn btn-sm btn-ghost btn-icon" (click)="setDefault(acc)" title="Marcar como predeterminada">
                        <lucide-icon [img]="Star" [size]="14"></lucide-icon>
                      </button>
                    }
                    @if (acc.tokenExpiresAt) {
                      <button class="btn btn-sm btn-ghost btn-icon" (click)="renewWaToken(acc)" title="Renovar token">
                        <lucide-icon [img]="RefreshCw" [size]="14" style="color: var(--color-brand);"></lucide-icon>
                      </button>
                    }
                    <button class="btn btn-sm btn-ghost btn-icon" (click)="configureWebhook(acc)" [disabled]="webhookLoading() === acc._id" title="Suscribir webhook">
                      <lucide-icon [img]="Link" [size]="14" [class.spin]="webhookLoading() === acc._id"></lucide-icon>
                    </button>
                    <button class="btn btn-sm btn-ghost btn-icon" (click)="checkStatus(acc)" title="Verificar estado">
                      <lucide-icon [img]="RefreshCw" [size]="14"></lucide-icon>
                    </button>
                    <button class="btn btn-sm btn-ghost btn-icon" (click)="callSettings.set(acc)" title="Llamadas" aria-label="Configurar llamadas">
                      <lucide-icon [img]="Phone" [size]="14"></lucide-icon>
                    </button>
                    <button class="btn btn-sm btn-ghost btn-icon" (click)="toggleTest(acc)" title="Probar envío">
                      <lucide-icon [img]="MessageSquare" [size]="14"></lucide-icon>
                    </button>
                    <button class="btn btn-sm btn-ghost btn-icon" (click)="editAccount(acc)" title="Editar">
                      <lucide-icon [img]="Pencil" [size]="14"></lucide-icon>
                    </button>
                    <button class="btn btn-sm btn-ghost btn-icon" (click)="deleteAccount(acc)" title="Eliminar">
                      <lucide-icon [img]="Trash2" [size]="14" style="color: var(--color-error-text);"></lucide-icon>
                    </button>
                  </div>
                </div>

                @if (statusMap()[acc._id]) {
                  <div class="acc-status" [class.ok]="statusMap()[acc._id].connected">
                    @if (statusMap()[acc._id].connected) {
                      <lucide-icon [img]="CheckCircle2" [size]="13"></lucide-icon> Conectado
                    } @else {
                      <lucide-icon [img]="WifiOff" [size]="13"></lucide-icon> Desconectado
                    }
                    {{ statusMap()[acc._id].state ? '· ' + statusMap()[acc._id].state : '' }}
                    {{ statusMap()[acc._id].error || '' }}
                  </div>
                }

                @if (acc.tokenExpiresAt) {
                  <div class="webhook-hint">
                    <span>Token vence:</span> {{ acc.tokenExpiresAt | date:'d MMM y' }}
                  </div>
                }

                <!-- Test panel -->
                @if (testActiveId() === acc._id) {
                  <div class="acc-panel">
                    <div class="test-row">
                      <input class="input" [(ngModel)]="testPhone" placeholder="51999999999 (con código de país)" style="flex:1" />
                      <button class="btn btn-secondary btn-sm" (click)="testAccount(acc)" [disabled]="testLoading()">
                        @if (testLoading()) { <lucide-icon [img]="RefreshCw" [size]="13" class="spin"></lucide-icon> }
                        @else { <lucide-icon [img]="MessageSquare" [size]="13"></lucide-icon> }
                        Enviar prueba
                      </button>
                    </div>
                    @if (testResult()) {
                      <div [class]="testResult()!.success ? 'success-box' : 'error-box'" style="margin-top:10px;font-size:13px">
                        @if (testResult()!.success) { <lucide-icon [img]="CheckCircle2" [size]="14" aria-hidden="true"></lucide-icon> Enviado a {{ testResult()!.formattedPhone }} }
                        @else { <lucide-icon [img]="XCircle" [size]="14" aria-hidden="true"></lucide-icon> {{ testResult()!.error }} }
                      </div>
                    }
                  </div>
                }

                @if (acc.hasToken && acc.waBusinessAccountId) {
                  <app-wa-setup-checklist [account]="acc" (changed)="replaceAccount($event)" />
                }

                <div class="webhook-hint">
                  <span>Webhook entrante:</span>
                  <code>{{ webhookUrl(acc) }}</code>
                  <button class="btn btn-sm btn-ghost btn-icon" (click)="copy(webhookUrl(acc), 'URL del webhook copiada')" title="Copiar URL del webhook">
                    <lucide-icon [img]="Copy" [size]="13"></lucide-icon>
                  </button>
                </div>

                <!-- Cuenta con app de Meta propia: URLs legales que pide Meta (HU105) -->
                @if (isAdmin() && !acc.tokenExpiresAt && legal()) {
                  <div class="legal-urls" [attr.data-testid]="'legal-urls-' + acc._id">
                    @if (legalPublished()) {
                      @for (u of legalRows(); track u.label) {
                        <div class="webhook-hint">
                          <span>{{ u.label }}:</span>
                          <code>{{ u.url }}</code>
                          <button class="btn btn-sm btn-ghost btn-icon" (click)="copy(u.url, u.label + ' copiada')" [attr.aria-label]="'Copiar ' + u.label" [title]="'Copiar ' + u.label">
                            <lucide-icon [img]="Copy" [size]="13"></lucide-icon>
                          </button>
                        </div>
                      }
                    } @else {
                      <div class="webhook-hint legal-warn">
                        Tu app de Meta necesita URL de privacidad, términos y eliminación de datos.
                        <a routerLink="/settings/legal">Genéralas en Páginas legales</a>
                      </div>
                    }
                  </div>
                }

                <!-- Conversiones a Meta Ads (HU109) -->
                <div class="meta-conv" [attr.data-testid]="'meta-conv-' + acc._id">
                  <div class="meta-conv-head">
                    <lucide-icon [img]="TrendingUp" [size]="15" aria-hidden="true"></lucide-icon>
                    <label class="meta-conv-label" [for]="'meta-conv-input-' + acc._id">Enviar conversiones a Meta Ads</label>
                    <input type="checkbox" role="switch" class="meta-conv-switch"
                      [id]="'meta-conv-input-' + acc._id"
                      [checked]="!!acc.metaConversions?.enabled"
                      [disabled]="metaConvLoading() === acc._id"
                      (change)="toggleMetaConversions(acc, $any($event.target))" />
                  </div>
                  <p class="meta-conv-desc">Avisa a Meta cuando llega un chat desde un anuncio, cuando la oportunidad se califica y cuando se gana, para medir y optimizar tus campañas de WhatsApp.</p>
                  @if (acc.metaConversions?.datasetId) {
                    <div class="meta-conv-stats" role="status">
                      <span>Dataset: <code>{{ acc.metaConversions!.datasetId }}</code></span>
                      <span>Enviados: {{ acc.metaConversions!.sent || 0 }}</span>
                      @if (acc.metaConversions!.lastSentAt) {
                        <span>Último: {{ acc.metaConversions!.lastSentAt | date:'d MMM, HH:mm' }}</span>
                      }
                    </div>
                  }
                  @if (acc.metaConversions?.lastError) {
                    <div class="meta-conv-error" role="alert">
                      <lucide-icon [img]="AlertTriangle" [size]="13" aria-hidden="true"></lucide-icon>
                      <span>{{ acc.metaConversions!.lastError }}. Si es un error de permisos, vuelve a conectar el número con «Conectar con WhatsApp».</span>
                    </div>
                  }
                </div>

                <!-- Público de compradores en Meta Ads (HU113) -->
                <div class="meta-conv" [attr.data-testid]="'meta-aud-' + acc._id">
                  <div class="meta-conv-head">
                    <lucide-icon [img]="Users" [size]="15" aria-hidden="true"></lucide-icon>
                    <label class="meta-conv-label" [for]="'meta-aud-input-' + acc._id">Público de compradores en Meta Ads</label>
                    <input type="checkbox" role="switch" class="meta-conv-switch"
                      [id]="'meta-aud-input-' + acc._id"
                      [checked]="!!acc.metaAudience?.enabled || audSetup() === acc._id"
                      [disabled]="audLoading() === acc._id"
                      (change)="toggleAudience(acc, $any($event.target))" />
                  </div>
                  <p class="meta-conv-desc">Sube a tu cuenta publicitaria los teléfonos (cifrados con hash) de quienes te compraron, y lo actualiza cada día. En Meta úsalo para crear un público similar o para no mostrarles anuncios de captación.</p>
                  @if (audSetup() === acc._id) {
                    <div class="meta-aud-setup">
                      <select class="select" aria-label="Cuenta publicitaria" [id]="'meta-aud-select-' + acc._id"
                        [ngModel]="audPick()" (ngModelChange)="audPick.set($event)">
                        <option value="">Elige la cuenta publicitaria…</option>
                        @for (ad of audAccounts(); track ad.id) {
                          <option [value]="ad.id">{{ ad.name }} ({{ ad.id }}){{ ad.status === 1 ? '' : ' · inactiva' }}</option>
                        }
                      </select>
                      <button type="button" class="btn btn-primary btn-sm" [disabled]="!audPick() || audLoading() === acc._id" (click)="saveAudience(acc)">Crear público</button>
                      <button type="button" class="btn btn-ghost btn-sm" (click)="audSetup.set('')">Cancelar</button>
                    </div>
                  }
                  @if (acc.metaAudience?.enabled && acc.metaAudience?.audienceId) {
                    <div class="meta-conv-stats" role="status">
                      <span>Cuenta: {{ acc.metaAudience!.adAccountName || acc.metaAudience!.adAccountId }}</span>
                      <span>Compradores subidos: {{ acc.metaAudience!.uploaded || 0 }}</span>
                      @if (acc.metaAudience!.lastSyncAt) {
                        <span>Última: {{ acc.metaAudience!.lastSyncAt | date:'d MMM, HH:mm' }}</span>
                      }
                      <button type="button" class="btn btn-ghost btn-sm" [disabled]="audLoading() === acc._id" (click)="syncAudience(acc)">
                        <lucide-icon [img]="RefreshCw" [size]="13" aria-hidden="true"></lucide-icon> Sincronizar ahora
                      </button>
                    </div>
                  }
                  @if (acc.metaAudience?.lastError) {
                    <div class="meta-conv-error" role="alert">
                      <lucide-icon [img]="AlertTriangle" [size]="13" aria-hidden="true"></lucide-icon>
                      <span>{{ acc.metaAudience!.lastError }}</span>
                      @if (termsUrl(acc.metaAudience!.lastError)) {
                        <a [href]="termsUrl(acc.metaAudience!.lastError)" target="_blank" rel="noopener">Aceptar términos en Meta</a>
                      }
                    </div>
                  }
                </div>

                @if (acc.waVerifyToken) {
                  <div class="webhook-hint">
                    <span>Verify token:</span>
                    <code>{{ acc.waVerifyToken }}</code>
                    <button class="btn btn-sm btn-ghost btn-icon" (click)="copy(acc.waVerifyToken!, 'Verify token copiado')" title="Copiar verify token">
                      <lucide-icon [img]="Copy" [size]="13"></lucide-icon>
                    </button>
                  </div>
                }
              </div>
            }
          </div>
        }

        <button class="btn btn-ghost" style="margin-top: 16px;" (click)="newAccount()">
          <lucide-icon [img]="Plus" [size]="16"></lucide-icon> Añadir manualmente (avanzado)
        </button>
      } @else {
        <!-- Account form -->
        <div class="fields-grid">
          <div class="field">
            <label for="whatsapp-settings-campo-1" class="label">Nombre de la cuenta *</label>
            <input id="whatsapp-settings-campo-1" class="input" [(ngModel)]="accForm()!.label" placeholder="Ej: Línea Reservas" />
          </div>
          <div class="field">
            <label for="whatsapp-settings-campo-2" class="label">Número (informativo)</label>
            <input id="whatsapp-settings-campo-2" class="input" [(ngModel)]="accForm()!.phoneNumber" placeholder="+51 999 999 999" />
          </div>
          <div class="field">
            <label for="whatsapp-settings-campo-3" class="label">Phone Number ID *</label>
            <input id="whatsapp-settings-campo-3" class="input" [(ngModel)]="accForm()!.waPhoneNumberId" placeholder="1234567890" />
          </div>
          <div class="field">
            <label for="whatsapp-settings-campo-4" class="label">Access Token *</label>
            <div class="input-wrap">
              <input id="whatsapp-settings-campo-4" class="input" [type]="showToken() ? 'text' : 'password'" [(ngModel)]="accForm()!.waAccessToken" [placeholder]="accForm()!.hasToken ? 'Guardado · déjalo vacío para no cambiarlo' : 'EAAG…'" autocomplete="off" aria-label="Access token de WhatsApp" />
              <button class="eye-btn" (click)="showToken.set(!showToken())" type="button" [attr.aria-label]="showToken() ? 'Ocultar token' : 'Mostrar token'">
                <lucide-icon [img]="showToken() ? EyeOff : Eye" [size]="16"></lucide-icon>
              </button>
            </div>
          </div>
          <div class="field">
            <label for="whatsapp-settings-campo-5" class="label">WhatsApp Business Account ID</label>
            <input id="whatsapp-settings-campo-5" class="input" [(ngModel)]="accForm()!.waBusinessAccountId" placeholder="(opcional, para plantillas)" />
          </div>
          <div class="field">
            <label for="whatsapp-settings-campo-6" class="label">Verify Token (webhook)</label>
            <input id="whatsapp-settings-campo-6" class="input" [(ngModel)]="accForm()!.waVerifyToken" placeholder="token-secreto-para-meta" />
          </div>
          <div class="field">
            <label for="whatsapp-settings-campo-7" class="label">App Secret (webhook firmado, necesario para llamadas)</label>
            <input id="whatsapp-settings-campo-7" class="input" type="password" autocomplete="off" [(ngModel)]="accForm()!.waAppSecret"
              placeholder="Déjalo vacío para no cambiarlo" />
          </div>
        </div>

        <div class="section-footer" style="justify-content: space-between;">
          <button class="btn btn-ghost" (click)="accForm.set(null)">Cancelar</button>
          <button class="btn btn-primary" [disabled]="savingAcc()" (click)="saveAccount()">
            <lucide-icon [img]="Save" [size]="16"></lucide-icon>
            {{ savingAcc() ? 'Guardando…' : 'Guardar cuenta' }}
          </button>
        </div>
      }
    </div>

    @if (callSettings(); as acc) {
      <app-call-settings [accountId]="acc._id" [label]="acc.label" (closed)="callSettings.set(null)" />
    }

    @if (wizard(); as w) {
      <app-channel-connect-wizard channel="whatsapp" [accountId]="w.id" [accountLabel]="w.label" (closed)="wizard.set(null)" />
    }
  `,
  styles: [`
    :host { display: block; }

    .section-card { background: var(--color-white); border: 1px solid var(--color-border); border-radius: var(--radius-lg); padding: 28px 32px; margin-bottom: 24px; }
    .section-header { display: flex; align-items: center; gap: 16px; margin-bottom: 24px; flex-wrap: wrap; }
    .section-icon { width: 44px; height: 44px; border-radius: var(--radius-lg); background: #F0FDF4; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .section-title { font-family: var(--font-heading); font-size: 17px; font-weight: 700; margin: 0 0 2px; }
    .section-desc { font-size: 13px; color: var(--color-text-muted); margin: 0; }

    .fields-grid { display: flex; flex-direction: column; gap: 20px; }
    .field { display: flex; flex-direction: column; gap: 6px; }
    .label { font-size: 13px; font-weight: 600; color: var(--color-text-main); }
    .field-hint { font-size: 12px; color: var(--color-text-muted); }

    .input-wrap { position: relative; display: flex; }
    .input-wrap .input { padding-right: 44px; flex: 1; }
    .eye-btn { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); background: none; border: none; cursor: pointer; color: var(--color-text-muted); display: flex; align-items: center; }
    .eye-btn:hover { color: var(--color-text-main); }

    .loading-row { display: flex; align-items: center; gap: 10px; color: var(--color-text-muted); font-size: 14px; padding: 12px 0; }
    .empty-accounts { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 32px; color: var(--color-text-muted); font-size: 14px; }

    /* Account cards */
    .acc-list { display: flex; flex-direction: column; gap: 14px; }
    .es-hint { display: flex; gap: 8px; align-items: flex-start; margin: -8px 0 20px; font-size: 12px; line-height: 1.5; color: var(--color-text-muted); max-width: 760px; }
    .es-hint lucide-icon { flex-shrink: 0; margin-top: 2px; color: var(--color-info-text); }
    .es-pending { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin: 0 0 20px; padding: 14px 16px; border: 1px solid var(--color-warning); border-radius: var(--radius-lg); background: var(--color-bg-light); }
    .es-pending > lucide-icon { color: var(--color-warning-text); flex-shrink: 0; }
    .es-pending-txt { flex: 1; min-width: 220px; display: flex; flex-direction: column; gap: 2px; font-size: 13px; color: var(--color-text-main); }
    .es-pending-txt span { color: var(--color-text-muted); font-size: 12px; }
    .es-pending-actions { display: flex; gap: 8px; }
    .acc-card { border: 1px solid var(--color-border); border-radius: var(--radius-lg); padding: 18px 20px; }
    .acc-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
    .acc-id { display: flex; flex-direction: column; gap: 3px; }
    .account-label { font-weight: 700; font-size: 15px; color: var(--color-text-main); }
    .account-sub { font-size: 12px; color: var(--color-text-muted); }
    .badge-default { display: inline-flex; align-items: center; gap: 4px; width: fit-content; background: #FEF9C3; color: #854D0E; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: var(--radius-pill); }
    .acc-card-actions { display: flex; gap: 2px; flex-shrink: 0; }
    .acc-status { display: inline-flex; align-items: center; gap: 6px; margin-top: 12px; font-size: 12px; font-weight: 600; color: var(--color-error-text); }
    .acc-status.ok { color: #16A34A; }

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
    .meta-conv-stats { margin-top: 8px; display: flex; flex-wrap: wrap; gap: 12px; font-size: 12px; color: var(--color-text-muted); }
    .meta-conv-stats code { background: var(--color-white); padding: 2px 6px; border-radius: 6px; font-size: 11px; }
    .meta-aud-setup { margin-top: 10px; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .meta-aud-setup .select { flex: 1; min-width: 220px; }
    .meta-conv-stats .btn { margin-left: auto; gap: 4px; }
    .meta-conv-error { margin-top: 8px; display: flex; align-items: flex-start; gap: 6px; font-size: 12px; color: var(--color-error-text); }
    .acc-panel { margin-top: 14px; padding: 16px; background: var(--color-bg-app); border-radius: var(--radius-lg); }
    .panel-hint { font-size: 12px; color: var(--color-text-muted); margin: 0 0 12px; }
    .test-row { display: flex; align-items: center; gap: 8px; }

    .webhook-hint { margin-top: 14px; font-size: 11px; color: var(--color-text-muted); display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .legal-warn { color: var(--color-text-main); }
    .legal-warn a { color: var(--color-brand); font-weight: 600; }
    .webhook-hint code { background: var(--color-bg-app); padding: 3px 8px; border-radius: 6px; font-size: 11px; word-break: break-all; }

    .error-box { padding: 12px 16px; background: #FEF2F2; border: 1px solid #FECACA; border-radius: var(--radius-lg); font-size: 13px; color: var(--color-error-text); }
    .success-box { display: flex; align-items: center; gap: 10px; padding: 14px 18px; background: #F0FDF4; border: 1px solid #BBF7D0; border-radius: var(--radius-lg); font-size: 14px; color: #15803D; }

    .section-footer { display: flex; align-items: center; justify-content: flex-end; margin-top: 28px; padding-top: 20px; border-top: 1px solid var(--color-border); }

    @keyframes spin { to { transform: rotate(360deg); } }
    .spin { animation: spin 1s linear infinite; display: inline-block; }

    @media (max-width: 768px) {
      .section-card { padding: 20px; }
      .section-header { gap: 12px; margin-bottom: 20px; }
      .acc-card { padding: 14px 16px; }
      .acc-card-head { flex-wrap: wrap; }
      .acc-card-actions { flex-wrap: wrap; justify-content: flex-start; }
      .test-row { flex-direction: column; align-items: stretch; }
      .section-footer { flex-wrap: wrap; gap: 10px; }
      .section-footer > .btn { flex: 1; justify-content: center; }
    }

    @media (max-width: 480px) {
      .section-card { padding: 16px; margin-bottom: 16px; }
      .section-card > .btn { width: 100%; justify-content: center; }
      .fields-grid { gap: 14px; }
    }
  `],
})
export class WhatsappSettingsComponent implements OnInit, OnDestroy {
  private api = inject(AccountsApiService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);

  readonly MessageSquare = MessageSquare;
  readonly CheckCircle2 = CheckCircle2;
  readonly RefreshCw = RefreshCw;
  readonly Save = Save;
  readonly WifiOff = WifiOff;
  readonly Eye = Eye;
  readonly EyeOff = EyeOff;
  readonly Plus = Plus;
  readonly Trash2 = Trash2;
  readonly Smartphone = Smartphone;
  readonly Pencil = Pencil;
  readonly Star = Star;
  readonly Link = Link;
  readonly Copy = Copy;
  readonly Phone = Phone;
  readonly TrendingUp = TrendingUp;
  readonly Users = Users;
  readonly AlertTriangle = AlertTriangle;
  readonly Info = Info;
  readonly XCircle = XCircle;
  callSettings = signal<WaAccount | null>(null);
  /** Alta que Meta dio por hecha y no quedó conectada (HU125). */
  pendingSignup = signal<WaPendingSignup | null>(null);
  /** Asistente de puesta en marcha tras conectar (HU118/HU125). */
  wizard = signal<{ id: string; label: string } | null>(null);

  // Accounts
  accounts = signal<WaAccount[]>([]);
  accountsLoading = signal(false);
  accForm = signal<WaAccount | null>(null);
  savingAcc = signal(false);
  connectingWa = signal(false);
  statusMap = signal<Record<string, WaStatus>>({});

  private fbSdkPromise: Promise<void> | null = null;
  private waSignupData: { wabaId: string; phoneNumberId?: string } | null = null;
  /** Meta envió CANCEL/ERROR en esta sesión: ya se avisó, no repetir al cerrar. */
  private waSignupClosedWithNotice = false;
  private waCoexistence = false;
  private waMessageListener = (event: MessageEvent) => {
    if (!event.origin.endsWith('facebook.com')) return;
    try {
      // El SDK a veces manda event.data ya parseado (objeto) y a veces como string JSON.
      const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
      if (data?.type !== 'WA_EMBEDDED_SIGNUP') return;
      const d = data.data ?? {};
      const ids = {
        wabaId: this.metaId(d.waba_id),
        phoneNumberId: this.metaId(d.phone_number_id),
        businessId: this.metaId(d.business_id),
      };
      if (data.event === 'FINISH' || data.event === 'FINISH_ONLY_WABA') {
        if (ids.wabaId && ids.phoneNumberId) {
          this.waSignupData = { wabaId: ids.wabaId, phoneNumberId: ids.phoneNumberId };
        } else {
          console.warn('WA_EMBEDDED_SIGNUP FINISH sin waba_id/phone_number_id:', data);
        }
        this.reportSignup({ event: data.event, ...ids });
      } else if (data.event === 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING') {
        // Coexistencia: Meta solo garantiza waba_id; el número lo resuelve el backend.
        if (ids.wabaId) this.waSignupData = { wabaId: ids.wabaId, phoneNumberId: ids.phoneNumberId };
        else console.warn('WA_EMBEDDED_SIGNUP coexistencia sin waba_id:', data);
        this.reportSignup({ event: data.event, ...ids, coexistence: true });
      } else if (data.event === 'CANCEL') {
        const step = typeof d.current_step === 'string' ? d.current_step : '';
        this.waSignupClosedWithNotice = true;
        this.toast.info(step ? `Cancelaste la conexión en el paso «${this.stepName(step)}». Puedes retomarla cuando quieras.` : 'Cancelaste la conexión con WhatsApp.');
        this.reportSignup({ event: 'CANCEL', step: step.slice(0, 80) || undefined });
      } else if (data.event === 'ERROR') {
        const message = typeof d.error_message === 'string' ? d.error_message : '';
        this.waSignupClosedWithNotice = true;
        this.toast.error(message ? `Meta no pudo terminar la conexión: ${message}` : 'Meta no pudo terminar la conexión. Intenta de nuevo.');
        this.reportSignup({ event: 'ERROR', errorMessage: message.slice(0, 300) || undefined, errorCode: d.error_code != null ? String(d.error_code).slice(0, 40) : undefined });
      } else {
        console.warn('WA_EMBEDDED_SIGNUP evento no manejado:', data);
      }
    } catch (err) {
      console.warn('No se pudo parsear mensaje de Embedded Signup:', event.data, err);
    }
  };

  testActiveId = signal('');
  testPhone = '';
  testLoading = signal(false);
  testResult = signal<WaTestResult | null>(null);
  showToken = signal(false);
  webhookLoading = signal('');
  /** Cuenta cuyo envío de conversiones a Meta se está cambiando. */
  metaConvLoading = signal('');
  waWebhookConfig = signal<WebhookConfig>({});

  // Páginas legales de la empresa (HU105): solo las ve y genera el admin.
  private auth = inject(AuthService);
  private legalApi = inject(LegalPagesApiService);
  legal = signal<LegalPagesState | null>(null);
  legalPublished = computed(() => !!this.legal()?.profile?.enabled);
  legalRows = computed(() => {
    const u = this.legal()?.urls;
    return u
      ? [
          { label: 'URL de política de privacidad', url: u.privacy },
          { label: 'URL de términos del servicio', url: u.terms },
          { label: 'URL de eliminación de datos', url: u.deletion },
        ]
      : [];
  });
  isAdmin = () => this.auth.currentUser()?.role === 'TENANT_ADMIN';
  isManager = () => ['TENANT_ADMIN', 'MANAGER'].includes(this.auth.currentUser()?.role ?? '');

  ngOnInit() {
    this.loadAccounts();
    this.loadWaWebhookConfig();
    if (this.isAdmin()) {
      this.legalApi.getMine().subscribe({ next: (l) => this.legal.set(l), error: () => this.legal.set(null) });
    }
    this.loadPending();
    window.addEventListener('message', this.waMessageListener);
  }

  /** Solo ids numéricos de Meta (lo demás no se guarda). */
  private metaId(v: unknown): string | undefined {
    const s = typeof v === 'string' || typeof v === 'number' ? String(v) : '';
    return /^\d{1,30}$/.test(s) ? s : undefined;
  }

  private stepName(step: string): string {
    const names: Record<string, string> = {
      BUSINESS_ACCOUNT_SELECTION: 'portafolio comercial',
      WABA_PHONE_PROFILE_PICKER: 'cuenta y número',
      PHONE_NUMBER_SETUP: 'número de teléfono',
      PHONE_NUMBER_VERIFICATION: 'verificación del número',
      PERMISSIONS: 'permisos',
    };
    return names[step] ?? step.toLowerCase().replace(/_/g, ' ');
  }

  /** Diagnóstico del alta en el servidor (HU125); sin tokens ni códigos. */
  private reportSignup(body: WaSignupEventPayload) {
    this.api.reportWaSignupEvent(body).subscribe({ error: () => undefined });
  }

  private loadPending() {
    if (!this.isManager()) return;
    this.api.getWaPendingSignup().subscribe({
      next: (r) => this.pendingSignup.set(r.pending),
      error: () => this.pendingSignup.set(null),
    });
  }

  dismissPending() {
    this.api.dismissWaPendingSignup().subscribe({
      next: () => this.pendingSignup.set(null),
      error: (err: { error?: { message?: string } }) => this.toast.error(err.error?.message || 'No se pudo descartar'),
    });
  }

  /**
   * La ventana de Meta se cerró sin código (HU125). Si Meta ya había dado el
   * alta por hecha, queda «Falta un paso» para terminarla.
   */
  private onClosedWithoutCode() {
    // El mensaje FINISH puede llegar un poco después del cierre.
    setTimeout(() => {
      const data = this.waSignupData;
      const coexistence = this.waCoexistence || undefined;
      if (data) {
        this.reportSignup({ event: 'NO_CODE', wabaId: data.wabaId, phoneNumberId: data.phoneNumberId, coexistence });
        this.pendingSignup.set({ wabaId: data.wabaId, phoneNumberId: data.phoneNumberId, coexistence, at: new Date().toISOString(), metaConfirmed: false });
        this.toast.warning('Meta creó tu cuenta, pero falta un paso: pulsa «Terminar conexión».');
      } else if (!this.waSignupClosedWithNotice) {
        this.reportSignup({ event: 'NO_CODE' });
        this.toast.info('Se cerró la ventana de Meta sin terminar la conexión.');
      }
    }, 1500);
  }

  /** Cuenta actualizada por la puesta en marcha. */
  replaceAccount(acc: WaAccount) {
    this.accounts.update((list) => list.map((a) => (a._id === acc._id ? { ...a, ...acc } : a)));
  }

  ngOnDestroy() {
    window.removeEventListener('message', this.waMessageListener);
  }

  @HostListener('document:keydown.escape')
  onEsc() {
    if (this.accForm()) this.accForm.set(null);
  }

  // ---- Accounts ----
  loadAccounts() {
    this.accountsLoading.set(true);
    this.api.getWaAccounts().subscribe({
      next: (a) => {
        this.accounts.set(a);
        this.accountsLoading.set(false);
      },
      error: () => this.accountsLoading.set(false),
    });
  }

  newAccount() { this.accForm.set(blankWaAccount()); this.showToken.set(false); }
  editAccount(a: WaAccount) { this.accForm.set({ ...a }); this.showToken.set(false); }

  /** URL propia de la cuenta. Usa la base pública que reporta el servidor; si no está, cae al apiUrl del frontend. */
  webhookUrl(a: WaAccount): string {
    const global = this.waWebhookConfig().url;
    if (!global) return this.api.waWebhookUrl(a);
    return `${global}/${a._id}`;
  }

  loadWaWebhookConfig() {
    this.api.getWaWebhookConfig().subscribe({
      next: (c) => this.waWebhookConfig.set(c),
      error: () => this.waWebhookConfig.set({}),
    });
  }

  copy(text: string, message: string) {
    navigator.clipboard.writeText(text).then(
      () => this.toast.success(message),
      () => this.toast.error('No se pudo copiar al portapapeles'),
    );
  }

  saveAccount() {
    const acc = this.accForm();
    if (!acc) return;
    if (!acc.label.trim()) { this.toast.error('El nombre es obligatorio'); return; }
    this.savingAcc.set(true);
    const { _id, ...body } = acc;
    const req = _id
      ? this.api.updateWaAccount(_id, body)
      : this.api.createWaAccount(body);
    req.subscribe({
      next: () => { this.toast.success('Cuenta guardada'); this.savingAcc.set(false); this.accForm.set(null); this.loadAccounts(); },
      error: (err: { error?: { message?: string } }) => { this.toast.error(err.error?.message || 'Error al guardar'); this.savingAcc.set(false); },
    });
  }

  async deleteAccount(a: WaAccount) {
    const ok = await this.confirm.confirm({ title: 'Eliminar cuenta', message: `¿Eliminar la cuenta "${a.label}"?`, confirmText: 'Eliminar', danger: true });
    if (!ok) return;
    this.api.deleteWaAccount(a._id).subscribe({
      next: () => { this.toast.success('Cuenta eliminada'); this.loadAccounts(); },
      error: (err: { error?: { message?: string } }) => this.toast.error(err.error?.message || 'Error al eliminar'),
    });
  }

  setDefault(a: WaAccount) {
    this.api.setDefaultWaAccount(a._id).subscribe({
      next: () => { this.toast.success(`"${a.label}" es ahora la cuenta predeterminada`); this.loadAccounts(); },
      error: (err: { error?: { message?: string } }) => this.toast.error(err.error?.message || 'Error'),
    });
  }

  configureWebhook(a: WaAccount) {
    this.webhookLoading.set(a._id);
    this.api.configureWaWebhook(a._id).subscribe({
      next: (r) => {
        this.webhookLoading.set('');
        if (r.success) this.toast.success(r.message);
        else this.toast.error(r.message);
      },
      error: (err: { error?: { message?: string } }) => { this.webhookLoading.set(''); this.toast.error(err.error?.message || 'Error al configurar webhook'); },
    });
  }

  checkStatus(a: WaAccount) {
    this.api.getWaStatus(a._id).subscribe({
      next: (s) => this.statusMap.update(m => ({ ...m, [a._id]: s })),
      error: (err: { error?: { message?: string } }) => this.statusMap.update(m => ({ ...m, [a._id]: { connected: false, error: err.error?.message || 'Error' } })),
    });
  }

  toggleTest(a: WaAccount) {
    if (this.testActiveId() === a._id) { this.testActiveId.set(''); return; }
    this.testActiveId.set(a._id);
    this.testResult.set(null);
  }

  testAccount(a: WaAccount) {
    if (!this.testPhone.trim()) { this.toast.error('Ingresa un número'); return; }
    this.testLoading.set(true);
    this.testResult.set(null);
    this.api.testWaAccount(a._id, this.testPhone).subscribe({
      next: (r) => { this.testResult.set(r); this.testLoading.set(false); },
      error: (err: { error?: { message?: string } }) => { this.testResult.set({ success: false, formattedPhone: this.testPhone, error: err.error?.message || 'Error de red' }); this.testLoading.set(false); },
    });
  }

  /** Activa o desactiva el envío de conversiones a Meta Ads (HU109). */
  toggleMetaConversions(a: WaAccount, input: HTMLInputElement) {
    const enabled = input.checked;
    this.metaConvLoading.set(a._id);
    this.api.setWaMetaConversions(a._id, enabled).subscribe({
      next: (metaConversions) => {
        this.accounts.update((list) => list.map((x) => (x._id === a._id ? { ...x, metaConversions } : x)));
        this.metaConvLoading.set('');
        this.toast.success(enabled ? 'Conversiones a Meta Ads activadas' : 'Conversiones a Meta Ads desactivadas');
      },
      error: (err: { error?: { message?: string } }) => {
        // El interruptor vuelve a su estado real: el binding no cambió.
        input.checked = !enabled;
        this.metaConvLoading.set('');
        this.toast.error(err.error?.message || 'No se pudo cambiar el envío de conversiones a Meta');
      },
    });
  }

  // ── Público de compradores (HU113) ──
  /** Cuenta cuyo selector de cuenta publicitaria está abierto. */
  audSetup = signal('');
  audAccounts = signal<AdAccountOption[]>([]);
  audPick = signal('');
  audLoading = signal('');

  termsUrl(error?: string): string | null {
    return error?.match(/https:\/\/business\.facebook\.com\/\S+/)?.[0] ?? null;
  }

  toggleAudience(a: WaAccount, input: HTMLInputElement) {
    if (input.checked) {
      this.audSetup.set(a._id);
      this.audPick.set(a.metaAudience?.adAccountId ?? '');
      this.audAccounts.set([]);
      this.audLoading.set(a._id);
      this.api.getWaAdAccounts(a._id).subscribe({
        next: (list) => {
          this.audAccounts.set(list);
          if (!this.audPick() && list.length === 1) this.audPick.set(list[0].id);
          this.audLoading.set('');
          if (!list.length) this.toast.error('Este número no tiene acceso a ninguna cuenta publicitaria. Vuelve a conectarlo con una persona que administre la cuenta de anuncios.');
        },
        error: (err: { error?: { message?: string } }) => {
          input.checked = false;
          this.audSetup.set('');
          this.audLoading.set('');
          this.toast.error(err.error?.message || 'No se pudieron leer tus cuentas publicitarias');
        },
      });
      return;
    }
    if (this.audSetup() === a._id) { this.audSetup.set(''); return; }
    this.audLoading.set(a._id);
    this.api.setWaMetaAudience(a._id, false).subscribe({
      next: (metaAudience) => {
        this.patchAudience(a._id, metaAudience);
        this.toast.success('Público de compradores desactivado');
      },
      error: (err: { error?: { message?: string } }) => {
        input.checked = true;
        this.audLoading.set('');
        this.toast.error(err.error?.message || 'No se pudo desactivar el público');
      },
    });
  }

  saveAudience(a: WaAccount) {
    const adAccountId = this.audPick();
    if (!adAccountId) return;
    this.audLoading.set(a._id);
    this.api.setWaMetaAudience(a._id, true, adAccountId).subscribe({
      next: (metaAudience) => {
        this.audSetup.set('');
        this.patchAudience(a._id, metaAudience);
        if (metaAudience?.lastError) this.toast.error('Público creado, pero Meta rechazó la subida. Revisa el aviso.');
        else this.toast.success(`Público creado: ${metaAudience?.uploaded ?? 0} compradores subidos`);
      },
      error: (err: { error?: { message?: string } }) => {
        this.audLoading.set('');
        this.toast.error(err.error?.message || 'No se pudo crear el público');
      },
    });
  }

  syncAudience(a: WaAccount) {
    this.audLoading.set(a._id);
    this.api.syncWaMetaAudience(a._id).subscribe({
      next: (metaAudience) => {
        this.patchAudience(a._id, metaAudience);
        if (metaAudience?.lastError) this.toast.error('Meta rechazó la sincronización. Revisa el aviso.');
        else this.toast.success(`Sincronizado: ${metaAudience?.uploaded ?? 0} compradores`);
      },
      error: (err: { error?: { message?: string } }) => {
        this.audLoading.set('');
        this.toast.error(err.error?.message || 'No se pudo sincronizar el público');
      },
    });
  }

  private patchAudience(id: string, metaAudience: WaAccount['metaAudience']) {
    this.accounts.update((list) => list.map((x) => (x._id === id ? { ...x, metaAudience } : x)));
    this.audLoading.set('');
  }

  renewWaToken(a: WaAccount) {
    this.api.refreshWaToken(a._id).subscribe({
      next: () => { this.toast.success('Token renovado'); this.loadAccounts(); },
      error: (err: { error?: { message?: string } }) => this.toast.error(err.error?.message || 'No se pudo renovar el token'),
    });
  }

  /** Carga el SDK de JavaScript de Facebook una sola vez (memoizado). */
  private loadFacebookSdk(appId: string): Promise<void> {
    if (this.fbSdkPromise) return this.fbSdkPromise;
    this.fbSdkPromise = new Promise((resolve) => {
      const w = window as any;
      if (w.FB) { w.FB.init({ appId, xfbml: true, version: 'v21.0' }); resolve(); return; }
      w.fbAsyncInit = () => { w.FB.init({ appId, xfbml: true, version: 'v21.0' }); resolve(); };
      const script = document.createElement('script');
      script.src = 'https://connect.facebook.net/en_US/sdk.js';
      script.async = true;
      script.defer = true;
      document.body.appendChild(script);
    });
    return this.fbSdkPromise;
  }

  /** `coexistence`: el número ya está en la app WhatsApp Business y seguirá ahí. */
  connectWhatsApp(coexistence = false) {
    this.connectingWa.set(true);
    this.waSignupData = null;
    this.waSignupClosedWithNotice = false;
    this.waCoexistence = coexistence;
    this.api.getWaOauthConfig().subscribe({
      next: async (cfg) => {
        if (!cfg.appId || !cfg.configId) {
          this.toast.error('La conexión con WhatsApp no está configurada en el servidor');
          this.connectingWa.set(false);
          return;
        }
        await this.loadFacebookSdk(cfg.appId);
        FB.login((response: any) => {
          if (response?.authResponse?.code) {
            this.finishWaConnect(response.authResponse.code);
          } else {
            this.connectingWa.set(false);
            this.onClosedWithoutCode();
          }
        }, {
          config_id: cfg.configId,
          response_type: 'code',
          override_default_response_type: true,
          ...(coexistence
            ? { extras: { setup: {}, featureType: 'whatsapp_business_app_onboarding' } }
            : {}),
        });
      },
      error: (err: { error?: { message?: string } }) => {
        this.toast.error(err.error?.message || 'No se pudo iniciar la conexión con WhatsApp');
        this.connectingWa.set(false);
      },
    });
  }

  /** El postMessage con waba_id/phone_number_id puede llegar varios segundos después del callback de FB.login. */
  private finishWaConnect(code: string, attempt = 0) {
    if (!this.waSignupData && attempt < 100) {
      setTimeout(() => this.finishWaConnect(code, attempt + 1), 100);
      return;
    }
    if (!this.waSignupData) {
      this.toast.error('No se recibió la información de la cuenta de WhatsApp. Intenta de nuevo.');
      this.connectingWa.set(false);
      return;
    }
    this.api.connectWaOauth({
      code, wabaId: this.waSignupData.wabaId, phoneNumberId: this.waSignupData.phoneNumberId,
      ...(this.waCoexistence ? { coexistence: true } : {}),
    }).subscribe({
      next: (acc) => {
        this.connectingWa.set(false);
        this.pendingSignup.set(null);
        this.loadAccounts();
        const s = acc?.setup;
        if (s && (!s.registered || !s.webhook)) {
          this.toast.warning('Conectada, pero falta un paso: revisa «Puesta en marcha» en la tarjeta del número.');
        } else {
          this.toast.success('Cuenta de WhatsApp conectada');
          if (acc?._id) this.wizard.set({ id: acc._id, label: acc.label });
        }
      },
      error: (err: { error?: { message?: string } }) => {
        this.toast.error(err.error?.message || 'No se pudo conectar la cuenta de WhatsApp');
        this.connectingWa.set(false);
      },
    });
  }
}
