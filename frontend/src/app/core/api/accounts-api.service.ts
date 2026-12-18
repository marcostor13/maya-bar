import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  IgAccount,
  IgAccountPayload,
  IgStatus,
  MsAccount,
  MsAccountPayload,
  MsStatus,
  TenantSettings,
  TokenRefreshResult,
  WaAccount,
  WaAccountPayload,
  WaMetaConversions,
  WaMetaAudience,
  AdAccountOption,
  WaOauthConfig,
  WaOauthConnectPayload,
  WaPendingSignup,
  WaSignupEventPayload,
  WaStatus,
  WaTemplate,
  WaTemplateAccount,
  WaTemplatePayload,
  WaTemplateUpdatePayload,
  WaTestResult,
  WebhookConfig,
  WebhookResult,
  ChannelOverview,
  FirstMessageResult,
  MsPendingPage,
  MsProfile,
  AwayMessage,
} from '../../shared/models/accounts.model';

/** Capa de datos de configuración (cuentas WhatsApp/Instagram/Messenger, plantillas, keys de IA). Los componentes no usan HttpClient directamente. */
@Injectable({ providedIn: 'root' })
export class AccountsApiService {
  private http = inject(HttpClient);
  private base = environment.apiUrl;

  // ── Configuración del tenant (keys de IA + límite diario) ───────────────

  getSettings(): Observable<TenantSettings> {
    return this.http.get<TenantSettings>(`${this.base}/settings`);
  }

  updateSettings(body: Partial<TenantSettings>): Observable<unknown> {
    return this.http.put(`${this.base}/settings`, body);
  }

  // ── Cuentas WhatsApp ─────────────────────────────────────────────────────

  getWaAccounts(): Observable<WaAccount[]> {
    return this.http.get<WaAccount[]>(`${this.base}/whatsapp-accounts`);
  }

  createWaAccount(body: WaAccountPayload): Observable<WaAccount> {
    return this.http.post<WaAccount>(`${this.base}/whatsapp-accounts`, body);
  }

  updateWaAccount(id: string, body: WaAccountPayload): Observable<WaAccount> {
    return this.http.patch<WaAccount>(`${this.base}/whatsapp-accounts/${id}`, body);
  }

