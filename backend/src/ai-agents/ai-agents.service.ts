import {
  Injectable,
  NotFoundException,
  Logger,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AiAgent, HandoffTarget } from './ai-agent.schema';
import { KnowledgeDoc } from './knowledge-doc.schema';
import { AgentFile } from './agent-file.schema';
import {
  CreateAiAgentDto,
  UpdateAiAgentDto,
  AddDocDto,
  AgentFileDto,
} from './dto/ai-agent.dto';
import { RagService } from './rag.service';
import { AiService, ChatMessage, AiApiKeys } from '../ai/ai.service';
import { AiCreditsException } from '../billing/ai-credits.service';
import {
  AI_MODEL_CATALOG,
  AiModelOption,
  isChatModel,
  mergeWithCatalog,
} from '../ai/ai-models.catalog';
import type { AiProviderId } from '../ai/providers/ai-provider.interface';
import { TenantConfig } from '../settings/tenant-config.schema';
import { WaMediaType } from '../whatsapp/whatsapp.service';
import { normalizeStoreUrl } from './store/woo-store.service';
import { StoreCatalogService } from '../store/store-catalog.service';
import { WooConnectionService } from '../store/woo-connection.service';
import { StoreToolSession } from './store/store-tools';
import {
  adLinksInText,
  domainOf,
  withAdParams,
  type AdLinkOptions,
  type AdLinkSettings,
} from '../shared/ad-link';
import { parseTriage, type Triage, triageMessages } from './triage';
import {
  correctionPrompt,
  dropUnsupported,
  isClean,
  unsupported,
} from './answer-check';
import {
  formatForChat,
  optionsAsText,
  parseOptionsToken,
  WHATSAPP_FORMAT_HINT,
  META_DM_OPTIONS_HINT,
} from './chat-links';
import { CalendarService } from '../calendar/calendar.service';
import { formatLocal } from '../calendar/availability';
import { AgentBooking } from './calendar/agent-booking.schema';
import {
  agentCalendar,
  assertAgentCalendar,
  type AgentCalendarConfig,
} from './calendar/agent-calendar';
import {
  CalendarToolSession,
  type BookedCita,
  type BookingStore,
} from './calendar/calendar-tools';
import type { AiToolCall } from '../ai/ai.service';
import type { AiTool } from '../ai/providers/ai-provider.interface';
import { PromptVersionsService } from './insights/prompt-versions.service';
import type { PromptVersionSource } from './insights/prompt-insights.schemas';

// Igual que AI_HISTORY_LIMIT de la bandeja: si el chat pasó por manual, el
// agente tiene que ver lo que escribió la persona antes de retomar.
const HISTORY_LIMIT = 20;
const SEND_FILE_TOKEN = /\{\{SEND_FILE:([a-zA-Z0-9_-]+)\}\}/g;
/** {{HANDOFF}} o {{HANDOFF:motivo breve}} — deriva el chat a una persona. */
const HANDOFF_TOKEN = /\{\{HANDOFF(?::([^}]*))?\}\}/g;
/** {{NO_RESPONDER}} o {{NO_RESPONDER:motivo}} — el agente decide no contestar. */
const SILENCE_TOKEN = /\{\{NO_RESPONDER(?::([^}]*))?\}\}/g;

export interface AgentFileSend {
  url: string;
  contentType?: string;
  name: string;
  /**
   * Solo en fotos de producto de la tienda (van antes del texto). Con texto, es
   * el mensaje del agente; vacío, el pie es el nombre del producto.
   */
  caption?: string;
  /** Instagram y Messenger: la foto sale como tarjeta con precio y botón (HU120). */
  card?: { title: string; subtitle?: string; url?: string };
}

/** {{FECHA_HORA_LIMA}} y parecidos: la fecha y la hora van al final del prompt. */
const NOW_TOKEN = /\{\{\s*FECHA(?:_Y)?_HORA\w*\s*\}\}/gi;
/** {{ES_INICIO_CONVERSACION}}: para que el agente salude una sola vez. */
const START_TOKEN = /\{\{\s*ES_INICIO\w*\s*\}\}/gi;
/** El clasificador ahorra tiempo; si tarda más que esto, se sigue sin él. */
const TRIAGE_TIMEOUT_MS = 8000;

/** WhatsApp admite pies de foto de hasta 1024 caracteres. */
const MAX_CAPTION = 1024;

