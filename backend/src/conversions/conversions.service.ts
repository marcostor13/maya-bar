import { Injectable, Logger, OnModuleInit, Optional } from '@nestjs/common';
import { samePhone } from '../shared/phone';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  ConversionDestination,
  ConversionEvent,
  ConversionEventType,
  ConversionRefType,
  LEGACY_UNIQUE_INDEX,
} from './conversion-event.schema';
import { Conversation } from '../conversations/conversation.schema';
import { Customer } from '../customers/customer.schema';
import { WhatsAppAccount } from '../whatsapp-accounts/whatsapp-account.schema';
import { MessengerAccount } from '../messenger-accounts/messenger-account.schema';
import { hasAttribution, type AdReferral } from '../shared/ad-referral';
import { phoneDigits } from '../shared/phone';
import {
  MetaApiError,
  MetaGraphClient,
  graphVersion,
} from '../shared/meta-graph.client';

/** Intentos antes de darlo por perdido: 1 min, 2, 4, 8, 16 y 32. */
const MAX_ATTEMPTS = 6;
const RETRY_BASE_MS = 60_000;
const SEND_TIMEOUT_MS = 15_000;
/** Cuántos pendientes se procesan por pasada. */
const BATCH = 20;
/** Reserva del intento mientras se envía, para que dos instancias no lo repitan. */
const LEASE_MS = 2 * 60_000;

/** Lo que entiende Ignia: el chat iniciado no forma parte de su contrato. */
const IGNIA_EVENTS: readonly ConversionEventType[] = [
  'lead',
  'schedule',
  'purchase',
];

/**
 * Evento de Meta para mensajería que corresponde a cada conversión. `schedule`
 * no tiene equivalente: Meta no admite `Schedule` en `business_messaging`.
 */
export const META_EVENT_NAME: Partial<Record<ConversionEventType, string>> = {
  conversation: 'LeadSubmitted',
  lead: 'QualifiedLead',
  purchase: 'Purchase',
};

/** Meta rechaza el lote entero si un evento tiene más de 7 días. */
const META_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export interface ReportConversionInput {
  tenantId: string | Types.ObjectId;
  event: ConversionEventType;
  refType: ConversionRefType;
  /** Id del objeto que la dispara. Junto a `event` y `refType`, deduplica. */
  refId: string;
  customerId?: string | Types.ObjectId;
  name?: string;
  phone?: string;
  email?: string;
  value?: number;
  currency?: string;
  notes?: string;
  occurredAt?: Date;
  /** Anuncio de origen ya conocido (el chat que acaba de llegar). */
  referral?: AdReferral;
  /** Cuenta de WhatsApp por la que entró el chat. */
  waAccountId?: string | Types.ObjectId;
  /** Página de Messenger por la que entró el chat (HU121). */
  msAccountId?: string | Types.ObjectId;
  /** PSID del cliente en esa Página. */
  psid?: string;
  /** Limita a quién se avisa; sin él, a todos los que correspondan. */
  destinations?: ConversionDestination[];
}

interface Resolved {
  referral: AdReferral;
  name?: string;
  phone?: string;
  email?: string;
  waAccountId?: Types.ObjectId;
  msAccountId?: Types.ObjectId;
  psid?: string;
}

interface MetaTarget {
  destination: ConversionDestination;
  waAccountId?: Types.ObjectId;
  msAccountId?: Types.ObjectId;
}

/** Oportunidad que acaba de cambiar de etapa, con lo justo para reportarla. */
export interface LeadStageChange {
  _id: Types.ObjectId | string;
  tenantId: Types.ObjectId | string;
  customerId?: Types.ObjectId | string;
  stage: string;
  /** Resultado de la etapa: `won` cuenta como venta aunque la etapa tenga otra clave. */
  status?: string;
  value?: number;
  currency?: string;
  title?: string;
}

/** Conversión que corresponde a un movimiento del embudo, si la hay. */
function eventForStage(lead: LeadStageChange): ConversionEventType | null {
  if (lead.status === 'won' || lead.stage === 'won') return 'purchase';
  if (lead.stage === 'qualified') return 'lead';
  return null;
}

