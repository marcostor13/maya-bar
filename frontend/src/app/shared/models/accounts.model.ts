/** Modelos de la feature de configuración: cuentas WhatsApp / Instagram / Messenger, plantillas y keys de IA. */

/** Configuración del tenant (GET/PUT /settings): API keys de IA y de prospección. */
export interface TenantSettings {
  openaiApiKey?: string;
  deepseekApiKey?: string;
  geminiApiKey?: string;
  claudeApiKey?: string;
  googlePlacesApiKey?: string;
  pageSpeedApiKey?: string;
  serperApiKey?: string;
  hunterApiKey?: string;
}

// ── WhatsApp ──────────────────────────────────────────────────────────────

export interface WaAccount {
  _id: string;
  label: string;
  provider: 'cloudapi';
  phoneNumber?: string;
  waPhoneNumberId?: string;
  /** Solo se envía al guardar; la API nunca lo devuelve (HU116). */
  waAccessToken?: string;
  /** La cuenta tiene token guardado (cifrado). */
  hasToken?: boolean;
  waBusinessAccountId?: string;
  waVerifyToken?: string;
  /** Solo se envía al guardar; la API nunca lo devuelve. */
  waAppSecret?: string;
  tokenExpiresAt?: string;
  active: boolean;
  isDefault?: boolean;
  /** Envío de conversiones a Meta Ads (HU109). Solo lectura: se cambia con su endpoint. */
  metaConversions?: WaMetaConversions;
  /** Público de compradores en Meta Ads (HU113). Solo lectura: se cambia con su endpoint. */
  metaAudience?: WaMetaAudience | null;
  /** Registro del número y webhook tras el alta (HU125). */
  setup?: WaSetupState;
  /** Estado de la cuenta en Meta (HU125). */
  metaStatus?: WaMetaStatus;
  /** Primer mensaje recibido (HU125). */
  firstInboundAt?: string;
}

export interface WaSetupState {
  registered: boolean;
  registerError?: string;
  needsPin?: boolean;
  webhook: boolean;
  webhookError?: string;
  checkedAt: string;
}

export interface WaMetaStatus {
  accountReview?: string;
  businessVerification?: string;
  nameStatus?: string;
  requestedName?: string;
  nameRejection?: string;
  quality?: string;
  messagingLimit?: string;
  paymentMethod?: boolean;
  updatedAt?: string;
  error?: string;
}

/** Evento del popup de Embedded Signup que se manda al servidor (HU125). */
export interface WaSignupEventPayload {
  event: 'OPEN' | 'FINISH' | 'FINISH_ONLY_WABA' | 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING' | 'NO_CODE' | 'CANCEL' | 'ERROR';
  step?: string;
  errorMessage?: string;
  errorCode?: string;
  wabaId?: string;
  phoneNumberId?: string;
  businessId?: string;
  coexistence?: boolean;
}

/** Alta que Meta dio por hecha y no quedó conectada (HU125). */
export interface WaPendingSignup {
  wabaId: string;
  phoneNumberId?: string;
  coexistence?: boolean;
  at: string;
  metaConfirmed: boolean;
}

export interface WaMetaConversions {
  enabled: boolean;
  datasetId?: string;
  enabledAt?: string;
  sent?: number;
  lastSentAt?: string;
  lastError?: string;
  lastErrorAt?: string;
}

export interface WaMetaAudience {
  enabled: boolean;
  adAccountId: string;
  adAccountName?: string;
  audienceId?: string;
  uploaded?: number;
  lastSyncAt?: string;
  lastError?: string;
  lastErrorAt?: string;
}

/** Cuenta publicitaria a la que llega el token del número (HU113). */
export interface AdAccountOption {
  id: string;
  name: string;
  /** 1 = activa. */
  status: number;
}

export type WaAccountPayload = Omit<WaAccount, '_id' | 'metaConversions' | 'metaAudience' | 'hasToken'>;

export interface WaStatus {
  connected: boolean;
  state?: string;
  phoneNumber?: string;
  error?: string;
}