/** "jueves, 3 de diciembre de 2026" en la zona horaria del agente. */
export function todayLabel(timeZone: string, now = new Date()): string {
  try {
    return new Intl.DateTimeFormat('es-PE', {
      timeZone,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

/** Los huecos del sistema se resuelven al final: así lo fijo se puede cachear. */
const promptWithoutTokens = (prompt: string) =>
  prompt
    .replace(
      NOW_TOKEN,
      'la fecha y hora que figuran al final de estas instrucciones',
    )
    .replace(
      START_TOKEN,
      '«inicio de la conversación», al final de estas instrucciones,',
    );

/** "11:40" en la zona horaria del agente. */
export function timeLabel(timeZone: string, now = new Date()): string {
  try {
    return new Intl.DateTimeFormat('es-PE', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(now);
  } catch {
    return now.toISOString().slice(11, 16);
  }
}

/** '' quita la tienda; cualquier otra cosa tiene que ser una URL https pública. */
function storePatch(dto: CreateAiAgentDto | UpdateAiAgentDto) {
  if (dto.storeUrl === undefined) return {};
  const url = dto.storeUrl.trim();
  return { storeUrl: url ? normalizeStoreUrl(url) : undefined };
}

/** El agente pidió que una persona tome la conversación. */
export interface AgentHandoff {
  reason?: string;
}

/** El agente decidió no contestar este mensaje. */
export interface AgentSilence {
  reason: string;
}

/** Contexto de la conversación que necesita el agente para agendar. */
export interface AgentAnswerOptions {
  channelHint?: string;
  channel?: string;
  /** Anuncio vigente del chat: se agrega a los enlaces de la empresa (HU154). */
  adId?: string;
  conversationId?: string;
  contactName?: string;
  contactEmail?: string;
  /** Teléfono que garantiza el canal (WhatsApp), para verificar pedidos. */
  contactPhone?: string;
  /** Playground: las herramientas que escriben (agendar) solo simulan. */
  simulate?: boolean;
  /**
   * Se le ofrece la marca {{NO_RESPONDER}}. Quien llama decide los límites
   * (nunca en el primer mensaje ni dos veces seguidas).
   */
  allowSilence?: boolean;
  /** Turnos anteriores que lee; por defecto HISTORY_LIMIT. */
  historyLimit?: number;
}

/** Recorta la campaña y deja solo dominios válidos y sin repetir (HU154). */
export function normalizeAdLinks(i: AdLinkSettings): AdLinkSettings {
  const domains = (i.domains ?? []).filter((d) => d.trim());
  const clean = domains.map((d) => {
    const host = domainOf(d);
    if (!host)
      throw new BadRequestException(`«${d.slice(0, 80)}» no es una web válida`);
    return host;
  });
  return {
    enabled: i.enabled !== false,
    campaign: (i.campaign ?? '').trim(),
    domains: [...new Set(clean)],
  };
}

/** Webs de la empresa que reciben el anuncio: su tienda y las que añadió. */
function adLinkOptions(
  agent: Pick<AiAgent, 'storeUrl' | 'adLinks'>,
  o: AgentAnswerOptions,
): AdLinkOptions {
  const s = agent.adLinks;
  const store = agent.storeUrl ? domainOf(agent.storeUrl) : undefined;
  return {
    adId: s?.enabled === false ? undefined : o.adId,
    campaign: s?.campaign,
    channel: o.channel ?? 'chat',
    hosts: [...(store ? [store] : []), ...(s?.domains ?? [])],
  };
}

/** Deja los números en E.164 sin '+' y descarta los vacíos o duplicados. */
function normalizePhones(numbers?: string[]): string[] {
  const clean = (numbers ?? [])
    .map((n) => n.replace(/\D/g, ''))
    .filter((n) => n.length >= 8);
  return [...new Set(clean)];
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Limpia los destinatarios del aviso: teléfonos en E.164 sin '+', correos en
 * minúsculas; descarta los inválidos y los repetidos en el mismo canal.
 */
export function normalizeHandoffTargets(
  targets?: HandoffTarget[],
): HandoffTarget[] {
  const seen = new Set<string>();
  const out: HandoffTarget[] = [];
  for (const t of targets ?? []) {
    const to =
      t.channel === 'email'
        ? t.to.trim().toLowerCase()
        : t.to.replace(/\D/g, '');
    const valid = t.channel === 'email' ? EMAIL_RE.test(to) : to.length >= 8;
    const key = `${t.channel}:${to}`;
    if (!valid || seen.has(key)) continue;
    seen.add(key);
    // SMS sale siempre por el proveedor de la empresa: no hay cuenta que elegir.
    const accountId =
      t.channel !== 'sms' && t.accountId && Types.ObjectId.isValid(t.accountId)
        ? t.accountId
        : undefined;
    out.push({ channel: t.channel, to, ...(accountId ? { accountId } : {}) });
  }
  return out;
}

@Injectable()
export class AiAgentsService {
  private readonly logger = new Logger(AiAgentsService.name);

  constructor(
    @InjectModel(AiAgent.name) private agentModel: Model<AiAgent>,
    @InjectModel(KnowledgeDoc.name) private docModel: Model<KnowledgeDoc>,
    @InjectModel(AgentFile.name) private fileModel: Model<AgentFile>,
    @InjectModel(TenantConfig.name) private configModel: Model<TenantConfig>,
    @InjectModel(AgentBooking.name) private bookingModel: Model<AgentBooking>,
    private rag: RagService,
    private ai: AiService,
    private store: StoreCatalogService,
    private woo: WooConnectionService,
    private calendar: CalendarService,
    private versions: PromptVersionsService,
  ) {}

  /** Lee las API keys de IA configuradas por el tenant. */
  async getTenantApiKeys(
    tenantId: string | Types.ObjectId,
  ): Promise<AiApiKeys> {
    const cfg = await this.configModel
      .findOne({ tenantId: new Types.ObjectId(String(tenantId)) })
      .exec();
    return {
      openai: cfg?.openaiApiKey,
      deepseek: cfg?.deepseekApiKey,
      gemini: cfg?.geminiApiKey,
      claude: cfg?.claudeApiKey,
    };
  }

  /** La IA de la plataforma aplica a la empresa (HU85): sin key propia y activa. */
  async platformAi(
    tenantId: string,
  ): Promise<{ active: boolean; provider?: string; model?: string }> {
    const acc = await this.ai.platformFor(
      await this.getTenantApiKeys(tenantId),
    );
    return acc
      ? { active: true, provider: acc.provider, model: acc.model }
      : { active: false };
  }

  // ---- CRUD agentes ----

  private tenantMatch(tenantId: string): { $in: (string | Types.ObjectId)[] } {
    const values: (string | Types.ObjectId)[] = [tenantId];
    if (Types.ObjectId.isValid(tenantId))
      values.push(new Types.ObjectId(tenantId));
    return { $in: values };
  }

  findAll(tenantId: string) {
    return this.agentModel
      .find({ tenantId: this.tenantMatch(tenantId) })
      .sort({ createdAt: -1 })
      .exec();
  }

  async findOne(id: string, tenantId: string): Promise<AiAgent> {
    const doc = await this.agentModel
      .findOne({
        _id: new Types.ObjectId(id),
        tenantId: this.tenantMatch(tenantId),
      })
      .exec();
    if (!doc) throw new NotFoundException('Agente no encontrado');
    return doc;
  }

  create(tenantId: string, userId: string, dto: CreateAiAgentDto) {
    if (dto.calendar) assertAgentCalendar(dto.calendar);
    return this.agentModel.create({
      ...dto,
      accountIds: (dto.accountIds ?? []).map((a) => new Types.ObjectId(a)),
      instagramAccountIds: (dto.instagramAccountIds ?? []).map(
        (a) => new Types.ObjectId(a),
      ),
      messengerAccountIds: (dto.messengerAccountIds ?? []).map(
        (a) => new Types.ObjectId(a),
      ),
      emailAccountIds: (dto.emailAccountIds ?? []).map(
        (a) => new Types.ObjectId(a),
      ),
      handoffTargets: normalizeHandoffTargets(dto.handoffTargets),
      handoffNumbers: normalizePhones(dto.handoffNumbers),
      handoffAccountId: dto.handoffAccountId
        ? new Types.ObjectId(dto.handoffAccountId)
        : undefined,
      ...storePatch(dto),
      ...(dto.adLinks ? { adLinks: normalizeAdLinks(dto.adLinks) } : {}),
      tenantId: new Types.ObjectId(tenantId),
      createdBy: new Types.ObjectId(userId),
    });
  }

  async update(
    id: string,
    tenantId: string,
    dto: UpdateAiAgentDto,
    userId?: string,
  ) {
    if (dto.calendar) assertAgentCalendar(dto.calendar);
    // El prompt anterior va al historial para poder volver atrás.
    const previous =
      dto.systemPrompt !== undefined
        ? (await this.findOne(id, tenantId)).systemPrompt
        : undefined;
    const patch: Record<string, unknown> = { ...dto };
    if (dto.accountIds)
      patch.accountIds = dto.accountIds.map((a) => new Types.ObjectId(a));
    if (dto.instagramAccountIds)
      patch.instagramAccountIds = dto.instagramAccountIds.map(
        (a) => new Types.ObjectId(a),
      );
    if (dto.messengerAccountIds)
      patch.messengerAccountIds = dto.messengerAccountIds.map(
        (a) => new Types.ObjectId(a),
      );
    if (dto.emailAccountIds)
      patch.emailAccountIds = dto.emailAccountIds.map(
        (a) => new Types.ObjectId(a),
      );
    if (dto.handoffTargets)
      patch.handoffTargets = normalizeHandoffTargets(dto.handoffTargets);
    if (dto.handoffNumbers)
      patch.handoffNumbers = normalizePhones(dto.handoffNumbers);
    if (dto.handoffAccountId !== undefined)
      patch.handoffAccountId = dto.handoffAccountId
        ? new Types.ObjectId(dto.handoffAccountId)
        : null;
    if (dto.storeUrl !== undefined)
      patch.storeUrl = storePatch(dto).storeUrl ?? null;
    if (dto.adLinks) patch.adLinks = normalizeAdLinks(dto.adLinks);
    const doc = await this.agentModel
      .findOneAndUpdate(
        { _id: new Types.ObjectId(id), tenantId: this.tenantMatch(tenantId) },
        { $set: patch },
        { new: true },
      )
      .exec();
    if (!doc) throw new NotFoundException('Agente no encontrado');
    if (previous !== undefined && previous !== doc.systemPrompt)
      await this.versions.record({
        tenantId,
        agentId: id,
        previous,
        source: 'manual',
        userId,
      });
    return doc;
  }

  /**
   * Cambia solo el prompt, si sigue siendo `expected` (nadie lo editó entre
   * medio), y guarda el anterior en el historial.
   */
  async replacePrompt(params: {
    id: string;
    tenantId: string;
    expected: string;
    next: string;
    source: PromptVersionSource;
    userId?: string;
    note?: string;
  }): Promise<AiAgent> {
    const doc = await this.agentModel
      .findOneAndUpdate(
        {
          _id: new Types.ObjectId(params.id),
          tenantId: this.tenantMatch(params.tenantId),
          systemPrompt: params.expected,
        },
        { $set: { systemPrompt: params.next } },
        { new: true },
      )
      .exec();
    if (!doc)
      throw new ConflictException(
        'El prompt cambió mientras tanto. Recarga la página e inténtalo de nuevo.',
      );
    await this.versions.record({
      tenantId: params.tenantId,
      agentId: params.id,
      previous: params.expected,
      source: params.source,
      userId: params.userId,
      note: params.note,
    });
    return doc;
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    await this.rag.deleteByAgent(id);
    await this.docModel.deleteMany({ agentId: new Types.ObjectId(id) }).exec();
    await this.fileModel.deleteMany({ agentId: new Types.ObjectId(id) }).exec();
    await this.agentModel.deleteOne({ _id: new Types.ObjectId(id) }).exec();
    return { deleted: true };
  }

  // ---- Base de conocimiento (RAG) ----

  listDocs(agentId: string, tenantId: string) {
    return this.docModel
      .find({
        agentId: new Types.ObjectId(agentId),
        tenantId: this.tenantMatch(tenantId),
      })
      .sort({ createdAt: -1 })
      .exec();
  }

  async addDoc(agentId: string, tenantId: string, dto: AddDocDto) {
    await this.findOne(agentId, tenantId);
    if (!dto.url) throw new BadRequestException('Falta la URL del archivo');
    const doc = await this.docModel.create({
      tenantId: new Types.ObjectId(tenantId),
      agentId: new Types.ObjectId(agentId),
      filename: dto.filename,
      url: dto.url,
      key: dto.key,
      contentType: dto.contentType,
      status: 'processing',
    });
    void this.processDoc(doc.id, tenantId, agentId, dto);
    return doc;
  }

  private async processDoc(
    docId: string,
    tenantId: string,
    agentId: string,
    dto: AddDocDto,
  ) {
    try {
      const res = await fetch(dto.url);
      if (!res.ok)
        throw new Error(`No se pudo descargar el archivo (${res.status})`);
      const buffer = Buffer.from(await res.arrayBuffer());
      const { chunkCount, charCount } = await this.rag.ingest(
        tenantId,
        agentId,
        docId,
        buffer,
        dto.contentType,
      );
      await this.docModel
        .updateOne(
          { _id: new Types.ObjectId(docId) },
          { $set: { status: 'ready', chunkCount, charCount } },
        )
        .exec();
    } catch (err) {
      this.logger.error(`Error procesando doc ${docId}: ${String(err)}`);
      await this.docModel
        .updateOne(
          { _id: new Types.ObjectId(docId) },
          { $set: { status: 'error', error: String(err) } },
        )
        .exec();
    }
  }

  async deleteDoc(agentId: string, docId: string, tenantId: string) {
    const doc = await this.docModel
      .findOne({
        _id: new Types.ObjectId(docId),
        agentId: new Types.ObjectId(agentId),
        tenantId: this.tenantMatch(tenantId),
      })
      .exec();
    if (!doc) throw new NotFoundException('Documento no encontrado');
    await this.rag.deleteByDoc(docId);
    await this.docModel.deleteOne({ _id: doc._id }).exec();
    return { deleted: true };
  }

  // ---- Archivos enviables ----

  listFiles(agentId: string, tenantId: string) {
    return this.fileModel
      .find({
        agentId: new Types.ObjectId(agentId),
        tenantId: this.tenantMatch(tenantId),
      })
      .sort({ alias: 1 })
      .exec();
  }

  async addFile(agentId: string, tenantId: string, dto: AgentFileDto) {
    await this.findOne(agentId, tenantId);
    if (!dto.alias || !dto.url)
      throw new BadRequestException('Faltan alias o URL');
    const alias = dto.alias.toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (!alias)
      throw new BadRequestException(
        'El alias solo puede contener letras, números, guiones y guiones bajos',
      );
    try {
      return await this.fileModel.create({
        tenantId: new Types.ObjectId(tenantId),
        agentId: new Types.ObjectId(agentId),
        alias,
        name: dto.name,
        filename: dto.filename,
        url: dto.url,
        key: dto.key,
        contentType: dto.contentType,
      });
    } catch (err: unknown) {
      const e = err as { code?: number };
      if (e.code === 11000)
        throw new BadRequestException(
          `Ya existe un archivo con el alias "${alias}" en este agente`,
        );
      throw err;
    }
  }

  async deleteFile(agentId: string, fileId: string, tenantId: string) {
    const file = await this.fileModel
      .findOne({
        _id: new Types.ObjectId(fileId),
        agentId: new Types.ObjectId(agentId),
        tenantId: this.tenantMatch(tenantId),
      })
      .exec();
    if (!file) throw new NotFoundException('Archivo no encontrado');
    await this.fileModel.deleteOne({ _id: file._id }).exec();
    return { deleted: true };
  }

  // ---- Generación de respuesta ----

  /** Construye la sección de archivos para inyectar en el system prompt. */
  private buildFilesPromptSection(files: AgentFile[]): string {
    if (!files.length) return '';
    const list = files
      .map((f) => `{{SEND_FILE:${f.alias}}} → ${f.name} (${f.filename})`)
      .join('\n');
    return `\n\n--- ARCHIVOS QUE PUEDES ENVIAR ---\nCuando el cliente lo pida o sea muy relevante, incluye el token exacto en tu respuesta para enviar el archivo (puede ir antes o después de tu texto):\n\n${list}\n\nIMPORTANTE: Usa estos tokens solo cuando realmente debas enviar el archivo. El texto de tu respuesta (sin los tokens) se enviará como mensaje de texto normal.\n--- FIN ARCHIVOS ---`;
  }

  /** Sección del prompt que le enseña al agente a derivar el chat a una persona. */
  private buildHandoffPromptSection(agent: AiAgent): string {
    if (!agent.handoffEnabled) return '';
    const criteria = agent.handoffInstructions?.trim()
      ? `\n\nDeriva especialmente cuando: ${agent.handoffInstructions.trim()}`
      : '';
    return `\n\n--- DERIVAR A UNA PERSONA ---\nSi el cliente pide hablar con una persona, se molesta, reclama, o la consulta excede lo que puedes resolver, incluye el token exacto {{HANDOFF:motivo breve}} en tu respuesta${agent.storeUrl ? ' (o usa la herramienta derivar_a_humano, que además deja un resumen)' : ''}.\nAl usarlo se avisa a un agente humano para que entre a la plataforma y continúe el chat, y tú dejas de responder esta conversación.\nEscribe antes del token una frase avisando al cliente que lo estás derivando; el token se elimina y nunca se le muestra.${criteria}\nUsa el token una sola vez y solo cuando de verdad haga falta: una vez derivado no podrás volver a contestar.\n--- FIN DERIVAR ---`;
  }

  /** Le enseña al agente a quedarse callado cuando contestar no aporta. */
  private buildSilencePromptSection(): string {
    return `\n\n--- NO RESPONDER ---\nSi contestar no aporta nada, puedes no responder: escribe solo el token exacto {{NO_RESPONDER:motivo breve}} y nada más; no se enviará ningún mensaje al cliente y el equipo verá el motivo.\nÚsalo solo cuando el mensaje sea publicidad o promoción de terceros, una cadena reenviada, o un "gracias", "ok" o emoji después de que la conversación ya terminó.\nNunca lo uses si el cliente hace una pregunta, pide algo, se queja o muestra interés: en esos casos responde.\n--- FIN NO RESPONDER ---`;
  }

  /** Quita SIEMPRE la marca {{NO_RESPONDER}}; devuelve el motivo si apareció. */
  private parseSilenceToken(reply: string): {
    text: string;
    reason: string | null;
  } {
    let reason: string | null = null;
    const text = reply
      .replace(SILENCE_TOKEN, (_, r?: string) => {
        reason ??= r?.trim() || 'sin motivo';
        return '';
      })
      .trim();
    return { text, reason };
  }

  /** Le dice al agente que tiene la tienda en vivo y cómo usar sus herramientas. */
  private buildStorePromptSection(agent: AiAgent): string {
    if (!agent.storeUrl) return '';
    const cart =
      agent.storeCartMode === 'multi'
        ? 'El link de pago admite varios productos a la vez.'
        : 'El link de pago carga un producto por link; si son varios, la herramienta devuelve un link por producto.';
    return `\n\n--- TIENDA ONLINE EN VIVO (${agent.storeUrl}) ---\nTienes herramientas que consultan la tienda en tiempo real: buscar_producto (precio, stock, link e id), enviar_foto_producto (foto con pie de foto), generar_link_pago (checkout con el pedido cargado)${agent.handoffEnabled ? ' y derivar_a_humano' : ''}.\nLlámalas directamente, sin avisar antes al cliente que vas a revisar. Precios, stock, links e ids salen SOLO de lo que devuelven en esta respuesta: nunca los inventes ni los recuerdes de mensajes anteriores. Si el cliente pregunta por varios productos, búscalos todos a la vez.\n${cart}\nCada producto trae "coincidencia": exacta; parcial (coincide solo en parte: revisa que sirva para lo que pidió y ofrécelo como opción, no como si fuera lo mismo); aproximada (se corrigió una letra: confirma con el cliente que es ese antes de venderlo); o relacionada (lo que pidió solo aparece en la descripción o la marca, no en el nombre: preséntalo como relacionado). Si el cliente describe un síntoma, no recomiendes un medicamento como tratamiento: menciona opciones como información y sugiere consultar al médico o al químico farmacéutico.\nprecio_regular (oferta), stock_bajo y requiere_receta solo vienen cuando aplican. Con requiere_receta, avisa que se vende con receta médica.\nCon precio_confirmado: false, di que el precio y el stock son referenciales y comparte el link del producto.\nNunca digas que un producto no existe ni que no lo vendemos: si la búsqueda no lo encuentra, di que no lo encontraste con ese nombre.\nSi lo que pidió no aparece con coincidencia exacta, no digas que sí lo tienes ni llames equivalente, genérico o sustituto a otro producto, salvo que el nombre del producto muestre el mismo principio activo y la misma concentración. No digas de qué está hecho un producto que no encontraste.\nNo ofrezcas avisar cuando vuelva el stock ni nada que no puedas hacer con tus herramientas.\nSi buscar_producto devuelve error web_no_responde, no adivines: comparte link_busqueda y ofrece un asesor.\nLinks: pega la URL completa tal como la devuelve la herramienta, sola en su línea y sin formato (nada de [texto](url), asteriscos ni signos pegados).\n--- FIN TIENDA ---`;
  }

  /** Le enseña al agente a ofrecer horarios reales y agendar. */
  private buildCalendarPromptSection(
    cal: AgentCalendarConfig,
    now: Date,
  ): string {
    const extra = cal.instructions?.trim()
      ? `\nIndicaciones de la empresa para agendar: ${cal.instructions.trim()}`
      : '';
    return `\n\n--- AGENDA (calendario de la empresa) ---\nAhora es ${formatLocal(now, cal.timeZone)} (zona ${cal.timeZone}). Las citas duran ${cal.durationMinutes} minutos${cal.video ? ' e incluyen videollamada' : ''}.\nCuando el cliente quiera una cita, reunión, llamada o demo:\n1. Llama a consultar_disponibilidad (con las fechas y horas que pida, si las dice) y ofrece 2 o 3 horarios con el campo "texto". Nunca propongas horarios que no salieron de la herramienta.\n2. Pide su nombre y, si quiere la invitación, su correo.\n3. Cuando elija, llama a agendar_cita con el campo "inicio" exacto del horario elegido.\n4. Confirma día, hora y zona horaria${cal.video ? ', y comparte el enlace de la videollamada si lo devolvió' : ''}.\nSi una herramienta devuelve error o no tienes herramientas de agenda, no inventes horarios: di que un asesor le confirmará la cita. Si el horario ya no está libre, ofrece las alternativas que devuelve.\nNo puedes reprogramar ni cancelar citas: para eso, deriva a una persona.${extra}\n--- FIN AGENDA ---`;
  }

  /** Registro de citas del agente (idempotencia por conversación e inicio). */
  private bookingStore(tenantId: string, agentId: string): BookingStore {
    const toCita = (d: AgentBooking): BookedCita => ({
      start: d.start,
      end: d.end,
      title: d.title,
      contactName: d.contactName ?? '',
      attendeeEmail: d.attendeeEmail,
      joinUrl: d.joinUrl,
      htmlLink: d.htmlLink,
      provider: d.provider,
      eventId: d.eventId ?? '',
      connectionId: d.connectionId ? String(d.connectionId) : undefined,
    });
    const oid = (id: string) => new Types.ObjectId(id);
    return {
      findExisting: async (conversationId, start) => {
        const d = await this.bookingModel
          .findOne({
            tenantId: oid(tenantId),
            conversationId: oid(conversationId),
            start,
            status: 'confirmed',
          })
          .exec();
        return d ? toCita(d) : null;
      },
      countUpcoming: (conversationId, now) =>
        this.bookingModel
          .countDocuments({
            tenantId: oid(tenantId),
            conversationId: oid(conversationId),
            status: { $in: ['pending', 'confirmed'] },
            start: { $gt: now },
          })
          .exec(),
      claim: async (b) => {
        try {
          await this.bookingModel.create({
            tenantId: oid(tenantId),
            agentId: oid(agentId),
            conversationId: oid(b.conversationId),
            connectionId:
              b.connectionId && Types.ObjectId.isValid(b.connectionId)
                ? oid(b.connectionId)
                : undefined,
            provider: b.provider,
            start: b.start,
            end: b.end,
            title: b.title,
            contactName: b.contactName,
            attendeeEmail: b.attendeeEmail,
            status: 'pending',
          });
          return true;
        } catch (err) {
          // Duplicado por índice único: otra respuesta ya la está agendando.
          if ((err as { code?: number }).code === 11000) return false;
          throw err;
        }
      },
      confirm: async (conversationId, start, c) => {
        await this.bookingModel
          .updateOne(
            { conversationId: oid(conversationId), start },
            {
              $set: {
                status: 'confirmed',
                eventId: c.eventId,
                provider: c.provider,
                joinUrl: c.joinUrl,
                htmlLink: c.htmlLink,
              },
            },
          )
          .exec();
      },
      release: async (conversationId, start) => {
        await this.bookingModel
          .deleteOne({
            conversationId: oid(conversationId),
            start,
            status: 'pending',
          })
          .exec();
      },
    };
  }

  /** Extrae el token {{HANDOFF}} de la respuesta y devuelve texto limpio + motivo. */
  private parseHandoffToken(
    reply: string,
    agent: AiAgent,
  ): { text: string; handoff: AgentHandoff | null } {
    let handoff: AgentHandoff | null = null;
    // El token se limpia SIEMPRE, también con la derivación apagada: es sintaxis
    // interna y un modelo puede emitirla por su cuenta. Antes se devolvía el
    // texto intacto y el `{{HANDOFF:…}}` viajaba tal cual hasta el cliente.
    const text = reply
      .replace(HANDOFF_TOKEN, (_, reason?: string) => {
        if (agent.handoffEnabled) {
          handoff ??= { reason: reason?.trim() || undefined };
        }
        return '';
      })
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    return { text, handoff };
  }

  /** Extrae tokens {{SEND_FILE:alias}} de la respuesta y devuelve texto limpio + archivos. */
  private parseFileTokens(
    reply: string,
    files: AgentFile[],
  ): { text: string; filesToSend: AgentFileSend[] } {
    const aliasMap = new Map(files.map((f) => [f.alias, f]));
    const filesToSend: AgentFileSend[] = [];
    const seen = new Set<string>();

    const text = reply
      .replace(SEND_FILE_TOKEN, (_, alias: string) => {
        if (!seen.has(alias) && aliasMap.has(alias)) {
          seen.add(alias);
          const f = aliasMap.get(alias)!;
          filesToSend.push({
            url: f.url,
            contentType: f.contentType,
            name: f.name,
          });
        }
        return '';
      })
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    return { text, filesToSend };
  }

  /** null: no aplica o falló, y responde el modelo elegido como siempre. */
  private async triage(
    agent: AiAgent,
    message: string,
    history: { role: 'user' | 'assistant'; content: string }[],
    apiKeys: AiApiKeys | undefined,
  ): Promise<Triage | null> {
    if (agent.smartRouting === false) return null;
    const provider = agent.provider as 'auto' | AiProviderId;
    try {
      if (!(await this.ai.usesClaude(provider, apiKeys))) return null;
      return parseTriage(
        await this.ai.chatMessages(triageMessages(history, message), {
          provider: 'claude',
          fast: true,
          effort: 'low',
          maxTokens: 300,
          timeoutMs: TRIAGE_TIMEOUT_MS,
          apiKeys,
          use: `Agente «${agent.name}»`,
          auxiliary: true,
          meter: {
            tenantId: String(agent.tenantId),
            action: 'agent_reply',
            units: 0,
          },
        }),
      );
    } catch (err) {
      this.logger.warn(`Clasificador: ${String(err).slice(0, 200)}`);
      return null;
    }
  }

  async generateAnswer(
    agent: AiAgent,
    userMessage: string,
    history: { role: 'user' | 'assistant'; content: string }[] = [],
    options: AgentAnswerOptions = {},
  ): Promise<{
    reply: string;
    sources: number;
    filesToSend: AgentFileSend[];
    handoff: AgentHandoff | null;
    bookings: BookedCita[];
    silent: AgentSilence | null;
    /** Botones o lista nativa de WhatsApp (solo en ese canal). */
    options?: string[];
  }> {
    const historyLimit = options.historyLimit ?? HISTORY_LIMIT;
    const apiKeys = await this.getTenantApiKeys(agent.tenantId);
    // Se clasifica a la vez que se busca en la base: no suma espera.
    const triaging = this.triage(agent, userMessage, history, apiKeys);
    const [ragChunks, agentFiles] = await Promise.all([
      agent.ragEnabled
        ? this.rag.retrieve(
            String(agent.tenantId),
            String(agent._id),
            userMessage,
            agent.topK ?? 5,
          )
        : Promise.resolve([]),
      this.fileModel.find({ agentId: agent._id }).exec(),
    ]);

    const sources = ragChunks.length;
    // Gemini no ejecuta herramientas en esta plataforma: sin ellas no se agenda.
    const cal = agentCalendar(agent.calendar);
    const calendarOn = cal.enabled && agent.provider !== 'gemini';
    const context =
      ragChunks.length > 0
        ? ragChunks
            .map((c, i) => `[Fragmento ${i + 1}]\n${c.text}`)
            .join('\n\n')
        : '';

    const orders =
      !!agent.storeUrl &&
      (await this.woo.covers(String(agent.tenantId), agent.storeUrl));
    const storeTools = agent.storeUrl
      ? new StoreToolSession(this.store, {
          storeUrl: agent.storeUrl,
          cartMode: agent.storeCartMode ?? 'native',
          channel: options.channel ?? 'chat',
          handoffEnabled: agent.handoffEnabled,
          ...(orders
            ? {
                orders: {
                  lookup: (...a) => this.woo.orderFor(...a),
                  tenantId: String(agent.tenantId),
                  phone: options.contactPhone,
                  email: options.contactEmail,
                },
              }
            : {}),
        })
      : null;
    const linked = (await storeTools?.linked(userMessage)) ?? [];
    const triage = await triaging;
    // Con el enlace pegado el producto ya está identificado, salvo que además
    // pregunte por otro.
    const found =
      !storeTools || (linked.length && !triage?.products.length)
        ? { results: [], exact: true }
        : triage
          ? await storeTools.prefetch(triage.products)
          : {
              results: await storeTools.prefetchExact(userMessage),
              exact: false,
            };
    // El modelo rápido solo responde lo sencillo y sin nada que interpretar.
    const fast = !!triage?.simple && found.exact;

    // Primero lo que no cambia entre mensajes, para que la caché del proveedor
    // lo reutilice; la base de conocimiento, los enlaces y la fecha van al final.
    const fixed = [
      promptWithoutTokens(agent.systemPrompt),
      this.buildFilesPromptSection(agentFiles),
      this.buildHandoffPromptSection(agent),
      this.buildStorePromptSection(agent),
      orders
        ? '\n\nPEDIDOS: con consultar_pedido puedes ver el estado de un pedido de la tienda online. Pide el número de pedido y responde solo con lo que devuelve; nunca des datos de un pedido que la herramienta no confirmó.'
        : '',
      options.allowSilence ? this.buildSilencePromptSection() : '',
      options.channel === 'whatsapp' || options.channel === 'prueba'
        ? `\n\n${WHATSAPP_FORMAT_HINT}`
        : options.channel === 'instagram' || options.channel === 'messenger'
          ? `\n\n${META_DM_OPTIONS_HINT}`
          : '',
      options.channelHint ? `\n\n${options.channelHint}` : '',
    ].join('');
    const variable = [
      context
        ? `\n\nUsa EXCLUSIVAMENTE la siguiente información de la base de conocimiento para responder. Si la respuesta no está aquí, dilo claramente y no inventes.\n\n--- BASE DE CONOCIMIENTO ---\n${context}\n--- FIN ---`
        : agent.ragEnabled
          ? '\n\nNo hay información relevante en la base de conocimiento para esta consulta. Si no sabes la respuesta, indícalo amablemente.'
          : '',
      linked.length
        ? `\n\nEl cliente pegó el enlace de estos productos; ya están buscados en la tienda (no vuelvas a buscarlos): ${JSON.stringify(linked)}`
        : '',
      found.results.length
        ? `\n\nBúsqueda ya hecha en la tienda para este mensaje, con precio y stock de ahora. Úsala como si vinieras de llamar a buscar_producto; vuelve a buscar solo si no sirve o falta algo, y no la nombres si no tiene que ver con lo que pregunta: ${JSON.stringify(found.results)}`
        : '',
      calendarOn ? this.buildCalendarPromptSection(cal, new Date()) : '',
      // Sin la fecha la IA no sabe si una promoción o un plazo ya venció.
      `\n\nFecha de hoy: ${todayLabel(cal.timeZone)}. Hora: ${timeLabel(cal.timeZone)}. Inicio de la conversación: ${history.some((m) => m.role === 'assistant') ? 'no' : 'sí'}.`,
    ].join('');

    const calendarTools = calendarOn
      ? new CalendarToolSession(
          this.calendar,
          this.bookingStore(String(agent.tenantId), String(agent._id)),
          cal,
          {
            tenantId: String(agent.tenantId),
            agentId: String(agent._id),
            agentName: agent.name,
            conversationId: options.conversationId,
            contactName: options.contactName,
            contactEmail: options.contactEmail,
            channel: options.channel ?? 'chat',
            simulate: options.simulate,
          },
        )
      : null;
    const tools = [
      ...(storeTools?.tools ?? []),
      ...(calendarTools?.tools ?? []),
    ];
    // Lo que devuelven las herramientas respalda los precios y enlaces.
    const done: { herramienta: string; resultado: unknown }[] = [];
    const runTool = async (call: AiToolCall): Promise<unknown> => {
      const out = calendarTools?.handles(call.name)
        ? await calendarTools.run(call)
        : storeTools
          ? await storeTools.run(call)
          : { error: `Herramienta desconocida: ${call.name}` };
      done.push({ herramienta: call.name, resultado: out });
      return out;
    };

    const messages: ChatMessage[] = [
      { role: 'system', content: fixed + variable },
      ...history
        .slice(-historyLimit)
        .map((m) => ({ role: m.role, content: m.content })),
      { role: 'user', content: userMessage },
    ];

    const meter = {
      tenantId: String(agent.tenantId),
      action: 'agent_reply' as const,
    };
    const callOptions = {
      provider: agent.provider as
        | 'auto'
        | 'openai'
        | 'claude'
        | 'deepseek'
        | 'gemini',
      model: agent.aiModel,
      temperature: agent.temperature,
      maxTokens: agent.maxTokens,
      apiKeys,
      systemCacheChars: fixed.length,
      ...(tools.length ? { tools, runTool } : {}),
      meter,
      use: `Agente «${agent.name}»`,
    };
    let raw = '';
    let charged = false;
    if (fast) {
      try {
        raw = await this.ai.chatMessages(messages, {
          ...callOptions,
          fast: true,
          auxiliary: true,
        });
        charged = true;
      } catch (err) {
        // Sin créditos el otro modelo tampoco puede: que lo vea el llamador.
        if (err instanceof AiCreditsException) throw err;
        this.logger.warn(`Modelo rápido: ${String(err).slice(0, 200)}`);
      }
    }
    if (!raw.trim()) {
      // Si el rápido ya agendó o derivó, el otro tiene que saberlo.
      if (done.length)
        messages[0] = {
          role: 'system',
          content: `${fixed}${variable}\n\nPara este mensaje ya se ejecutaron estas herramientas; no las repitas y cuéntale al cliente lo que corresponda: ${JSON.stringify(done)}`,
        };
      raw = await this.ai.chatMessages(messages, {
        ...callOptions,
        // Una respuesta vacía ya descontó su crédito.
        ...(charged ? { meter: { ...meter, units: 0 } } : {}),
      });
    }

    const said = history.slice(-historyLimit);
    const customer = [
      userMessage,
      ...said.filter((m) => m.role === 'user').map((m) => m.content),
    ];
    const check = (text: string) =>
      unsupported(
        text,
        {
          // Sin los textos de la plataforma: sus números no son de la empresa.
          business: [
            agent.systemPrompt,
            agent.storeUrl,
            this.buildFilesPromptSection(agentFiles),
            options.channelHint,
            context,
          ].join('\n'),
          facts: [
            JSON.stringify([linked, found.results]),
            ...done.map((d) => JSON.stringify(d.resultado) ?? ''),
            ...said.filter((m) => m.role === 'assistant').map((m) => m.content),
          ],
          customer,
        },
        // Sin tienda los precios salen del prompt y puede haber cuentas propias.
        { prices: !!agent.storeUrl },
      );
    let bad = check(raw);
    if (!isClean(bad)) {
      this.logger.warn(
        `Agente ${String(agent._id)}: datos sin respaldo ${JSON.stringify(bad)}`,
      );
      try {
        const fixedReply = await this.ai.chatMessages(
          [
            ...messages,
            { role: 'assistant', content: raw },
            { role: 'user', content: correctionPrompt(bad) },
          ],
          {
            ...callOptions,
            // Las mismas herramientas (así vale la caché), pero solo buscar:
            // agendar, derivar o mandar fotos ya se hizo en el primer intento.
            ...(tools.length
              ? {
                  runTool: (call: AiToolCall) =>
                    call.name === 'buscar_producto'
                      ? runTool(call)
                      : Promise.resolve({ error: 'Ya hecho; solo reescribe.' }),
                }
              : {}),
            // Es la misma respuesta: no descuenta otro crédito.
            meter: { ...meter, units: 0 },
          },
        );
        if (fixedReply.trim()) {
          // Al reescribir a veces olvida la marca: derivar no puede perderse.
          const lost = (raw.match(/\{\{[^}]*\}\}/g) ?? []).filter(
            (m) => !fixedReply.includes(m),
          );
          raw = [fixedReply, ...lost].join(' ').trim();
        }
      } catch (err) {
        this.logger.warn(`Corrección: ${String(err).slice(0, 200)}`);
      }
      bad = check(raw);
      if (!isClean(bad)) raw = dropUnsupported(raw, bad, customer);
    }

    // La marca de silencio se quita siempre: si no se permite callar, se
    // responde como si no estuviera (texto o respaldo). Una respuesta vacía
    // SIN la marca es un fallo de la IA y sigue usando el respaldo.
    const silence = this.parseSilenceToken(raw);
    const rawReply =
      silence.text || (silence.reason !== null ? '' : agent.fallbackMessage);
    const { text: withoutHandoff, handoff: tokenHandoff } =
      this.parseHandoffToken(rawReply, agent);
    const handoff = tokenHandoff ?? storeTools?.handoff ?? null;
    const { text: withoutOptions, options: chatOptions } =
      parseOptionsToken(withoutHandoff);
    const { text: withoutFiles, filesToSend } = this.parseFileTokens(
      withoutOptions,
      agentFiles,
    );
    // WhatsApp, Instagram y Messenger tienen botones nativos (HU120); en el
    // resto van como lista numerada.
    const nativeOptions =
      options.channel === 'whatsapp' ||
      options.channel === 'instagram' ||
      options.channel === 'messenger';
    // Instagram y Messenger muestran la foto de producto como tarjeta (HU120).
    const cards =
      options.channel === 'instagram' || options.channel === 'messenger';
    const text = nativeOptions
      ? withoutFiles
      : optionsAsText(withoutFiles, chatOptions);
    // Derivar, agendar o enviar archivos o fotos son acciones: ganan al silencio.
    const bookings = calendarTools?.bookings ?? [];
    if (
      options.allowSilence &&
      silence.reason !== null &&
      !handoff &&
      !filesToSend.length &&
      !storeTools?.photos.length &&
      !bookings.length
    ) {
      return {
        reply: '',
        sources,
        filesToSend: [],
        handoff: null,
        bookings: [],
        silent: { reason: silence.reason },
      };
    }
    // Al derivar, el texto puede quedar vacío: ahí habla el mensaje de derivación.
    let reply = text || (handoff ? '' : agent.fallbackMessage);
    if (options.channel !== 'email') reply = formatForChat(reply);
    // Lo completa el código, no el modelo: nunca ve ni escribe el anuncio (HU154).
    const adLink = adLinkOptions(agent, options);
    reply = adLinksInText(reply, adLink);

    // Fotos de producto: con una sola, la respuesta viaja como su pie de foto
    // (un solo mensaje, como pide el agente). Con varias, cada foto lleva el
    // nombre del producto y la respuesta va después en su propio mensaje.
    const single =
      storeTools?.photos.length === 1 && reply.length <= MAX_CAPTION;
    const photos: AgentFileSend[] = (storeTools?.photos ?? []).map((p) => ({
      url: p.url,
      name: p.name,
      contentType: /\.png(\?|$)/i.test(p.url) ? 'image/png' : 'image/jpeg',
      caption: single ? reply : '',
      ...(cards
        ? {
            card: {
              title: p.name,
              subtitle: p.price,
              url: p.link && withAdParams(p.link, adLink),
            },
          }
        : {}),
    }));
    if (single) reply = '';
    // Los botones necesitan un texto al que acompañar.
    const answerOptions =
      nativeOptions && chatOptions.length && !single ? chatOptions : undefined;
    if (nativeOptions && chatOptions.length && !answerOptions)
      reply = optionsAsText(reply, chatOptions);

    return {
      reply,
      sources,
      filesToSend: [...photos, ...filesToSend],
      handoff,
      bookings,
      silent: null,
      ...(answerOptions ? { options: answerOptions } : {}),
    };
  }

  /**
   * Modelos elegibles para un proveedor. Se pregunta al proveedor con la key
   * del tenant, se descarta lo que no sirve para conversar (embeddings, audio,
   * imagen) y se ordenan primero los recomendados del catálogo. Si la consulta
   * falla —sin key, key inválida, proveedor caído— se devuelve el catálogo.
   */
  async listModels(
    tenantId: string,
    provider: AiProviderId,
  ): Promise<{
    provider: AiProviderId;
    source: 'live' | 'catalog';
    models: AiModelOption[];
  }> {
    if (!AI_MODEL_CATALOG[provider])
      throw new BadRequestException(`Proveedor desconocido: ${provider}`);

    try {
      const apiKeys = await this.getTenantApiKeys(tenantId);
      const live = (await this.ai.listModels(provider, apiKeys)).filter(
        isChatModel,
      );
      if (live.length)
        return {
          provider,
          source: 'live',
          models: mergeWithCatalog(provider, live),
        };
    } catch (err) {
      this.logger.warn(
        `No se pudo listar los modelos de ${provider}: ${String(err)}`,
      );
    }
    return { provider, source: 'catalog', models: AI_MODEL_CATALOG[provider] };
  }

  /** Test desde el playground (sin persistir conversación). Muestra archivos como notas. */
  async testChat(
    agentId: string,
    tenantId: string,
    messages: { role: 'user' | 'assistant'; content: string }[],
  ) {
    const agent = await this.findOne(agentId, tenantId);
    const last = [...messages].reverse().find((m) => m.role === 'user');
    if (!last) throw new BadRequestException('No hay mensaje del usuario');
    const turns = messages.slice(0, messages.lastIndexOf(last));
    // Un turno del agente vacío es un silencio anterior: no se manda a la IA
    // (los proveedores rechazan contenido vacío), pero cuenta para el límite.
    const lastAgentTurn = [...turns]
      .reverse()
      .find((m) => m.role === 'assistant');
    const history = turns.filter((m) => m.content?.trim());
    const answer = await this.generateAnswer(agent, last.content, history, {
      channel: 'prueba',
      simulate: true,
      // Mismos límites que en la bandeja: ni en el primer mensaje ni dos
      // veces seguidas.
      allowSilence: !!lastAgentTurn?.content?.trim(),
    });
    const { sources, filesToSend, handoff, bookings, silent } = answer;
    if (silent)
      return {
        reply: '',
        sources,
        handoff: null,
        files: [],
        silent: { reason: silent.reason },
      };
    const tz = agentCalendar(agent.calendar).timeZone;
    // El pie de la foto es parte de lo que lee el cliente: se muestra con el texto.
    const reply = [
      ...filesToSend.map((f) => f.caption).filter(Boolean),
      answer.reply,
    ]
      .filter(Boolean)
      .join('\n\n');
    // Lo que se simula (archivos que se enviarían, derivación) va APARTE del
    // texto: pegarlo al mensaje hacía creer que el agente se lo dice al cliente,
    // y en el playground es justo lo que se está evaluando. La interfaz lo pinta
    // como anotación propia.
    return {
      reply: reply || (handoff ? agent.handoffMessage : reply),
      sources,
      handoff: handoff ? { reason: handoff.reason ?? null } : null,
      files: [
        ...filesToSend.map((f) =>
          f.caption !== undefined ? `Foto: ${f.name}` : f.name,
        ),
        // Cita simulada: en el playground no se crea el evento.
        ...bookings.map(
          (b) =>
            `Cita (simulada, no se creó): ${formatLocal(b.start, tz)} – ${b.contactName}`,
        ),
      ],
      silent: null,
    };
  }

  async findPublishedByAccount(accountId: string): Promise<AiAgent | null> {
    return this.agentModel
      .findOne({ published: true, accountIds: new Types.ObjectId(accountId) })
      .exec();
  }

  async findPublishedByInstagramAccount(
    accountId: string,
  ): Promise<AiAgent | null> {
    return this.agentModel
      .findOne({
        published: true,
        instagramAccountIds: new Types.ObjectId(accountId),
      })
      .exec();
  }

  async findPublishedByMessengerAccount(
    accountId: string,
  ): Promise<AiAgent | null> {
    return this.agentModel
      .findOne({
        published: true,
        messengerAccountIds: new Types.ObjectId(accountId),
      })
      .exec();
  }

  /** Agente publicado por id, dentro de la empresa (chat web, HU69). */
  /**
   * Lo que necesita el agente de voz (HU73): instrucciones y herramientas del
   * mismo agente, más la búsqueda en su base de conocimiento (en voz no se
   * puede inyectar contexto por turno, así que el modelo lo pide).
   */
  async voiceSession(
    agentId: string,
    tenantId: string,
    ctx: { conversationId?: string; contactName?: string; announce?: boolean },
  ): Promise<{
    name: string;
    instructions: string;
    tools: AiTool[];
    runTool: (call: AiToolCall) => Promise<unknown>;
  } | null> {
    const agent = await this.findPublishedById(agentId, tenantId);
    if (!agent) return null;
    const cal = agentCalendar(agent.calendar);
    const calendarTools = cal.enabled
      ? new CalendarToolSession(
          this.calendar,
          this.bookingStore(tenantId, String(agent._id)),
          cal,
          {
            tenantId,
            agentId: String(agent._id),
            agentName: agent.name,
            conversationId: ctx.conversationId,
            contactName: ctx.contactName,
            channel: 'voice',
          },
        )
      : null;
    const knowledge: AiTool = {
      name: 'buscar_informacion',
      description:
        'Busca en la base de conocimiento de la empresa (precios, servicios, horarios, políticas). Úsala antes de responder datos concretos.',
      parameters: {
        type: 'object',
        properties: {
          consulta: {
            type: 'string',
            description: 'Qué buscar, en pocas palabras.',
          },
        },
        required: ['consulta'],
      },
    };
    const instructions = [
      promptWithoutTokens(agent.systemPrompt),
      '\n\nEstás atendiendo una LLAMADA DE VOZ de WhatsApp. Habla en frases cortas y naturales, en español, sin listas, enlaces ni emojis. Confirma en voz alta nombres, fechas y horas.',
      ctx.announce
        ? ' Al saludar, avisa que la llamada se transcribe para dejar registro.'
        : '',
      agent.ragEnabled
        ? ' Para datos de la empresa usa buscar_informacion; si no está, dilo y no inventes.'
        : '',
      ' Si el cliente pide hablar con una persona o no puedes resolver, usa dejar_recado con un resumen y dile que un asesor le devolverá la llamada. Cuando la conversación termine, despídete y usa colgar.',
      this.buildHandoffPromptSection(agent),
      cal.enabled ? this.buildCalendarPromptSection(cal, new Date()) : '',
      `\n\nFecha de hoy: ${todayLabel(cal.timeZone)}. Hora: ${timeLabel(cal.timeZone)}. Inicio de la conversación: sí.`,
    ].join('');
    const tools = [
      ...(agent.ragEnabled ? [knowledge] : []),
      ...(calendarTools?.tools ?? []),
    ];
    const runTool = async (call: AiToolCall): Promise<unknown> => {
      if (calendarTools?.handles(call.name)) return calendarTools.run(call);
      if (call.name === 'buscar_informacion') {
        const q =
          typeof call.input.consulta === 'string' ? call.input.consulta : '';
        const chunks = q
          ? await this.rag
              .retrieve(tenantId, String(agent._id), q, 4)
              .catch(() => [])
          : [];
        return chunks.length
          ? { resultados: chunks.map((c) => c.text.slice(0, 1200)) }
          : { resultados: [], nota: 'No hay información sobre eso.' };
      }
      return { error: `Herramienta desconocida: ${call.name}` };
    };
    return { name: agent.name, instructions, tools, runTool };
  }

  async findPublishedById(
    id: string,
    tenantId: string,
  ): Promise<AiAgent | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return this.agentModel
      .findOne({
        _id: new Types.ObjectId(id),
        tenantId: new Types.ObjectId(tenantId),
        published: true,
      })
      .exec();
  }

  async findPublishedByEmailAccount(
    accountId: string,
  ): Promise<AiAgent | null> {
    return this.agentModel
      .findOne({
        published: true,
        emailAccountIds: new Types.ObjectId(accountId),
      })
      .exec();
  }

  static resolveMediaType(contentType?: string): WaMediaType {
    if (!contentType) return 'document';
    if (contentType.startsWith('image/')) return 'image';
    if (contentType.startsWith('video/')) return 'video';
    if (contentType.startsWith('audio/')) return 'audio';
    return 'document';
  }
}