/**
 * Avisa a los sistemas de atribución cuando un chat que vino de un anuncio se
 * convierte en negocio: Ignia (oportunidad calificada, reserva o venta) y Meta
 * Ads (chat iniciado, lead calificado y venta, HU109), un documento por destino.
 *
 * Existe porque un número de WhatsApp entrega sus mensajes a UNA sola
 * aplicación de Meta, y esa es Maya CRM. Ignia no puede escuchar el mismo
 * webhook sin dejar ciego al agente, así que Maya —que sí los recibe— guarda el
 * anuncio de origen de cada chat y le avisa cuando pasa algo que vale dinero.
 *
 * El evento se guarda en Mongo antes de salir a la red y se reintenta con
 * espera creciente: si Ignia está caída, la conversión no se pierde.
 */
@Injectable()
export class ConversionsService implements OnModuleInit {
  private readonly logger = new Logger(ConversionsService.name);
  private readonly url: string;
  private readonly token: string;
  private sweeping = false;

  constructor(
    @InjectModel(ConversionEvent.name)
    private model: Model<ConversionEvent>,
    @InjectModel(Conversation.name)
    private convModel: Model<Conversation>,
    @InjectModel(Customer.name)
    private customerModel: Model<Customer>,
    @InjectModel(WhatsAppAccount.name)
    private waModel: Model<WhatsAppAccount>,
    config: ConfigService,
    private graph: MetaGraphClient,
    @Optional()
    @InjectModel(MessengerAccount.name)
    private msModel?: Model<MessengerAccount>,
  ) {
    this.url = config.get<string>('CONVERSIONS_URL') ?? '';
    this.token = config.get<string>('CONVERSIONS_TOKEN') ?? '';
    if (!this.url)
      this.logger.log(
        'CONVERSIONS_URL no configurada: las conversiones se registran pero no se envían.',
      );
  }

  // ------------------------------------------------------------------
  // Registro
  // ------------------------------------------------------------------

  /**
   * Registra la conversión y la manda. Devuelve null cuando no hay nada que
   * atribuir (el cliente no vino de un anuncio) o cuando ya se había
   * reportado: en los dos casos no hay nada que hacer y no es un error.
   *
   * Se llama sin `await` desde el flujo de negocio: cobrar no puede fallar
   * porque el sistema de atribución esté caído.
   */
  async report(input: ReportConversionInput): Promise<ConversionEvent | null> {
    try {
      const resolved = await this.resolve(input);
      if (!resolved) return null;

      const targets: MetaTarget[] = [];
      if (
        IGNIA_EVENTS.includes(input.event) &&
        (!input.destinations || input.destinations.includes('ignia'))
      )
        targets.push({ destination: 'ignia' });
      if (await this.soldElsewhere(input, resolved)) {
        this.logger.log(
          `Compra ${input.refType} ${input.refId}: ya se avisó a Meta por la otra vía.`,
        );
      } else if (META_EVENT_NAME[input.event] && resolved.referral.ctwaClid) {
        const waAccountId = await this.metaAccountFor(
          input.tenantId,
          resolved.waAccountId,
        );
        if (waAccountId) targets.push({ destination: 'meta', waAccountId });
      } else if (
        META_EVENT_NAME[input.event] &&
        resolved.msAccountId &&
        resolved.psid &&
        (await this.messengerConversionsOn(resolved.msAccountId))
      ) {
        targets.push({
          destination: 'meta',
          msAccountId: resolved.msAccountId,
        });
      }

      let first: ConversionEvent | null = null;
      // Cada destino por su cuenta: que falle uno no impide encolar el otro.
      for (const target of targets) {
        try {
          const doc = await this.enqueue(input, resolved, target);
          if (!doc) continue;
          await this.deliver(doc);
          first ??= doc;
        } catch (err) {
          this.logger.error(
            `No se pudo registrar la conversión ${input.event} para ${target.destination}: ${String(err)}`,
          );
        }
      }
      return first;
    } catch (err) {
      this.logger.error(`No se pudo registrar la conversión: ${String(err)}`);
      return null;
    }
  }