export interface WaTestResult {
  success: boolean;
  formattedPhone?: string;
  error?: string;
}

export interface WaOauthConfig {
  appId?: string;
  configId?: string;
}

export interface WaOauthConnectPayload {
  code: string;
  wabaId: string;
  /** Puede faltar en coexistencia: el backend lo busca en la WABA. */
  phoneNumberId?: string;
  /** El número sigue en la app WhatsApp Business (no se re-registra). */
  coexistence?: boolean;
  /** PIN de verificación en dos pasos, si el número ya tenía uno (HU125). */
  pin?: string;
}

/** Estado del acceso de una cuenta de Instagram o Messenger (HU116). */
export type ChannelHealth = 'ok' | 'expiring' | 'needs_reconnect';

// ── Instagram ─────────────────────────────────────────────────────────────

export interface IgAccount {
  _id: string;
  label: string;
  username?: string;
  igBusinessAccountId?: string;
  pageId?: string;
  /** Solo se envía al guardar; la API nunca lo devuelve (HU116). */
  pageAccessToken?: string;
  hasToken?: boolean;
  tokenExpiresAt?: string;
  active: boolean;
  health?: ChannelHealth;
  lastError?: string;
  lastErrorAt?: string;
}

export type IgAccountPayload = Omit<IgAccount, '_id' | 'hasToken' | 'health' | 'lastError' | 'lastErrorAt'>;

export interface IgStatus {
  connected: boolean;
  username?: string;
  error?: string;
}

// ── Messenger (Páginas de Facebook) ───────────────────────────────────────

export interface MsAccount {
  _id: string;
  label: string;
  username?: string;
  pageId?: string;
  pageName?: string;
  /** Solo se envía al guardar; la API nunca lo devuelve (HU116). */
  pageAccessToken?: string;
  hasToken?: boolean;
  tokenExpiresAt?: string;
  active: boolean;
  isDefault?: boolean;
  health?: ChannelHealth;
  lastError?: string;
  lastErrorAt?: string;
  /** Conversiones de los chats de anuncios a Meta Ads (HU121). */
  metaConversions?: WaMetaConversions;
}

export type MsAccountPayload = Omit<MsAccount, '_id' | 'hasToken' | 'health' | 'lastError' | 'lastErrorAt' | 'metaConversions'>;

export interface MsStatus {
  connected: boolean;
  name?: string;
  error?: string;
}

// ── Comunes ───────────────────────────────────────────────────────────────

export interface WebhookResult {
  success: boolean;
  message: string;
}

/** URL pública del webhook + verify token, resueltos por el backend (PUBLIC_API_URL). */
export interface WebhookConfig {
  url?: string;
  verifyToken?: string;
}

export interface TokenRefreshResult {
  success: boolean;
  tokenExpiresAt: string;
}

// ── Plantillas WhatsApp (Cloud API) ───────────────────────────────────────

export type WaTemplateCategory = 'MARKETING' | 'UTILITY' | 'AUTHENTICATION';

export type WaTemplateStatus =
  | 'APPROVED' | 'PENDING' | 'IN_APPEAL' | 'REJECTED' | 'PAUSED' | 'DISABLED';

export type WaHeaderFormat = 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT' | 'LOCATION';

export type WaButtonType = 'QUICK_REPLY' | 'URL' | 'PHONE_NUMBER' | 'COPY_CODE';

/** Cabecera de la plantilla tal como la edita el formulario. */
export interface WaTemplateHeader {
  format: WaHeaderFormat;
  text?: string;
  /** Handle devuelto por Meta; se resuelve solo si se manda mediaUrl. */
  handle?: string;
  mediaUrl?: string;
  example?: string;
}

export interface WaTemplateButton {
  type: WaButtonType;
  text?: string;
  url?: string;
  urlExample?: string;
  phoneNumber?: string;
  example?: string;
}

/** Componente crudo de Meta (lo que devuelve el sync). */
export interface WaTemplateComponent {
  type: string;
  format?: string;
  text?: string;
  example?: Record<string, unknown>;
  buttons?: Record<string, unknown>[];
}

