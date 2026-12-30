import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Cron } from '@nestjs/schedule';
import { Model, Types } from 'mongoose';
import { DEFAULT_SALES_EMAIL } from '../../billing/emails/billing-notices.service';
import { MailService } from '../../mail/mail.service';
import { Tenant } from '../../tenants/tenant.schema';
import { User } from '../../users/user.schema';
import {
  type AiFailureKind,
  classifyAiFailure,
  isOneOffRejection,
  redactAiError,
} from './ai-failure';
import {
  type AiAlertMail,
  aiDownMail,
  aiResolvedMail,
} from './ai-alert.templates';
import { AiIncident } from './ai-incident.schema';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** Fallos pasajeros seguidos, en esta ventana, para darlo por caído. */
const BUSY_FAILS = 5;
const BUSY_WINDOW = 10 * MINUTE;
/** Una clave compartida espera un poco para juntar a las empresas afectadas. */
const SHARED_WAIT = 2 * MINUTE;
const REMINDER = 24 * HOUR;
/** Solo se avisa o se recuerda si ha fallado hace poco. */
const RECENT = 6 * HOUR;
/**
 * Sin fallos en este tiempo se cierra: si se cambió de modelo o de proveedor, el
 * que fallaba ya no se usa y nunca daría una respuesta correcta.
 */
const EXPIRE = 24 * HOUR;
/** Reserva del envío y reintentos si el correo falla. */
const LEASE = 5 * MINUTE;
const MAX_ATTEMPTS = 5;
/**
 * Si vuelve a fallar al poco del último correo, no se escribe hasta pasado este
 * tiempo: una petición puntual rechazada no puede abrir y cerrar avisos todo el
 * día. Los fallos de la cuenta sí avisan siempre.
 */
const REOPEN_QUIET: Partial<Record<AiFailureKind, number>> = {
  request: 24 * HOUR,
  model: 24 * HOUR,
  busy: HOUR,
};

/** Quién llamó a la IA y con qué clave. */
export interface AiCallInfo {
  provider: string;
  model?: string;
  source: 'byok' | 'platform' | 'credits';
  tenantId?: string;
  /** Para el correo: «Agente X», «Panel GEO»… */
  use: string;
  /**
   * El contenido es del cliente final (una foto o un audio): un rechazo suelto
   * es de ese archivo, no de la IA.
   */
  userFile?: boolean;
  /** Llamada de apoyo: si falla, otra contesta y nadie se queda sin respuesta. */
  auxiliary?: boolean;
}

/** Avisa por correo cuando una IA deja de funcionar y cuando vuelve (HU150). */
@Injectable()
export class AiAlertsService {
  private readonly logger = new Logger(AiAlertsService.name);
  /** Caídas abiertas: evita consultar la base en cada respuesta correcta. */
  private openKeys = new Set<string>();
  private readonly busy = new Map<string, number[]>();

  constructor(
    private readonly config: ConfigService,
    @InjectModel(AiIncident.name)
    private readonly incidents: Model<AiIncident>,
    @InjectModel(Tenant.name) private readonly tenants: Model<Tenant>,
    @InjectModel(User.name) private readonly users: Model<User>,
    private readonly mail: MailService,
  ) {}

  /** Solo en producción, o con `AI_ALERTS_ENABLED=true`. */
  enabled(): boolean {
    const flag = this.config.get<string>('AI_ALERTS_ENABLED');
    if (flag) return flag === 'true';
    return this.config.get<string>('NODE_ENV') === 'production';
  }

  /** Ejecuta la llamada y anota cómo fue. El error sigue su camino. */
  async watch<T>(info: AiCallInfo, run: () => Promise<T>): Promise<T> {
    const started = new Date();
    try {
      const out = await run();
      this.ok(info, started);
      return out;
    } catch (err) {
      this.fail(info, err);
      throw err;
    }
  }

  /** Anota un fallo sin esperar: nunca retrasa ni rompe la respuesta. */
  fail(info: AiCallInfo, err: unknown, servedBy?: string): void {
    if (!this.enabled()) return;
    void this.recordFailure(info, err, servedBy).catch((e: unknown) =>
      this.logger.error(`No se pudo anotar el fallo de IA: ${String(e)}`),
    );
  }

  /** Anota una respuesta correcta sin esperar; `started`, cuándo se pidió. */
  ok(info: AiCallInfo, started = new Date()): void {
    if (!this.enabled()) return;
    void this.recordSuccess(info, started).catch((e: unknown) =>
      this.logger.error(`No se pudo cerrar el aviso de IA: ${String(e)}`),
    );
  }

  private account(i: AiCallInfo): string {
    return [i.provider, i.source, i.source === 'byok' ? i.tenantId : ''].join(
      '|',
    );
  }

  /** Falla un modelo o un tipo de petición, no toda la cuenta. */
  private partial(kind: AiFailureKind): boolean {
    return kind === 'model' || kind === 'request';
  }

  private keyFor(i: AiCallInfo, kind: AiFailureKind): string {
    const account = this.account(i);
    if (!this.partial(kind)) return `${account}|${kind}`;
    // Con clave propia, por agente; con una compartida, un solo aviso por modelo.
    return [
      account,
      kind,
      i.model ?? '',
      i.source === 'byok' ? i.use : '',
    ].join('|');
  }

