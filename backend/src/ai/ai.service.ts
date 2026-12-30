import {
  Injectable,
  Inject,
  BadRequestException,
  Logger,
  Optional,
} from '@nestjs/common';
import {
  AiCreditsException,
  AiCreditsService,
} from '../billing/ai-credits.service';
import { AI_FAST_MODEL } from './ai-models.catalog';
import { type AiCallInfo, AiAlertsService } from './alerts/ai-alerts.service';
import type { AiAction } from '../billing/usage-ledger.schema';
import { ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { TenantConfig } from '../settings/tenant-config.schema';
import { DEFAULT_CHAT_MODEL } from './providers/http-ai.provider';
import { AI_CHAT_PROVIDER } from './providers/ai-provider.interface';
import {
  PlatformAiService,
  type PlatformAiAccount,
} from './platform-ai/platform-ai.service';
import type {
  AiChatProvider,
  AiTool,
  AiToolCall,
  ChatMessage,
} from './providers/ai-provider.interface';

export type { AiTool, AiToolCall, ChatMessage };

type AiProvider = 'deepseek' | 'claude' | 'openai' | 'gemini' | 'auto';

/** Keys por-tenant; si faltan se usan las de entorno. */
export interface AiApiKeys {
  deepseek?: string;
  claude?: string;
  openai?: string;
  gemini?: string;
}

interface AiOptions {
  provider?: AiProvider;
  /**
   * Proveedor preferido si hay key suya (de la empresa o del servidor); sin
   * ella se sigue el orden de `provider`. No aplica con la IA de la plataforma.
   */
  prefer?: Exclude<AiProvider, 'auto'>;
  maxTokens?: number;
  model?: string;
  temperature?: number;
  apiKeys?: AiApiKeys;
  /** Tiempo máximo de la llamada; sin él, espera lo que tarde el proveedor. */
  timeoutMs?: number;
  /** Inicio del mensaje de sistema que no cambia entre mensajes (caché). */
  systemCacheChars?: number;
  /** Con Claude, usa el modelo rápido en vez del pedido (HU137). */
  fast?: boolean;
  effort?: 'low' | 'medium' | 'high';
  /** Herramientas que el modelo puede llamar antes de responder. */
  tools?: AiTool[];
  runTool?: (call: AiToolCall) => Promise<unknown>;
  /** Mide la llamada en créditos de la empresa (HU43). */
  meter?: { tenantId: string; action: AiAction; units?: number };
  /** Qué usa la IA, para el aviso de caída (HU150): «Agente X». */
  use?: string;
  /** Si falla, el llamador responde con otra llamada (HU150). */
  auxiliary?: boolean;
  /** Avisa al llamador de los tokens reales de la llamada (HU107). */
  onUsage?: (u: AiCallUsage) => void;
}

export interface AiCallUsage {
  provider: string;
  model?: string;
  inputTokens: number;
  outputTokens: number;
}

type ChatReq = Parameters<AiChatProvider['chat']>[0];

/** De dónde sale la key: de la empresa, de la plataforma (HU85) o del servidor con créditos. */
type KeySource = 'byok' | 'platform' | 'credits';

/** Un proveedor que falló y que quizá otro cubra (modo "auto"). */
interface AutoFailure {
  info: AiCallInfo;
  err: unknown;
}

/** Nombre de cada acción en el aviso de caída (HU150). */
const ACTION_USE: Partial<Record<AiAction, string>> = {
  agent_reply: 'Respuestas de los agentes',
  recovery: 'Recuperación de clientes',
  text: 'Textos con IA',
  scoring: 'Puntaje de leads',
};

const ERROR_LABEL: Record<string, string> = {
  deepseek: 'DeepSeek',
  claude: 'Claude',
  openai: 'OpenAI',
  gemini: 'Gemini',
};

/** Modelo fijo de `chat()` (generadores y puntaje) por proveedor. */
const CHAT_MODEL = {
  deepseek: 'deepseek-chat',
  claude: 'claude-haiku-4-5',
  openai: 'gpt-4o-mini',
} as const;
const CHAT_KEY_ENV = {
  deepseek: 'DEEPSEEK_API_KEY',
  claude: 'CLAUDE_API_KEY',
  openai: 'OPENAI_API_KEY',
} as const;

/** Orden del proveedor "auto" (el mismo de `resolveProvider`). */
// Claude primero (decisión dic-2026: "todo con Claude"); el resto, de respaldo.
const AUTO_ORDER = ['claude', 'deepseek', 'openai', 'gemini'] as const;

const errText = (err: unknown) =>
  err instanceof Error ? err.message : String(err);

/**
 * Fallo de la cuenta del proveedor (saldo, cuota, key, sobrecarga), no del
 * pedido: otro proveedor sí puede responder. Los créditos de la empresa
 * (AiCreditsException) no cuentan: se le acabaron a ella, no al proveedor.
 */
function isAccountError(err: unknown): boolean {
  if (err instanceof AiCreditsException) return false;
  const msg = errText(err);
  return (
    / API error: /.test(msg) &&
    /API usage limits|insufficient|balance|quota|billing|credential|authenticat|unauthori|invalid[^"]{0,20}(api[ _-]?)?key|permission|rate[ _-]?limit|overloaded/i.test(
      msg,
    )
  );
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private deepseekKey: string;
  private claudeKey: string;
  private openaiKey: string;
  private geminiKey: string;

  constructor(
    private configService: ConfigService,
    @Inject(AI_CHAT_PROVIDER) private chatProvider: AiChatProvider,
    // Global (HU43); opcional para las pruebas unitarias.
    @Optional() private credits?: AiCreditsService,
    // HU85; opcional para las pruebas unitarias.
    @Optional() private platform?: PlatformAiService,
    @Optional()
    @Inject(getModelToken(TenantConfig.name))
    private tenantConfigs?: Model<TenantConfig>,
    // HU150; opcional para las pruebas unitarias.
    @Optional() private alerts?: AiAlertsService,
  ) {
    this.deepseekKey = configService.get<string>('DEEPSEEK_API_KEY') ?? '';
    this.claudeKey = configService.get<string>('CLAUDE_API_KEY') ?? '';
    this.openaiKey = configService.get<string>('OPENAI_API_KEY') ?? '';
    this.geminiKey = configService.get<string>('GEMINI_API_KEY') ?? '';
  }

  /** Combina las keys por-tenant con las de entorno (override tiene prioridad). */
  private resolveKeys(override?: AiApiKeys): Required<AiApiKeys> {
    return {
      deepseek: override?.deepseek?.trim() || this.deepseekKey,
      claude: override?.claude?.trim() || this.claudeKey,
      openai: override?.openai?.trim() || this.openaiKey,
      gemini: override?.gemini?.trim() || this.geminiKey,
    };
  }

  /**
   * Cuenta de IA de la plataforma (HU85) si está activa y la empresa no tiene
   * ninguna API key propia; con key propia la empresa elige proveedor y modelo.
   */
  async platformFor(apiKeys?: AiApiKeys): Promise<PlatformAiAccount | null> {
    if (!this.platform) return null;
    if (
      Object.values(apiKeys ?? {}).some((k) =>
        (k as string | undefined)?.trim(),
      )
    )
      return null;
    return this.platform.active();
  }

  /**
   * Keys propias de la empresa para las llamadas que no las traen (`chat()` de
   * textos y puntaje): con alguna propia no se le regala la IA de la plataforma.
   */
  private async tenantKeys(tenantId?: string): Promise<AiApiKeys | undefined> {
    if (!tenantId || !this.tenantConfigs || !Types.ObjectId.isValid(tenantId))
      return undefined;
    const cfg = await this.tenantConfigs
      .findOne({ tenantId: new Types.ObjectId(tenantId) })
      .select('deepseekApiKey claudeApiKey openaiApiKey geminiApiKey')
      .lean<Partial<TenantConfig>>()
      .exec();
    return {
      deepseek: cfg?.deepseekApiKey,
      claude: cfg?.claudeApiKey,
      openai: cfg?.openaiApiKey,
      gemini: cfg?.geminiApiKey,
    };
  }

  /**
   * Llama al proveedor y anota si respondió (HU150). Con `failures` (modo
   * "auto") el fallo se guarda ahí: aún no se sabe si otro proveedor lo cubre.
   */
  private async watched(
    info: AiCallInfo,
    call: () => Promise<string>,
    failures?: AutoFailure[],
  ): Promise<string> {
    if (!this.alerts) return call();
    if (!failures) return this.alerts.watch(info, call);
    const started = new Date();
    try {
      const out = await call();
      this.alerts.ok(info, started);
      return out;
    } catch (err) {
      failures.push({ info, err });
      throw err;
    }
  }

  /** Avisa de los proveedores que fallaron; `servedBy`, el que respondió. */
  private reportFailures(failures: AutoFailure[], servedBy?: string) {
    for (const f of failures) this.alerts?.fail(f.info, f.err, servedBy);
  }

  /**
   * Ejecuta la llamada midiendo créditos si hay `meter`: comprueba saldo antes
   * (salvo key propia o de la plataforma) y anota tokens y modelo al terminar.
   */
  private async metered(
    req: ChatReq,
    meter: AiOptions['meter'],
    source: KeySource,
    send: (req: ChatReq) => Promise<string>,
    options: Pick<AiOptions, 'onUsage' | 'use' | 'auxiliary'> = {},
    failures?: AutoFailure[],
  ): Promise<string> {
    const { onUsage } = options;
    const info: AiCallInfo = {
      provider: req.provider,
      model: req.model ?? DEFAULT_CHAT_MODEL[req.provider],
      source,
      tenantId: meter?.tenantId,
      use:
        options.use ?? (meter && ACTION_USE[meter.action]) ?? 'Textos con IA',
      ...(options.auxiliary ? { auxiliary: true } : {}),
    };
    const run = (r: ChatReq) => this.watched(info, () => send(r), failures);
    const credits = meter ? this.credits : undefined;
    if (!credits && !onUsage) return run(req);
    if (meter && credits && source === 'credits')
      await credits.assertCanSpend(meter.tenantId, meter.action, meter.units);
    const usage = {
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      cacheWrite1hTokens: 0,
      model: req.model,
    };
    const out = await run({
      ...req,
      onUsage: (u) => {
        usage.inputTokens += u.inputTokens;
        usage.outputTokens += u.outputTokens;
        usage.cacheReadTokens += u.cacheReadTokens ?? 0;
        usage.cacheWriteTokens += u.cacheWriteTokens ?? 0;
        usage.cacheWrite1hTokens += u.cacheWrite1hTokens ?? 0;
        usage.model = u.model ?? usage.model;
      },
    });
    if (meter && credits)
      await credits.record(
        meter.tenantId,
        meter.action,
        {
          byok: source === 'byok',
          platform: source === 'platform',
          provider: req.provider,
          ...usage,
        },
        meter.units,
      );
    onUsage?.({
      provider: req.provider,
      model: usage.model,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
    });
    return out;
  }

  async chat(prompt: string, options: AiOptions = {}): Promise<string> {
    const provider = options.provider ?? 'auto';
    // `??` y no un default de desestructuración: los agentes viejos guardan
    // `maxTokens: null` y OpenAI rechaza el body con un null ahí.
    const maxTokens = options.maxTokens ?? 1024;
    const messages: ChatMessage[] = [{ role: 'user', content: prompt }];

    const platform = await this.platformFor(
      options.apiKeys ?? (await this.tenantKeys(options.meter?.tenantId)),
    );
    if (platform)
      return this.metered(
        {
          provider: platform.provider,
          apiKey: platform.apiKey,
          model: platform.model,
          maxTokens,
          messages,
          errorLabel: ERROR_LABEL[platform.provider],
        },
        options.meter,
        'platform',
        (r) => this.chatProvider.chat(r),
        { use: options.use },
      );

    const keys = {
      deepseek: this.deepseekKey,
      claude: this.claudeKey,
      openai: this.openaiKey,
    };
    const run = (p: keyof typeof keys, failures?: AutoFailure[]) =>
      this.metered(
        {
          provider: p,
          apiKey: keys[p],
          model: CHAT_MODEL[p],
          maxTokens,
          messages,
          errorLabel: ERROR_LABEL[p],
        },
        options.meter,
        'credits',
        (r) => this.chatProvider.chat(r),
        { use: options.use },
        failures,
      );

    if (provider !== 'auto') {
      if (provider === 'gemini')
        throw new BadRequestException('Proveedor no soportado: gemini');
      if (!keys[provider])
        throw new BadRequestException(
          `${CHAT_KEY_ENV[provider]} no configurada`,
        );
      return run(provider);
    }

    // "auto": Claude primero, pero si un proveedor falla por la cuenta
    // (key inválida, sin saldo, cuota) pasa al siguiente, como chatAuto.
    const order = (['claude', 'deepseek', 'openai'] as const).filter(
      (p) => keys[p],
    );
    if (!order.length)
      throw new BadRequestException(
        'No hay API key de IA configurada (DEEPSEEK_API_KEY, CLAUDE_API_KEY o OPENAI_API_KEY)',
      );
    let lastErr: unknown;
    const failures: AutoFailure[] = [];
    for (const p of order) {
      try {
        const out = await run(p, failures);
        this.reportFailures(failures, p);
        return out;
      } catch (err) {
        if (!isAccountError(err)) {
          this.reportFailures(failures);
          throw err;
        }
        lastErr = err;
        this.logger.warn(
          `IA "auto": ${p} no disponible (${errText(err).slice(0, 160)}); se prueba el siguiente proveedor`,
        );
      }
    }
    this.reportFailures(failures);
    throw lastErr;
  }

  /** Resuelve qué proveedor usar según las keys disponibles. */
  private resolveProvider(
    provider: AiProvider,
    keys: Required<AiApiKeys>,
  ): 'deepseek' | 'claude' | 'openai' | 'gemini' {
    if (provider === 'claude' || (provider === 'auto' && keys.claude))
      return 'claude';
    if (provider === 'deepseek' || (provider === 'auto' && keys.deepseek))
      return 'deepseek';
    if (provider === 'openai' || (provider === 'auto' && keys.openai))
      return 'openai';
    if (provider === 'gemini' || (provider === 'auto' && keys.gemini))
      return 'gemini';
    throw new BadRequestException(
      'No hay API key de IA configurada (DeepSeek, Claude, OpenAI o Gemini)',
    );
  }

  /** ¿Hay alguna key de IA utilizable: de la empresa, de la plataforma o del servidor? */
  async hasAnyKey(apiKeys?: AiApiKeys): Promise<boolean> {
    if (await this.platformFor(apiKeys)) return true;
    return Object.values(this.resolveKeys(apiKeys)).some(Boolean);
  }

  /** ¿Responderá Claude? Es el único con modelo rápido probado (HU137). */
  async usesClaude(
    provider: AiProvider = 'auto',
    apiKeys?: AiApiKeys,
  ): Promise<boolean> {
    const platform = await this.platformFor(apiKeys);
    if (platform) return platform.provider === 'claude';
    if (provider !== 'auto' && provider !== 'claude') return false;
    return !!this.resolveKeys(apiKeys).claude;
  }

  /** Chat con historial de mensajes (system + turnos). */
  async chatMessages(
    messages: ChatMessage[],
    options: AiOptions = {},
  ): Promise<string> {
    const provider = options.provider ?? 'auto';
    const maxTokens = options.maxTokens ?? 1024;
    const temperature = options.temperature ?? 0.4;
    // trata cadena vacía como "usar el modelo por defecto"
    const model = options.model?.trim() || undefined;
    const base = {
      maxTokens,
      temperature,
      messages,
      timeoutMs: options.timeoutMs,
      systemCacheChars: options.systemCacheChars,
      effort: options.effort,
    };
    let req: ChatReq;
    let source: KeySource;
    const platform = await this.platformFor(options.apiKeys);
    if (platform) {
      // La plataforma fija proveedor y modelo, pida lo que pida el agente.
      req = {
        ...base,
        provider: platform.provider,
        apiKey: platform.apiKey,
        model: platform.model,
      };
      source = 'platform';
    } else {
      const keys = this.resolveKeys(options.apiKeys);
      const preferred = !!options.prefer && !!keys[options.prefer];
      const resolved = preferred
        ? options.prefer!
        : this.resolveProvider(provider, keys);
      req = { ...base, provider: resolved, apiKey: keys[resolved], model };
      // Con la key propia de la empresa no se descuentan créditos (HU43).
      source = options.apiKeys?.[resolved]?.trim() ? 'byok' : 'credits';
      if (provider === 'auto' && !preferred)
        return this.chatAuto(base, model, keys, options);
    }
    return this.runChat(req, source, options);
  }

  private runChat(
    req: ChatReq,
    source: KeySource,
    options: AiOptions,
    failures?: AutoFailure[],
  ): Promise<string> {
    const { tools, runTool } = options;
    if (options.fast && req.provider === 'claude')
      req = { ...req, model: AI_FAST_MODEL };
    if (tools?.length && runTool)
      return this.metered(
        req,
        options.meter,
        source,
        (r) => this.chatProvider.chatWithTools({ ...r, tools, runTool }),
        options,
        failures,
      );
    return this.metered(
      req,
      options.meter,
      source,
      (r) => this.chatProvider.chat(r),
      options,
      failures,
    );
  }

  /**
   * Proveedor "auto": prueba los proveedores con key en orden y, si uno falla
   * por la cuenta (sin saldo, cuota agotada o key inválida), pasa al
   * siguiente. Antes se quedaba en el primero: con DeepSeek sin saldo todos
   * los agentes en "auto" dejaron de responder (dic-2026).
   */
  private async chatAuto(
    base: Omit<ChatReq, 'provider' | 'apiKey' | 'model'>,
    model: string | undefined,
    keys: Required<AiApiKeys>,
    options: AiOptions,
  ): Promise<string> {
    const order = AUTO_ORDER.filter((p) => keys[p]);
    if (!order.length) this.resolveProvider('auto', keys);
    let lastErr: unknown;
    const failures: AutoFailure[] = [];
    for (const p of order) {
      const source: KeySource = options.apiKeys?.[p]?.trim()
        ? 'byok'
        : 'credits';
      try {
        // El modelo pedido vale para el primero; al cambiar de proveedor,
        // cada uno usa el suyo por defecto.
        const out = await this.runChat(
          {
            ...base,
            provider: p,
            apiKey: keys[p],
            model: p === order[0] ? model : undefined,
          },
          source,
          options,
          failures,
        );
        this.reportFailures(failures, p);
        return out;
      } catch (err) {
        if (!isAccountError(err)) {
          this.reportFailures(failures);
          throw err;
        }
        lastErr = err;
        this.logger.warn(
          `IA "auto": ${p} no disponible (${errText(err).slice(0, 160)}); se prueba el siguiente proveedor`,
        );
      }
    }
    this.reportFailures(failures);
    throw lastErr;
  }

  /** Modelos que la API key del tenant puede usar hoy en ese proveedor. */
  async listModels(
    provider: 'deepseek' | 'claude' | 'openai' | 'gemini',
    apiKeys?: AiApiKeys,
  ): Promise<string[]> {
    const keys = this.resolveKeys(apiKeys);
    const key = keys[provider];
    if (!key) throw new BadRequestException(`No hay API key de ${provider}`);
    return this.chatProvider.listModels(provider, key);
  }

  parseJson<T>(text: string): T {
    const match = text.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
    if (!match)
      throw new BadRequestException('La IA devolvió una respuesta inválida');
    try {
      return JSON.parse(match[0]) as T;
    } catch {
      // Casi siempre es una respuesta cortada por el tope de tokens.
      throw new BadRequestException(
        'La IA devolvió una respuesta incompleta o con formato inválido',
      );
    }
  }
}