  /**
   * La misma compra llega por dos vías: el pedido de la tienda y la oportunidad
   * que el equipo marca como ganada (HU154). Vale la primera. El monto no se
   * compara: a mano se redondea.
   */
  private async soldElsewhere(
    input: ReportConversionInput,
    r: Resolved,
  ): Promise<boolean> {
    if (input.event !== 'purchase') return false;
    const at = (input.occurredAt ?? new Date()).getTime();
    const week = 7 * 86_400_000;
    const others = await this.model
      .find(
        {
          tenantId: new Types.ObjectId(String(input.tenantId)),
          destination: 'meta',
          event: 'purchase',
          refType:
            input.refType === 'store_order'
              ? { $ne: 'store_order' }
              : 'store_order',
          occurredAt: { $gte: new Date(at - week), $lte: new Date(at + week) },
        },
        { phone: 1, ctwaClid: 1 },
      )
      .exec();
    return others.some(
      (e) =>
        (!!e.ctwaClid && e.ctwaClid === r.referral.ctwaClid) ||
        samePhone(e.phone, r.phone),
    );
  }

  /** Crea el evento de un destino; null si ese hecho ya se había reportado. */
  private async enqueue(
    input: ReportConversionInput,
    resolved: Resolved,
    target: MetaTarget,
  ): Promise<ConversionEvent | null> {
    try {
      return await this.model.create({
        tenantId: new Types.ObjectId(String(input.tenantId)),
        event: input.event,
        refType: input.refType,
        refId: input.refId,
        destination: target.destination,
        waAccountId: target.waAccountId,
        msAccountId: target.msAccountId,
        psid: target.msAccountId ? resolved.psid : undefined,
        ctwaClid: resolved.referral.ctwaClid,
        adId: resolved.referral.adId,
        sourceUrl: resolved.referral.sourceUrl,
        contactName: resolved.name,
        phone: resolved.phone,
        email: resolved.email,
        value: input.value ?? 0,
        currency: input.currency || 'PEN',
        notes: input.notes,
        occurredAt: input.occurredAt ?? new Date(),
      });
    } catch (err) {
      // Clave duplicada: ese mismo hecho ya se había reportado a ese destino.
      if ((err as { code?: number }).code === 11000) return null;
      throw err;
    }
  }

  /**
   * Cuenta de WhatsApp con el envío a Meta activado: la del chat si lo está,
   * si no la primera de la empresa. Sin ninguna, no se manda nada a Meta.
   */
  private async metaAccountFor(
    tenantId: string | Types.ObjectId,
    preferred?: Types.ObjectId,
  ): Promise<Types.ObjectId | null> {
    const accounts = await this.waModel
      .find(
        {
          tenantId: new Types.ObjectId(String(tenantId)),
          'metaConversions.enabled': true,
          'metaConversions.datasetId': { $exists: true, $ne: '' },
        },
        { _id: 1 },
      )
      .exec();
    if (!accounts.length) return null;
    const match =
      preferred && accounts.find((a) => String(a._id) === String(preferred));
    return (match || accounts[0])._id;
  }

  /** ¿La Página tiene activado el envío de conversiones a Meta? (HU121) */
  private async messengerConversionsOn(
    msAccountId: Types.ObjectId,
  ): Promise<boolean> {
    if (!this.msModel) return false;
    const n = await this.msModel
      .countDocuments({
        _id: msAccountId,
        'metaConversions.enabled': true,
        'metaConversions.datasetId': { $exists: true, $ne: '' },
      })
      .exec();
    return n > 0;
  }

  /**
   * Eventos anteriores a HU109 (sin destino) son de Ignia, y el índice único
   * viejo impediría crear el mismo hecho para Meta. Idempotente.
   */
  async onModuleInit(): Promise<void> {
    try {
      await this.model
        .updateMany(
          { destination: { $exists: false } },
          { $set: { destination: 'ignia' } },
        )
        .exec();
      await this.model.collection
        .dropIndex(LEGACY_UNIQUE_INDEX)
        .catch(() => undefined);
    } catch (err) {
      this.logger.warn(`Migración de conversiones: ${String(err)}`);
    }
  }