export interface WaTemplate {
  _id: string;
  accountId: string;
  metaId: string;
  name: string;
  category: WaTemplateCategory;
  language: string;
  status: WaTemplateStatus;
  rejectedReason?: string;
  qualityScore?: string;
  body: string;
  headerType?: string;
  headerText?: string;
  /** URL del archivo de ejemplo de la cabecera multimedia (para la vista previa). */
  headerMediaUrl?: string;
  footer?: string;
  components?: WaTemplateComponent[];
}

export type WaOtpType = 'COPY_CODE' | 'ONE_TAP' | 'ZERO_TAP';

/** Opciones exclusivas de las plantillas de autenticación (Meta redacta el texto). */
export interface WaTemplateAuth {
  addSecurityRecommendation?: boolean;
  codeExpirationMinutes?: number;
  otpType: WaOtpType;
  buttonText?: string;
  autofillText?: string;
  packageName?: string;
  signatureHash?: string;
}

export interface WaTemplatePayload {
  accountId: string;
  name: string;
  category: WaTemplateCategory;
  language: string;
  body?: string;
  bodyExamples?: string[];
  header?: WaTemplateHeader;
  footer?: string;
  buttons?: WaTemplateButton[];
  authentication?: WaTemplateAuth;
  allowCategoryChange?: boolean;
}

/** Meta no deja cambiar nombre ni idioma: la edición solo toca componentes. */
export interface WaTemplateUpdatePayload {
  category?: WaTemplateCategory;
  body?: string;
  bodyExamples?: string[];
  header?: WaTemplateHeader;
  footer?: string;
  buttons?: WaTemplateButton[];
  authentication?: WaTemplateAuth;
}

/** Cuenta Cloud API que puede tener plantillas. */
export interface WaTemplateAccount {
  _id: string;
  label: string;
  phoneNumber?: string;
  wabaId?: string;
  active: boolean;
  isDefault: boolean;
  /** false si falta Access Token o WABA ID. */
  ready: boolean;
}

// ── Factories de formularios ──────────────────────────────────────────────

export function blankWaAccount(): WaAccount {
  return {
    _id: '', label: '', provider: 'cloudapi', phoneNumber: '', waPhoneNumberId: '', waAccessToken: '', waBusinessAccountId: '',
    waVerifyToken: '', active: true,
  };
}

export function blankIgAccount(): IgAccount {
  return {
    _id: '', label: '', username: '', igBusinessAccountId: '', pageId: '',
    pageAccessToken: '', active: true,
  };
}

export function blankMsAccount(): MsAccount {
  return {
    _id: '', label: '', username: '', pageId: '', pageName: '',
    pageAccessToken: '', active: true,
  };
}

// ── Conexión guiada de canales (HU118) ───────────────────────────────────

export type ChannelKey = 'whatsapp' | 'instagram' | 'messenger';

export interface ChannelOverviewAccount {
  _id: string;
  label: string;
  handle: string | null;
  active: boolean;
  health: ChannelHealth;
  lastError: string | null;
  tokenExpiresAt: string | null;
}

export interface ChannelOverview {
  channel: ChannelKey;
  lastActivityAt: string | null;
  accounts: ChannelOverviewAccount[];
}

export interface FirstMessageResult {
  received: boolean;
  conversationId?: string;
  contactName?: string | null;
}

export interface MsPendingPage {
  id: string;
  name?: string;
  username?: string;
  picture?: string;
  connectedHere: boolean;
  inOtherCompany: boolean;
}

/** Saludo, "Empezar" y menú de Messenger (HU120). */
export interface MsMenuItem { title: string; type: 'url' | 'message'; value: string; }
export interface MsProfile { greeting: string; getStarted: boolean; menu: MsMenuItem[]; }

/** Respuesta fuera de horario de Instagram o Messenger (HU122). Horas en Lima. */
export interface AwayMessage { enabled: boolean; text: string; from: number; to: number; }