  async recordFailure(
    info: AiCallInfo,
    err: unknown,
    servedBy?: string,
    now = new Date(),
  ): Promise<void> {
    const kind = classifyAiFailure(err, info.provider);
    if (!kind) return;
    const key = this.keyFor(info, kind);
    // Lo pasajero y lo que depende de una conversación solo importa si se repite.
    const repeated =
      kind === 'busy' ||
      (kind === 'request' && (!!info.userFile || isOneOffRejection(err)));
    if (repeated && !this.openKeys.has(key)) {
      const recent = (this.busy.get(key) ?? []).filter(
        (t) => now.getTime() - t < BUSY_WINDOW,
      );
      recent.push(now.getTime());
      this.busy.set(key, recent);
      if (recent.length < BUSY_FAILS) return;
      this.busy.delete(key);
    }

    const seen = {
      $set: {
        lastFailAt: now,
        // La llamada de apoyo no dice si alguien se quedó sin respuesta.
        ...(info.auxiliary
          ? {}
          : servedBy
            ? { servedBy }
            : { servedBy: null, uncovered: true }),
        ...(info.model ? { aiModel: info.model } : {}),
      },
      $addToSet: {
        uses: info.use,
        ...(info.tenantId ? { tenants: info.tenantId } : {}),
      },
    };
    const touch = () =>
      this.incidents.updateOne({ key, open: true }, seen).exec();
    if ((await touch()).matchedCount) {
      this.openKeys.add(key);
      return;
    }

    const prev = await this.incidents.findOne({ key }).lean().exec();
    const quietUntil =
      (prev?.lastMailAt?.getTime() ?? 0) + (REOPEN_QUIET[kind] ?? 0);
    const wait = info.source === 'byok' ? 0 : SHARED_WAIT;
    try {
      await this.incidents
        .updateOne(
          { key, open: { $ne: true } },
          {
            $set: {
              kind,
              provider: info.provider,
              aiModel: info.model,
              source: info.source,
              tenants: info.tenantId ? [info.tenantId] : [],
              uses: [info.use],
              servedBy: servedBy ?? null,
              uncovered: !servedBy && !info.auxiliary,
              expired: false,
              open: true,
              openedAt: now,
              lastFailAt: now,
              resolvedPending: false,
              notifiedAt: null,
              notifyAt: new Date(Math.max(now.getTime() + wait, quietUntil)),
              attempts: 0,
              delivered: [],
            },
          },
          { upsert: true },
        )
        .exec();
    } catch (e) {
      // Otra llamada la abrió a la vez.
      if ((e as { code?: number }).code !== 11000) throw e;
      await touch();
    }
    this.openKeys.add(key);
    this.logger.warn(
      `IA caída (${kind}) ${info.provider}/${info.model ?? '-'} en ${info.use}: ${redactAiError(err)}`,
    );
  }

  async recordSuccess(
    info: AiCallInfo,
    started: Date,
    now = new Date(),
  ): Promise<void> {
    for (const k of ['busy', 'request'] as const)
      this.busy.delete(this.keyFor(info, k));
    const kinds: AiFailureKind[] = [
      'auth',
      'credit',
      'limit',
      'model',
      'request',
      'busy',
    ];
    const keys = kinds
      // Con clave compartida, que le funcione a uno no prueba que el modelo o la
      // petición de otro ya valga: se cierra al pasar un día sin fallos.
      .filter((k) => !this.partial(k) || info.source === 'byok')
      .map((k) => this.keyFor(info, k))
      .filter((k) => this.openKeys.has(k));
    if (!keys.length) return;
    // Lo que se pidió antes del último fallo no demuestra que ya funcione.
    const match = {
      key: { $in: keys },
      open: true,
      lastFailAt: { $lt: started },
    };
    await this.close(match, { open: false, resolvedAt: now }, now);
    await this.refreshOpen();
  }

  /** Cierra las caídas; «Resuelto» solo sale si antes se avisó. */
  private async close(
    match: Record<string, unknown>,
    closed: { open: false; resolvedAt: Date; expired?: true },
    now: Date,
  ): Promise<void> {
    await this.incidents
      .updateMany(
        {
          ...match,
          $or: [
            { notifiedAt: { $ne: null } },
            { 'delivered.0': { $exists: true } },
          ],
        },
        {
          $set: {
            ...closed,
            resolvedPending: true,
            notifyAt: now,
            attempts: 0,
            delivered: [],
          },
        },
      )
      .exec();
    await this.incidents.updateMany(match, { $set: closed }).exec();
  }

  private async refreshOpen(): Promise<void> {
    const open = await this.incidents
      .find({ open: true })
      .select('key')
      .lean()
      .exec();
    this.openKeys = new Set(open.map((i) => i.key));
  }

  @Cron('20 * * * * *')
  async tick(): Promise<void> {
    if (!this.enabled()) return;
    try {
      await this.flush();
    } catch (err) {
      this.logger.error(`Avisos de IA: ${String(err)}`);
    }
  }