  /** Traduce un movimiento del embudo a la conversión que le corresponde. */
  async reportLeadStage(lead: LeadStageChange, previousStage: string) {
    if (lead.stage === previousStage) return null;
    const event = eventForStage(lead);
    if (!event) return null;
    // Una compra de 0 no le sirve a nadie para optimizar (HU112): se manda
    // cuando la oportunidad ganada tenga su monto (`reportWonValue`).
    if (event === 'purchase' && !((lead.value ?? 0) > 0)) return null;
    return this.reportLeadEvent(lead, event);
  }

  /**
   * La oportunidad ya ganada recibe su monto (HU112): ahora sí se reporta la
   * compra. La clave única impide reportarla dos veces.
   */
  async reportWonValue(lead: LeadStageChange) {
    if (lead.status !== 'won' || !((lead.value ?? 0) > 0)) return null;
    return this.reportLeadEvent(lead, 'purchase');
  }

  private reportLeadEvent(lead: LeadStageChange, event: ConversionEventType) {
    return this.report({
      tenantId: lead.tenantId,
      event,
      refType: 'lead',
      refId: String(lead._id),
      customerId: lead.customerId,
      value: lead.value,
      currency: lead.currency,
      notes: lead.title,
    });
  }

  /** ¿La empresa tiene algún número enviando conversiones a Meta Ads? */
  async metaEnabled(tenantId: string | Types.ObjectId): Promise<boolean> {
    return !!(await this.metaAccountFor(tenantId));
  }

  /** Últimas conversiones del tenant, para ver qué se envió y qué falló. */
  list(tenantId: string, limit = 50) {
    return this.model
      .find({ tenantId: new Types.ObjectId(tenantId) })
      .sort({ createdAt: -1 })
      .limit(Math.min(limit, 200))
      .exec();
  }

  // ------------------------------------------------------------------
  // Atribución
  // ------------------------------------------------------------------

  /**
   * Busca el anuncio del que salió este cliente: primero en su ficha, luego en
   * sus chats, y por último por teléfono (una reserva pública no trae contacto
   * del CRM, solo el número que dejó el cliente).
   *
   * Sin `ctwa_clid` no hay nada que atribuir: Meta no puede casar la conversión
   * con la campaña, así que no se manda nada.
   */
  private async resolve(
    input: ReportConversionInput,
  ): Promise<Resolved | null> {
    const tenantId = new Types.ObjectId(String(input.tenantId));
    let referral: AdReferral | undefined = input.referral;
    let waAccountId = input.waAccountId
      ? new Types.ObjectId(String(input.waAccountId))
      : undefined;
    let msAccountId = input.msAccountId
      ? new Types.ObjectId(String(input.msAccountId))
      : undefined;
    let psid = input.psid;
    const fromChat = (conv?: Conversation | null) => {
      if (!conv) return;
      if (conv.channel === 'messenger') {
        msAccountId ??= conv.accountId;
        psid ??= conv.contact;
      } else waAccountId ??= conv.accountId;
    };
    let { name, phone, email } = input;

    if (!hasAttribution(referral) && input.customerId) {
      const customer = await this.customerModel
        .findOne({
          _id: new Types.ObjectId(String(input.customerId)),
          tenantId,
        })
        .exec();
      if (customer) {
        referral = customer.adReferral;
        name ||= customer.name;
        phone ||= customer.phone;
        email ||= customer.email;
      }
    }

    if (!hasAttribution(referral) && input.customerId) {
      const conv = await this.convModel
        .findOne({
          tenantId,
          customerId: new Types.ObjectId(String(input.customerId)),
          // Chat de anuncio: de WhatsApp (clic) o de Messenger (HU121).
          $or: [
            { 'adReferral.ctwaClid': { $exists: true, $ne: '' } },
            {
              channel: 'messenger',
              'adReferral.adId': { $exists: true, $ne: '' },
            },
          ],
        })
        .exec();
      referral = conv?.adReferral;
      fromChat(conv);
    }

    if (!hasAttribution(referral)) {
      const digits = phoneDigits(phone);
      if (digits) {
        const conv = await this.convModel
          .findOne({
            tenantId,
            channel: 'whatsapp',
            contact: digits,
            'adReferral.ctwaClid': { $exists: true, $ne: '' },
          })
          .exec();
        referral = conv?.adReferral;
        waAccountId ??= conv?.accountId;
      }
    }

    if (!hasAttribution(referral)) {
      this.logger.debug?.(
        `Conversión ${input.event} sin anuncio de origen (${input.refType} ${input.refId}): no se reporta.`,
      );
      return null;
    }
    // La ficha guarda el anuncio pero no el número por el que entró: se busca
    // el chat de ese clic para mandarlo al dataset de su WABA (R4).
    if (!waAccountId && referral!.ctwaClid) {
      const conv = await this.convModel
        .findOne({ tenantId, 'adReferral.ctwaClid': referral!.ctwaClid })
        .exec();
      waAccountId = conv?.accountId;
    }
    // Anuncio de Messenger guardado en la ficha: se busca el chat del cliente
    // para tener la Página y su PSID (HU121).
    if (!referral!.ctwaClid && !msAccountId && input.customerId) {
      fromChat(
        await this.convModel
          .findOne({
            tenantId,
            channel: 'messenger',
            customerId: new Types.ObjectId(String(input.customerId)),
            'adReferral.adId': referral!.adId,
          })
          .exec(),
      );
    }
    return {
      referral: referral!,
      name,
      phone,
      email,
      waAccountId,
      msAccountId,
      psid,
    };
  }