  deleteWaAccount(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/whatsapp-accounts/${id}`);
  }

  setDefaultWaAccount(id: string): Observable<unknown> {
    return this.http.patch(`${this.base}/whatsapp-accounts/${id}/default`, {});
  }

  configureWaWebhook(id: string): Observable<WebhookResult> {
    return this.http.post<WebhookResult>(`${this.base}/whatsapp-accounts/${id}/webhook`, {});
  }

  getWaStatus(id: string): Observable<WaStatus> {
    return this.http.get<WaStatus>(`${this.base}/whatsapp-accounts/${id}/status`);
  }

  testWaAccount(id: string, phone: string): Observable<WaTestResult> {
    return this.http.post<WaTestResult>(`${this.base}/whatsapp-accounts/${id}/test`, { phone });
  }

  refreshWaToken(id: string): Observable<TokenRefreshResult> {
    return this.http.post<TokenRefreshResult>(`${this.base}/whatsapp-accounts/${id}/oauth/refresh`, {});
  }

  /** Activa o desactiva el envío de conversiones a Meta Ads (obtiene o crea el dataset). */
  setWaMetaConversions(id: string, enabled: boolean): Observable<WaMetaConversions> {
    return this.http.patch<WaMetaConversions>(`${this.base}/whatsapp-accounts/${id}/meta-conversions`, { enabled });
  }

  /** Cuentas publicitarias del token del número (HU113). */
  getWaAdAccounts(id: string): Observable<AdAccountOption[]> {
    return this.http.get<AdAccountOption[]>(`${this.base}/whatsapp-accounts/${id}/ad-accounts`);
  }

  setWaMetaAudience(id: string, enabled: boolean, adAccountId?: string): Observable<WaMetaAudience | null> {
    return this.http.patch<WaMetaAudience | null>(`${this.base}/whatsapp-accounts/${id}/meta-audience`, { enabled, ...(adAccountId ? { adAccountId } : {}) });
  }

  syncWaMetaAudience(id: string): Observable<WaMetaAudience | null> {
    return this.http.post<WaMetaAudience | null>(`${this.base}/whatsapp-accounts/${id}/meta-audience/sync`, {});
  }

  getWaOauthConfig(): Observable<WaOauthConfig> {
    return this.http.get<WaOauthConfig>(`${this.base}/whatsapp-accounts/oauth/config`);
  }

  connectWaOauth(body: WaOauthConnectPayload): Observable<WaAccount> {
    return this.http.post<WaAccount>(`${this.base}/whatsapp-accounts/oauth/connect`, body);
  }

  /** Evento del popup de Embedded Signup, para diagnóstico (HU125). */
  reportWaSignupEvent(body: WaSignupEventPayload): Observable<unknown> {
    return this.http.post(`${this.base}/whatsapp-accounts/oauth/session-event`, body);
  }

  getWaPendingSignup(): Observable<{ pending: WaPendingSignup | null }> {
    return this.http.get<{ pending: WaPendingSignup | null }>(`${this.base}/whatsapp-accounts/oauth/pending`);
  }

  dismissWaPendingSignup(): Observable<unknown> {
    return this.http.delete(`${this.base}/whatsapp-accounts/oauth/pending`);
  }

  /** Reintenta registrar el número y suscribir el webhook (HU125). */
  retryWaSetup(id: string, pin?: string): Observable<WaAccount> {
    return this.http.post<WaAccount>(`${this.base}/whatsapp-accounts/${id}/setup/retry`, pin ? { pin } : {});
  }

  refreshWaMetaStatus(id: string): Observable<WaAccount> {
    return this.http.post<WaAccount>(`${this.base}/whatsapp-accounts/${id}/meta-status`, {});
  }

  revealWaPin(id: string): Observable<{ pin: string | null }> {
    return this.http.get<{ pin: string | null }>(`${this.base}/whatsapp-accounts/${id}/pin`);
  }

  /** URL del webhook entrante de una cuenta WhatsApp (informativa, se muestra en la UI). */
  waWebhookUrl(acc: Pick<WaAccount, '_id'>): string {
    return `${this.base}/wa/webhook/cloud/${acc._id}`;
  }

  /** URL + verify token del webhook Cloud API a nivel de app, tal como los resuelve el servidor. */
  getWaWebhookConfig(): Observable<WebhookConfig> {
    return this.http.get<WebhookConfig>(`${this.base}/whatsapp-accounts/webhook-url`);
  }

  // ── Cuentas Instagram ────────────────────────────────────────────────────

  getIgAccounts(): Observable<IgAccount[]> {
    return this.http.get<IgAccount[]>(`${this.base}/instagram-accounts`);
  }

  createIgAccount(body: IgAccountPayload): Observable<IgAccount> {
    return this.http.post<IgAccount>(`${this.base}/instagram-accounts`, body);
  }

  updateIgAccount(id: string, body: IgAccountPayload): Observable<IgAccount> {
    return this.http.patch<IgAccount>(`${this.base}/instagram-accounts/${id}`, body);
  }

  deleteIgAccount(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/instagram-accounts/${id}`);
  }

  getIgStatus(id: string): Observable<IgStatus> {
    return this.http.get<IgStatus>(`${this.base}/instagram-accounts/${id}/status`);
  }

  startIgOauth(): Observable<{ url: string }> {
    return this.http.get<{ url: string }>(`${this.base}/instagram-accounts/oauth/start`);
  }

  refreshIgToken(id: string): Observable<TokenRefreshResult> {
    return this.http.post<TokenRefreshResult>(`${this.base}/instagram-accounts/${id}/oauth/refresh`, {});
  }

  subscribeIgWebhook(id: string): Observable<WebhookResult> {
    return this.http.post<WebhookResult>(`${this.base}/instagram-accounts/${id}/subscribe`, {});
  }

  /** URL del webhook de Instagram de la app (única para todas las cuentas). */
  igWebhookUrl(): string {
    return `${this.base}/ig/webhook`;
  }

  /** URL + verify token del webhook de Instagram, tal como los resuelve el servidor. */
  getIgWebhookConfig(): Observable<WebhookConfig> {
    return this.http.get<WebhookConfig>(`${this.base}/instagram-accounts/webhook-url`);
  }

  // ── Cuentas Messenger (Páginas de Facebook) ──────────────────────────────

  getMsAccounts(): Observable<MsAccount[]> {
    return this.http.get<MsAccount[]>(`${this.base}/messenger-accounts`);
  }

  createMsAccount(body: MsAccountPayload): Observable<MsAccount> {
    return this.http.post<MsAccount>(`${this.base}/messenger-accounts`, body);
  }

  updateMsAccount(id: string, body: MsAccountPayload): Observable<MsAccount> {
    return this.http.patch<MsAccount>(`${this.base}/messenger-accounts/${id}`, body);
  }

  deleteMsAccount(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/messenger-accounts/${id}`);
  }

  getMsStatus(id: string): Observable<MsStatus> {
    return this.http.get<MsStatus>(`${this.base}/messenger-accounts/${id}/status`);
  }

  startMsOauth(): Observable<{ url: string }> {
    return this.http.get<{ url: string }>(`${this.base}/messenger-accounts/oauth/start`);
  }

  subscribeMsWebhook(id: string): Observable<WebhookResult> {
    return this.http.post<WebhookResult>(`${this.base}/messenger-accounts/${id}/subscribe`, {});
  }

  /** URL del webhook de Messenger de la app (única para todas las páginas). */
  msWebhookUrl(): string {
    return `${this.base}/messenger/webhook`;
  }

  /** URL + verify token del webhook de Messenger, tal como los resuelve el servidor. */
  getMsWebhookConfig(): Observable<WebhookConfig> {
    return this.http.get<WebhookConfig>(`${this.base}/messenger-accounts/webhook-url`);
  }

  // ── Plantillas WhatsApp (Cloud API, por cuenta) ──────────────────────────

  /** Cuentas Cloud API del tenant que pueden tener plantillas. */
  getTemplateAccounts(): Observable<WaTemplateAccount[]> {
    return this.http.get<WaTemplateAccount[]>(`${this.base}/whatsapp-templates/accounts`);
  }

  getTemplates(accountId: string): Observable<WaTemplate[]> {
    return this.http.get<WaTemplate[]>(
      `${this.base}/whatsapp-templates?accountId=${encodeURIComponent(accountId)}`,
    );
  }

  syncTemplates(accountId: string): Observable<WaTemplate[]> {
    return this.http.post<WaTemplate[]>(
      `${this.base}/whatsapp-templates/sync?accountId=${encodeURIComponent(accountId)}`, {},
    );
  }

  createTemplate(dto: WaTemplatePayload): Observable<WaTemplate> {
    return this.http.post<WaTemplate>(`${this.base}/whatsapp-templates`, dto);
  }

  updateTemplate(id: string, dto: WaTemplateUpdatePayload): Observable<WaTemplate> {
    return this.http.patch<WaTemplate>(`${this.base}/whatsapp-templates/${id}`, dto);
  }

  deleteTemplate(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/whatsapp-templates/${id}`);
  }

  // ── Conexión guiada de canales (HU118) ─────────────────────────────────

  getChannelsOverview(): Observable<ChannelOverview[]> {
    return this.http.get<ChannelOverview[]>(`${this.base}/channels/overview`);
  }

  getFirstMessage(channel: string, accountId: string, since: string): Observable<FirstMessageResult> {
    return this.http.get<FirstMessageResult>(`${this.base}/channels/first-message`, { params: { channel, accountId, since } });
  }

  getMsPendingPages(pendingId: string): Observable<{ pages: MsPendingPage[] }> {
    return this.http.get<{ pages: MsPendingPage[] }>(`${this.base}/messenger-accounts/oauth/pending/${pendingId}`);
  }

  connectMsPendingPages(pendingId: string, pageIds: string[], move = false): Observable<MsAccount[]> {
    return this.http.post<MsAccount[]>(`${this.base}/messenger-accounts/oauth/pending/${pendingId}/connect`, { pageIds, move });
  }

  confirmIgPending(pendingId: string): Observable<IgAccount> {
    return this.http.post<IgAccount>(`${this.base}/instagram-accounts/oauth/pending/${pendingId}/confirm`, {});
  }

  // ── Botones, preguntas frecuentes y menú (HU120) ──
  getIgIceBreakers(id: string): Observable<{ questions: string[] }> {
    return this.http.get<{ questions: string[] }>(`${this.base}/instagram-accounts/${id}/ice-breakers`);
  }

  setIgIceBreakers(id: string, questions: string[]): Observable<{ questions: string[] }> {
    return this.http.put<{ questions: string[] }>(`${this.base}/instagram-accounts/${id}/ice-breakers`, { questions });
  }

  getMsProfile(id: string): Observable<MsProfile> {
    return this.http.get<MsProfile>(`${this.base}/messenger-accounts/${id}/profile`);
  }

  setMsProfile(id: string, profile: MsProfile): Observable<MsProfile> {
    return this.http.put<MsProfile>(`${this.base}/messenger-accounts/${id}/profile`, profile);
  }

  /** Respuesta fuera de horario de una cuenta de Instagram o Messenger (HU122). */
  getAway(channel: 'instagram' | 'messenger', id: string): Observable<AwayMessage> {
    return this.http.get<AwayMessage>(`${this.base}/${channel}-accounts/${id}/away`);
  }

  setAway(channel: 'instagram' | 'messenger', id: string, cfg: AwayMessage): Observable<AwayMessage> {
    return this.http.put<AwayMessage>(`${this.base}/${channel}-accounts/${id}/away`, cfg);
  }

  /** Conversiones de los chats de anuncios a Messenger hacia Meta Ads (HU121). */
  setMsMetaConversions(id: string, enabled: boolean): Observable<WaMetaConversions> {
    return this.http.patch<WaMetaConversions>(`${this.base}/messenger-accounts/${id}/meta-conversions`, { enabled });
  }
}