  /** Manda los correos que tocan; cada uno lo reserva una sola instancia. */
  async flush(now = new Date()): Promise<number> {
    await this.close(
      { open: true, lastFailAt: { $lte: new Date(now.getTime() - EXPIRE) } },
      { open: false, resolvedAt: now, expired: true },
      now,
    );
    await this.refreshOpen();
    const due = {
      notifyAt: { $lte: now },
      $or: [
        // Aviso o recordatorio: solo si ha fallado desde el último correo.
        {
          open: true,
          lastFailAt: { $gt: new Date(now.getTime() - RECENT) },
          $expr: {
            $gt: ['$lastFailAt', { $ifNull: ['$notifiedAt', new Date(0)] }],
          },
        },
        { open: false, resolvedPending: true },
      ],
    };
    let sent = 0;
    for (let i = 0; i < 50; i++) {
      const inc = await this.incidents
        .findOneAndUpdate(
          due,
          {
            $set: { notifyAt: new Date(now.getTime() + LEASE) },
            $inc: { attempts: 1 },
          },
          { returnDocument: 'after' },
        )
        .exec();
      if (!inc) break;
      if (await this.deliver(inc, now)) sent++;
    }
    return sent;
  }

  private async deliver(inc: AiIncident, now: Date): Promise<boolean> {
    const { open } = inc;
    const pending = (await this.recipients(inc)).filter(
      (to) => !inc.delivered.includes(to),
    );
    const data = await this.mailData(inc);
    const content = open
      ? aiDownMail(data, !!inc.notifiedAt)
      : aiResolvedMail(data);
    const done: string[] = [];
    for (const to of pending) {
      try {
        await this.mail.sendHtml({ to, ...content });
        done.push(to);
      } catch (err) {
        this.logger.error(`Aviso de IA sin enviar: ${String(err)}`);
      }
    }
    const reached = inc.delivered.length + done.length > 0;
    const lastTry = inc.attempts >= MAX_ATTEMPTS;
    // Una dirección que nunca acepta el correo no frena a las demás.
    const complete =
      done.length === pending.length || (lastTry && (reached || !open));
    const res = await this.incidents
      .updateOne(
        { _id: inc._id, open, openedAt: inc.openedAt },
        complete
          ? {
              $set: {
                attempts: 0,
                delivered: [],
                resolvedPending: false,
                notifiedAt: now,
                lastMailAt: now,
                notifyAt: new Date(now.getTime() + REMINDER),
              },
            }
          : {
              $addToSet: { delivered: { $each: done } },
              // No llegó a nadie: se vuelve a intentar dentro de una hora.
              ...(lastTry
                ? {
                    $set: {
                      attempts: 0,
                      notifyAt: new Date(now.getTime() + HOUR),
                    },
                  }
                : {}),
            },
      )
      .exec();
    // Volvió a funcionar mientras salía el aviso: también toca el «Resuelto».
    if (open && done.length && !res.matchedCount)
      await this.incidents
        .updateOne(
          { _id: inc._id, open: false, openedAt: inc.openedAt },
          {
            $set: {
              resolvedPending: true,
              notifiedAt: now,
              lastMailAt: now,
              notifyAt: now,
              attempts: 0,
              delivered: [],
            },
          },
        )
        .exec();
    return done.length > 0;
  }

  /** Maya siempre; con clave propia, también los administradores de la empresa. */
  private async recipients(inc: AiIncident): Promise<string[]> {
    const out = new Set<string>();
    if (inc.source === 'byok' && Types.ObjectId.isValid(inc.tenants[0] ?? '')) {
      const admins = await this.users
        .find({
          tenantId: new Types.ObjectId(inc.tenants[0]),
          role: 'TENANT_ADMIN',
          isActive: { $ne: false },
        })
        .select('email')
        .lean()
        .exec();
      for (const a of admins) if (a.email) out.add(a.email.toLowerCase());
    }
    const owner =
      this.config.get<string>('AI_ALERT_EMAIL') ||
      this.config.get<string>('SALES_NOTIFY_EMAIL') ||
      DEFAULT_SALES_EMAIL;
    for (const e of owner.split(','))
      if (e.trim()) out.add(e.trim().toLowerCase());
    return [...out];
  }

  private async mailData(inc: AiIncident): Promise<AiAlertMail> {
    const names = await this.tenants
      .find({
        _id: { $in: inc.tenants.filter((t) => Types.ObjectId.isValid(t)) },
      })
      .select('name')
      .lean()
      .exec();
    return {
      kind: inc.kind,
      provider: inc.provider,
      model: inc.aiModel,
      source: inc.source,
      companies: names.map((t) => t.name),
      uses: inc.uses,
      servedBy: inc.uncovered ? null : inc.servedBy,
      lastFailAt: inc.lastFailAt,
      expired: inc.expired,
      openedAt: inc.openedAt,
      resolvedAt: inc.resolvedAt,
      site: (
        this.config.get<string>('FRONTEND_URL') || 'https://mayacrm.site'
      ).replace(/\/$/, ''),
    };
  }
}