  // ------------------------------------------------------------------
  // Entrega
  // ------------------------------------------------------------------

  /** Pasada periódica: reintenta lo que quedó pendiente. */
  @Cron(CronExpression.EVERY_MINUTE)
  sweep(): void {
    void this.flushPending();
  }

  async flushPending(): Promise<void> {
    if (this.sweeping) return;
    this.sweeping = true;
    try {
      const now = new Date();
      // Ignia solo si hay a dónde mandarlo; Meta lleva su destino en la cuenta.
      const destinations: ConversionDestination[] = this.url
        ? ['ignia', 'meta']
        : ['meta'];
      const pending = await this.model
        .find({
          status: 'pending',
          nextAttemptAt: { $lte: now },
          destination: { $in: destinations },
        })
        .sort({ nextAttemptAt: 1 })
        .limit(BATCH)
        .exec();

      for (const doc of pending) {
        // Se reserva el intento antes de salir a la red: con dos instancias
        // levantadas, solo una se lleva cada evento.
        const claimed = await this.model
          .findOneAndUpdate(
            {
              _id: doc._id,
              status: 'pending',
              nextAttemptAt: { $lte: now },
            },
            { $set: { nextAttemptAt: new Date(Date.now() + LEASE_MS) } },
            { new: true },
          )
          .exec();
        if (claimed) await this.deliver(claimed);
      }
    } catch (err) {
      this.logger.error(`Error reintentando conversiones: ${String(err)}`);
    } finally {
      this.sweeping = false;
    }
  }

  private deliver(doc: ConversionEvent): Promise<void> {
    return doc.destination === 'meta'
      ? this.deliverMeta(doc)
      : this.deliverIgnia(doc);
  }

  private async deliverIgnia(doc: ConversionEvent): Promise<void> {
    if (!this.url) return;
    try {
      const res = await fetch(this.url, {
        method: 'POST',
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
        headers: {
          'Content-Type': 'application/json',
          ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
        },
        body: JSON.stringify(this.payload(doc)),
      });
      if (!res.ok)
        throw new Error(
          `HTTP ${res.status} ${(await res.text()).slice(0, 200)}`,
        );
      await this.markSent(doc);
    } catch (err) {
      await this.markAttemptFailed(doc, String(err));
    }
  }

  /**
   * API de conversiones de Meta para mensajería. A Meta solo van la WABA, el
   * `ctwa_clid`, el valor y la moneda: ningún dato de contacto.
   */
  private async deliverMeta(doc: ConversionEvent): Promise<void> {
    if (doc.msAccountId) return this.deliverMetaMessenger(doc);
    const account = doc.waAccountId
      ? await this.waModel
          .findOne({ _id: doc.waAccountId, tenantId: doc.tenantId })
          .exec()
      : null;
    const prefs = account?.metaConversions;
    if (
      !account ||
      !prefs?.enabled ||
      !prefs.datasetId ||
      !account.waAccessToken ||
      !account.waBusinessAccountId
    )
      return this.giveUp(
        doc,
        'Envío a Meta desactivado o cuenta de WhatsApp sin conectar',
      );
    if (Date.now() - doc.occurredAt.getTime() > META_MAX_AGE_MS)
      return this.giveUp(doc, 'Tiene más de 7 días: Meta ya no lo acepta');

    try {
      await this.graph.post(`/${prefs.datasetId}/events`, {
        accessToken: account.waAccessToken,
        version: graphVersion(),
        json: this.metaPayload(doc, account.waBusinessAccountId),
      });
      await this.markSent(doc);
      await this.waModel
        .updateOne(
          { _id: account._id },
          {
            $inc: { 'metaConversions.sent': 1 },
            $set: { 'metaConversions.lastSentAt': new Date() },
            $unset: {
              'metaConversions.lastError': '',
              'metaConversions.lastErrorAt': '',
            },
          },
        )
        .exec();
    } catch (err) {
      const message =
        err instanceof MetaApiError ? `Meta: ${err.message}` : String(err);
      await this.waModel
        .updateOne(
          { _id: account._id },
          {
            $set: {
              'metaConversions.lastError': message.slice(0, 300),
              'metaConversions.lastErrorAt': new Date(),
            },
          },
        )
        .exec();
      await this.markAttemptFailed(doc, message);
    }
  }

  private async markSent(doc: ConversionEvent): Promise<void> {
    doc.attempts += 1;
    doc.status = 'sent';
    doc.sentAt = new Date();
    doc.lastError = undefined;
    await doc.save();
    this.logger.log(
      `Conversión ${doc.event} reportada a ${doc.destination ?? 'ignia'} (${doc.refType} ${doc.refId}).`,
    );
  }

  private async markAttemptFailed(
    doc: ConversionEvent,
    error: string,
  ): Promise<void> {
    doc.attempts += 1;
    doc.lastError = error.slice(0, 500);
    if (doc.attempts >= MAX_ATTEMPTS) {
      doc.status = 'failed';
      this.logger.error(
        `Conversión ${doc.event} a ${doc.destination ?? 'ignia'} (${doc.refType} ${doc.refId}) descartada tras ${doc.attempts} intentos: ${doc.lastError}`,
      );
    } else {
      doc.nextAttemptAt = new Date(
        Date.now() + RETRY_BASE_MS * 2 ** (doc.attempts - 1),
      );
      this.logger.warn(
        `Conversión ${doc.event} a ${doc.destination ?? 'ignia'} (${doc.refType} ${doc.refId}) falló, reintento ${doc.attempts}: ${doc.lastError}`,
      );
    }
    await doc.save();
  }

  /** Sin reintento: no hay forma de que vaya a funcionar. */
  private async giveUp(doc: ConversionEvent, reason: string): Promise<void> {
    doc.status = 'failed';
    doc.lastError = reason;
    await doc.save();
    this.logger.warn(
      `Conversión ${doc.event} a ${doc.destination} (${doc.refType} ${doc.refId}) no enviada: ${reason}`,
    );
  }

  /**
   * Conversión de un chat de Messenger (HU121): API de conversiones para
   * mensajería con la Página y el PSID del cliente, contra el dataset de la
   * Página. A Meta no va ningún dato de contacto.
   */
  private async deliverMetaMessenger(doc: ConversionEvent): Promise<void> {
    const account = this.msModel
      ? await this.msModel
          .findOne({ _id: doc.msAccountId, tenantId: doc.tenantId })
          .exec()
      : null;
    const prefs = account?.metaConversions;
    if (
      !account ||
      !prefs?.enabled ||
      !prefs.datasetId ||
      !account.pageAccessToken ||
      !account.pageId ||
      !doc.psid
    )
      return this.giveUp(
        doc,
        'Envío a Meta desactivado o Página de Messenger sin conectar',
      );
    if (Date.now() - doc.occurredAt.getTime() > META_MAX_AGE_MS)
      return this.giveUp(doc, 'Tiene más de 7 días: Meta ya no lo acepta');
    const track = (update: Record<string, unknown>) =>
      this.msModel!.updateOne({ _id: account._id }, update).exec();
    try {
      await this.graph.post(`/${prefs.datasetId}/events`, {
        accessToken: account.pageAccessToken,
        version: graphVersion(),
        json: this.messengerPayload(doc, account.pageId),
      });
      await this.markSent(doc);
      await track({
        $inc: { 'metaConversions.sent': 1 },
        $set: { 'metaConversions.lastSentAt': new Date() },
        $unset: {
          'metaConversions.lastError': '',
          'metaConversions.lastErrorAt': '',
        },
      });
    } catch (err) {
      const message =
        err instanceof MetaApiError ? `Meta: ${err.message}` : String(err);
      await track({
        $set: {
          'metaConversions.lastError': message.slice(0, 300),
          'metaConversions.lastErrorAt': new Date(),
        },
      });
      await this.markAttemptFailed(doc, message);
    }
  }

  /** Cuerpo para Messenger: la Página y el PSID, sin hash (HU121). */
  private messengerPayload(
    doc: ConversionEvent,
    pageId: string,
  ): Record<string, unknown> {
    const withValue = doc.event === 'purchase' || doc.value > 0;
    return {
      data: [
        {
          event_name: META_EVENT_NAME[doc.event],
          event_time: Math.floor(doc.occurredAt.getTime() / 1000),
          event_id: String(doc._id),
          action_source: 'business_messaging',
          messaging_channel: 'messenger',
          user_data: { page_id: pageId, page_scoped_user_id: doc.psid },
          ...(withValue
            ? { custom_data: { currency: doc.currency, value: doc.value } }
            : {}),
        },
      ],
    };
  }

  /** Cuerpo de la API de conversiones para mensajería (un evento por lote). */
  private metaPayload(
    doc: ConversionEvent,
    wabaId: string,
  ): Record<string, unknown> {
    const withValue = doc.event === 'purchase' || doc.value > 0;
    return {
      data: [
        {
          event_name: META_EVENT_NAME[doc.event],
          event_time: Math.floor(doc.occurredAt.getTime() / 1000),
          event_id: String(doc._id),
          action_source: 'business_messaging',
          messaging_channel: 'whatsapp',
          user_data: {
            whatsapp_business_account_id: wabaId,
            ctwa_clid: doc.ctwaClid,
          },
          ...(withValue
            ? { custom_data: { currency: doc.currency, value: doc.value } }
            : {}),
        },
      ],
    };
  }

  /**
   * Cuerpo que recibe el sistema de atribución. `event_id` permite deduplicar
   * del lado de Ignia si un reintento llega después de que el primero sí entró.
   */
  private payload(doc: ConversionEvent): Record<string, unknown> {
    return {
      event: doc.event,
      event_id: String(doc._id),
      event_time: doc.occurredAt.toISOString(),
      ctwa_clid: doc.ctwaClid,
      ad_id: doc.adId,
      source_url: doc.sourceUrl,
      contact: {
        name: doc.contactName,
        phone: doc.phone,
        email: doc.email,
      },
      value: doc.value,
      currency: doc.currency,
      notes: doc.notes,
      tenant_id: String(doc.tenantId),
      // El contrato de Ignia no conoce `checkout` (HU111): para él es un cobro manual.
      reference: {
        type: doc.refType === 'checkout' ? 'manual' : doc.refType,
        id: doc.refId,
      },
    };
  }
}
