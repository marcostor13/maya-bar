import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Cron } from '@nestjs/schedule';
import { Model, Types } from 'mongoose';
import { MailService } from '../mail/mail.service';
import { SecretBox } from '../shared/secret-box';
import { SeoDraftsService, productFacts } from '../seo/seo-drafts.service';
import { SeoService, limaDay } from '../seo/seo.service';
import { Tenant } from '../tenants/tenant.schema';
import { UploadService } from '../upload/upload.service';
import {
  CHANNELS,
  DEFAULT_TIMES,
  PILLARS,
  ContentConfig,
  ContentPiece,
  ContentTopic,
  type Channel,
  type ChannelCheck,
  type ChannelSettings,
  type ContentPost,
  type Derivatives,
  type Pillar,
  type PostMetrics,
  type PostVerification,
} from './autopilot.schemas';
import { ContentWriter } from './content-writer';
import { AuthError, PUBLISHERS, fetchMetrics, type Secret } from './publishers';
import {
  DUPLICATE_THRESHOLD,
  MIN_SCORE,
  allTexts,
  brandProblems,
  factProblems,
  limitProblems,
  similarity,
} from './quality';
import { pngToJpeg, slidePng, storyVideo } from './render';
import {
  checkConnection,
  verifyBlog,
  verifyPost,
  type VerifyResult,
} from './verify';

const MAX_ATTEMPTS = 3;
const RETRY_BASE_MS = 15 * 60_000;
const MANUAL_COOLDOWN_MS = 5 * 60_000;

/** `2026-12-22` + `12:00` (hora de Lima, UTC−5 sin horario de verano). */
export const limaAt = (day: string, time: string) =>
  new Date(`${day}T${/^\d{2}:\d{2}$/.test(time) ? time : '12:00'}:00-05:00`);

/** Día de la semana (0 = domingo) de un día de Lima. */
export const weekday = (day: string) =>
  new Date(`${day}T12:00:00-05:00`).getUTCDay();

export const addDays = (day: string, n: number) =>
  limaDay(
    new Date(new Date(`${day}T12:00:00-05:00`).getTime() + n * 86_400_000),
  );

/** Redes que publican ese día (el sábado, solo las elegidas). */
export function channelsForDay(
  cfg: Pick<ContentConfig, 'saturdayChannels'>,
  day: string,
): Channel[] {
  const wd = weekday(day);
  if (wd === 0) return [];
  return wd === 6
    ? CHANNELS.filter((c) => cfg.saturdayChannels.includes(c))
    : [...CHANNELS];
}

/** Puntaje de una publicación para el ranking de pilares. */
export function engagement(m?: PostMetrics): number {
  if (!m) return 0;
  return (
    (m.likes ?? 0) +
    2 * (m.comments ?? 0) +
    3 * (m.shares ?? 0) +
    (m.views ?? 0) / 100 +
    50 * (m.signups ?? 0)
  );
}

/** Estado inicial de lo que la red aceptó: falta saber si salió. */
const TO_CONFIRM: PostVerification = {
  state: 'processing',
  detail: 'Por confirmar',
};
/** Pasado este tiempo se deja de consultar (la moderación tarda horas). */
const VERIFY_FOR_MS = 24 * 60 * 60 * 1000;

const errMsg = (e: unknown) =>
  (e instanceof Error ? e.message : String(e)).slice(0, 400);

export interface ChannelInput {
  enabled?: boolean;
  time?: string;
  accountId?: string;
  /** JSON con los secretos de la red; `''` borra la conexión. */
  secret?: string;
  tiktokMode?: 'direct' | 'inbox';
  privacy?: string;
  reel?: boolean;
}

export interface ConfigInput {
  enabled?: boolean;
  mode?: 'review' | 'auto';
  days?: number[];
  saturdayChannels?: Channel[];
  pillars?: Pillar[];
  notifyEmail?: string;
  maxAiCallsPerDay?: number;
}

/**
 * Piloto automático de contenidos (HU130–HU135): plan semanal, pieza diaria
 * (guía del blog + versiones por red + láminas + video), controles de calidad,
 * publicación por red a su hora y métricas que alimentan el plan siguiente.
 */
@Injectable()
export class AutopilotService {
  private readonly logger = new Logger(AutopilotService.name);
  private readonly box: SecretBox;

  constructor(
    @InjectModel(ContentConfig.name) private configs: Model<ContentConfig>,
    @InjectModel(ContentTopic.name) private topics: Model<ContentTopic>,
    @InjectModel(ContentPiece.name) private pieces: Model<ContentPiece>,
    @InjectModel(Tenant.name) private tenants: Model<Tenant>,
    private readonly seo: SeoService,
    private readonly drafts: SeoDraftsService,
    private readonly writer: ContentWriter,
    private readonly upload: UploadService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {
    this.box = new SecretBox(
      config.get<string>('EMAIL_ENCRYPTION_KEY') ||
        config.getOrThrow<string>('JWT_SECRET'),
    );
  }

  // ------------------------------------------------------------ configuración

  /** Los crons corren en producción (o con `CONTENT_AUTOPILOT_ENABLED=true`). */
  cronEnabled(): boolean {
    const flag = this.config.get<string>('CONTENT_AUTOPILOT_ENABLED');
    if (flag) return flag === 'true';
    return this.config.get<string>('NODE_ENV') === 'production';
  }

  async getConfig(): Promise<ContentConfig> {
    return this.configs
      .findOneAndUpdate(
        { key: 'main' },
        { $setOnInsert: { key: 'main' } },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      )
      .exec();
  }

  channel(cfg: ContentConfig, ch: Channel): ChannelSettings {
    const c = cfg.channels?.[ch];
    return {
      enabled: c?.enabled ?? ch === 'blog',
      time: c?.time || DEFAULT_TIMES[ch],
      accountId: c?.accountId,
      accountName: c?.accountName,
      secret: c?.secret,
      tiktokMode: c?.tiktokMode ?? 'inbox',
      privacy: c?.privacy,
      reel: c?.reel ?? false,
      authError: c?.authError,
      check: c?.check,
    };
  }

  /** Vista para el panel: nunca devuelve secretos. */
  async view() {
    const cfg = await this.getConfig();
    return {
      enabled: cfg.enabled,
      mode: cfg.mode,
      days: cfg.days,
      saturdayChannels: cfg.saturdayChannels,
      pillars: cfg.pillars,
      allPillars: PILLARS,
      notifyEmail: cfg.notifyEmail,
      defaultNotifyEmail: this.seo.defaultEmail(),
      maxAiCallsPerDay: cfg.maxAiCallsPerDay,
      cronEnabled: this.cronEnabled(),
      aiConfigured: this.writer.configured(),
      apps: Object.fromEntries(
        (['linkedin', 'tiktok', 'youtube'] as const).map((p) => [
          p,
          {
            clientId: cfg.apps?.[p]?.clientId ?? '',
            configured: !!cfg.apps?.[p]?.clientSecret,
          },
        ]),
      ),
      channels: Object.fromEntries(
        CHANNELS.map((ch) => {
          const { secret, ...rest } = this.channel(cfg, ch);
          return [ch, { ...rest, connected: ch === 'blog' || !!secret }];
        }),
      ),
    };
  }

  async updateConfig(i: ConfigInput) {
    const $set: Record<string, unknown> = {};
    if (i.enabled !== undefined) $set.enabled = i.enabled;
    if (i.mode) $set.mode = i.mode;
    if (i.days)
      $set.days = [...new Set(i.days.filter((d) => d >= 0 && d <= 6))].sort();
    if (i.saturdayChannels)
      $set.saturdayChannels = i.saturdayChannels.filter((c) =>
        CHANNELS.includes(c),
      );
    if (i.pillars) {
      const ok = i.pillars.filter((p) => p in PILLARS);
      if (!ok.length) throw new BadRequestException('Elige al menos un pilar');
      $set.pillars = ok;
    }
    if (i.notifyEmail !== undefined) $set.notifyEmail = i.notifyEmail.trim();
    if (i.maxAiCallsPerDay !== undefined)
      $set.maxAiCallsPerDay = i.maxAiCallsPerDay;
    await this.getConfig();
    await this.configs.updateOne({ key: 'main' }, { $set }).exec();
    return this.view();
  }

  async updateChannel(ch: Channel, i: ChannelInput) {
    if (!CHANNELS.includes(ch)) throw new NotFoundException('Red desconocida');
    const cfg = await this.getConfig();
    const cur = this.channel(cfg, ch);
    const next: ChannelSettings = { ...cur };
    if (i.enabled !== undefined) next.enabled = i.enabled;
    if (i.time !== undefined) {
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(i.time))
        throw new BadRequestException('Hora no válida (HH:mm)');
      next.time = i.time;
    }
    if (i.accountId !== undefined) next.accountId = i.accountId.trim();
    if (i.tiktokMode) next.tiktokMode = i.tiktokMode;
    if (i.privacy !== undefined) next.privacy = i.privacy.trim() || undefined;
    if (i.reel !== undefined) next.reel = i.reel;
    if (i.secret !== undefined) {
      if (!i.secret.trim()) {
        next.secret = undefined;
        next.accountName = undefined;
      } else {
        let parsed: unknown;
        try {
          parsed = JSON.parse(i.secret);
        } catch {
          throw new BadRequestException(
            'Los secretos deben ser un JSON válido',
          );
        }
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
          throw new BadRequestException(
            'Los secretos deben ser un objeto JSON',
          );
        next.secret = this.box.encrypt(JSON.stringify(parsed));
      }
      next.authError = undefined;
      next.check = undefined;
    }
    await this.configs
      .updateOne({ key: 'main' }, { $set: { [`channels.${ch}`]: next } })
      .exec();
    return this.view();
  }

  /** Guarda la app (client id + secreto cifrado) de una red para «Conectar». */
  async setAppCredentials(
    p: 'linkedin' | 'tiktok' | 'youtube',
    i: { clientId: string; clientSecret?: string },
  ) {
    const cfg = await this.getConfig();
    const cur = cfg.apps?.[p];
    const clientSecret = i.clientSecret?.trim()
      ? this.box.encrypt(i.clientSecret.trim())
      : cur?.clientSecret;
    if (!clientSecret) throw new BadRequestException('Falta el client secret');
    await this.configs
      .updateOne(
        { key: 'main' },
        {
          $set: {
            [`apps.${p}`]: { clientId: i.clientId.trim(), clientSecret },
          },
        },
      )
      .exec();
    return this.view();
  }

  /** Credenciales descifradas de la app de una red. */
  async appCredentials(p: 'linkedin' | 'tiktok' | 'youtube') {
    const a = (await this.getConfig()).apps?.[p];
    if (!a?.clientId || !a.clientSecret)
      throw new BadRequestException(
        'Primero guarda el client id y el client secret de la app',
      );
    return {
      clientId: a.clientId,
      clientSecret: this.box.decrypt(a.clientSecret),
    };
  }

  async accountOf(ch: Channel): Promise<string | undefined> {
    return this.channel(await this.getConfig(), ch).accountId;
  }

  /** Resultado de «Conectar»: cuenta, nombre y secretos (cifrados). */
  async connect(
    ch: Channel,
    i: {
      accountId: string;
      accountName?: string;
      secret: Secret;
      tiktokMode?: 'direct' | 'inbox';
    },
  ) {
    const cur = this.channel(await this.getConfig(), ch);
    const next: ChannelSettings = {
      ...cur,
      accountId: i.accountId,
      accountName: i.accountName,
      secret: this.box.encrypt(JSON.stringify(i.secret)),
      authError: undefined,
      check: undefined,
      ...(i.tiktokMode ? { tiktokMode: i.tiktokMode } : {}),
    };
    await this.configs
      .updateOne({ key: 'main' }, { $set: { [`channels.${ch}`]: next } })
      .exec();
  }

  private saveSecret(ch: Channel) {
    return async (s: Secret) => {
      await this.configs
        .updateOne(
          { key: 'main' },
          {
            $set: {
              [`channels.${ch}.secret`]: this.box.encrypt(JSON.stringify(s)),
            },
          },
        )
        .exec();
    };
  }

  /** «Comprobar conexión» (HU138): solo lecturas, no publica nada. */
  async checkChannel(ch: Channel) {
    if (ch === 'blog' || !CHANNELS.includes(ch))
      throw new NotFoundException('Red desconocida');
    const cfg = await this.getConfig();
    const acc = this.channel(cfg, ch);
    if (!acc.secret) throw new BadRequestException('Conecta la red primero');
    const app = cfg.apps?.linkedin;
    const id = this.config.get<string>('FACEBOOK_APP_ID');
    const secret = this.config.get<string>('FACEBOOK_APP_SECRET');
    let check: ChannelCheck;
    try {
      const r = await checkConnection(
        ch,
        acc,
        this.secretOf(acc),
        {
          meta: id && secret ? { id, secret } : undefined,
          linkedin:
            app?.clientId && app.clientSecret
              ? {
                  id: app.clientId,
                  secret: this.box.decrypt(app.clientSecret),
                }
              : undefined,
        },
        this.saveSecret(ch),
      );
      check = {
        ...r,
        state: r.missing.length ? 'missing' : 'ok',
        at: new Date(),
      };
    } catch (e) {
      check = {
        state: e instanceof AuthError ? 'missing' : 'error',
        missing: e instanceof AuthError ? [errMsg(e)] : [],
        notes: e instanceof AuthError ? [] : [errMsg(e)],
        at: new Date(),
      };
    }
    const path = `channels.${ch}`;
    await this.configs
      .updateOne(
        { key: 'main' },
        {
          $set: { [`${path}.check`]: check },
          ...(check.state === 'ok'
            ? { $unset: { [`${path}.authError`]: 1 } }
            : {}),
        },
      )
      .exec();
    return this.view();
  }

  /** Clave y modelo de Claude, sin generar contenido (HU138). */
  checkAi() {
    return this.writer.check();
  }

  private secretOf(s: ChannelSettings): Secret {
    if (!s.secret) throw new AuthError('Sin conectar');
    return JSON.parse(this.box.decrypt(s.secret)) as Secret;
  }

  /** Tope diario de llamadas a la IA (R9). */
  private async spendAi(n = 1) {
    const cfg = await this.getConfig();
    const today = limaDay();
    const used = cfg.aiCalls?.day === today ? (cfg.aiCalls.count ?? 0) : 0;
    if (used + n > cfg.maxAiCallsPerDay)
      throw new Error(
        `Se alcanzó el tope diario de ${cfg.maxAiCallsPerDay} llamadas a la IA`,
      );
    await this.configs
      .updateOne(
        { key: 'main' },
        { $set: { aiCalls: { day: today, count: used + n } } },
      )
      .exec();
  }

  private async notify(subject: string, html: string) {
    const cfg = await this.getConfig();
    await this.mail
      .sendHtml({
        to: cfg.notifyEmail || this.seo.defaultEmail(),
        subject,
        html,
      })
      .catch((e) => this.logger.warn(`[contenido] aviso: ${errMsg(e)}`));
  }

  // ------------------------------------------------------------ crons

  /** Domingo 5:00 (Lima): plan de la semana siguiente. */
  @Cron('0 5 * * 0', { timeZone: 'America/Lima' })
  async weeklyCron() {
    if (!this.cronEnabled() || !(await this.getConfig()).enabled) return;
    try {
      await this.planNext(7);
    } catch (e) {
      this.logger.error(`[contenido] plan semanal: ${errMsg(e)}`);
      await this.notify(
        'No se pudo planificar la semana de contenidos',
        `<p>${esc(errMsg(e))}</p>`,
      );
    }
  }

  /** 6:00 (Lima): la pieza del día. */
  @Cron('0 6 * * *', { timeZone: 'America/Lima' })
  async dailyCron() {
    if (!this.cronEnabled()) return;
    const cfg = await this.getConfig();
    const today = limaDay();
    if (!cfg.enabled || !cfg.days.includes(weekday(today))) return;
    await this.generateFor(today).catch((e) =>
      this.logger.error(`[contenido] pieza del día: ${errMsg(e)}`),
    );
  }

  /** Cada 15 minutos: publica lo que ya está en hora. */
  @Cron('*/15 * * * *')
  async tickCron() {
    if (!this.cronEnabled()) return;
    if ((await this.getConfig()).enabled)
      await this.publishDue().catch((e) =>
        this.logger.error(`[contenido] publicar: ${errMsg(e)}`),
      );
    // Aunque el piloto esté apagado: confirmar solo lee y también hay
    // publicaciones lanzadas a mano.
    await this.verifyDue().catch((e) =>
      this.logger.error(`[contenido] confirmar: ${errMsg(e)}`),
    );
  }

  /** 4:00 (Lima): métricas de las piezas de las últimas dos semanas. */
  @Cron('0 4 * * *', { timeZone: 'America/Lima' })
  async metricsCron() {
    if (!this.cronEnabled() || !(await this.getConfig()).enabled) return;
    await this.refreshMetrics().catch((e) =>
      this.logger.error(`[contenido] métricas: ${errMsg(e)}`),
    );
  }

  // ------------------------------------------------------------ plan

  async planNext(n: number) {
    const start = addDays(limaDay(), 1);
    return this.planDays(
      Array.from({ length: n }, (_, i) => addDays(start, i)),
    );
  }

  async planDays(days: string[]) {
    const cfg = await this.getConfig();
    const taken = new Set(
      (
        await this.topics
          .find({ day: { $in: days } })
          .select('day')
          .lean()
          .exec()
      ).map((t) => t.day),
    );
    const wanted = days.filter(
      (d) => !taken.has(d) && cfg.days.includes(weekday(d)),
    );
    if (!wanted.length) return [];
    if (!this.writer.configured())
      throw new BadRequestException('Falta CLAUDE_API_KEY');
    await this.spendAi();
    const since = addDays(limaDay(), -90);
    const previous = await this.topics
      .find({ day: { $gte: since } })
      .select('topic')
      .lean()
      .exec();
    const planned = await this.writer.planWeek({
      days: wanted,
      pillars: cfg.pillars,
      facts: productFacts(),
      existing: await this.drafts.existingPaths().catch(() => []),
      previous: previous.map((t) => t.topic),
      queries: await this.drafts.recentQueries(),
      ranking: (await this.ranking()).map(
        (r) =>
          `- ${r.pillar}: ${r.pieces} piezas, puntaje medio ${r.score.toFixed(1)}, ${r.signups} registros`,
      ),
    });
    const out: ContentTopic[] = [];
    for (const p of planned) {
      if (!wanted.includes(p.day) || !(p.pillar in PILLARS)) continue;
      const t = await this.topics
        .findOneAndUpdate(
          { day: p.day },
          {
            $setOnInsert: {
              day: p.day,
              pillar: p.pillar,
              topic: p.topic.slice(0, 200),
              angle: p.angle.slice(0, 400),
              keyword: p.keyword.slice(0, 200),
              source: 'plan',
            },
          },
          { upsert: true, new: true },
        )
        .exec();
      if (t) out.push(t);
    }
    return out;
  }

  listTopics() {
    const from = addDays(limaDay(), -14);
    return this.topics
      .find({ day: { $gte: from } })
      .sort({ day: 1 })
      .lean()
      .exec();
  }

  async setTopic(
    day: string,
    i: { pillar: Pillar; topic: string; angle?: string; keyword?: string },
  ) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day))
      throw new BadRequestException('Día no válido');
    if (!(i.pillar in PILLARS))
      throw new BadRequestException('Pilar no válido');
    if (!i.topic?.trim()) throw new BadRequestException('Escribe el tema');
    return this.topics
      .findOneAndUpdate(
        { day },
        {
          $set: {
            pillar: i.pillar,
            topic: i.topic.trim().slice(0, 200),
            angle: (i.angle ?? '').trim().slice(0, 400),
            keyword: (i.keyword ?? '').trim().slice(0, 200),
            source: 'manual',
          },
        },
        { upsert: true, new: true },
      )
      .lean()
      .exec();
  }

  // ------------------------------------------------------------ generación

  /** Pieza manual desde el panel (una cada 5 minutos). */
  async generateManual(day = limaDay()) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day))
      throw new BadRequestException('Día no válido');
    const last = await this.pieces
      .findOne()
      .sort({ createdAt: -1 })
      .select('createdAt')
      .lean()
      .exec();
    if (
      last?.createdAt &&
      Date.now() - new Date(last.createdAt).getTime() < MANUAL_COOLDOWN_MS
    )
      throw new HttpException(
        'Espera unos minutos antes de generar otra pieza',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    if (await this.pieces.exists({ day }).exec())
      throw new BadRequestException(
        'Ya hay una pieza para ese día: regénerala o elige otro día',
      );
    return this.generateFor(day);
  }

  /** Genera la pieza de `day`. Una sola por día (reclamo atómico). */
  async generateFor(day: string): Promise<ContentPiece> {
    const claimed = await this.pieces
      .findOneAndUpdate(
        { day },
        { $setOnInsert: { day, status: 'generating' } },
        { upsert: true, new: false },
      )
      .exec();
    const piece = (await this.pieces.findOne({ day }).exec())!;
    if (claimed) return piece;
    try {
      await this.build(piece);
    } catch (e) {
      piece.status = 'failed';
      piece.error = errMsg(e);
      await piece.save();
      await this.notify(
        `No se pudo generar el contenido del ${day}`,
        `<p>${esc(piece.error)}</p><p>Puedes regenerarlo en <a href="${this.seo.siteUrl}/admin/contenido">el panel de contenidos</a>.</p>`,
      );
    }
    return piece;
  }

  private async build(piece: ContentPiece) {
    if (!this.writer.configured()) throw new Error('Falta CLAUDE_API_KEY');
    const cfg = await this.getConfig();
    let topic = await this.topics.findOne({ day: piece.day }).lean().exec();
    if (!topic) {
      await this.planDays([piece.day]).catch(() => []);
      topic = await this.topics.findOne({ day: piece.day }).lean().exec();
    }
    piece.pillar = topic?.pillar;
    piece.topic = topic?.topic ?? '';

    await this.spendAi();
    const draft = await this.drafts.generate({
      notify: false,
      topic: topic
        ? { topic: topic.topic, angle: topic.angle, keyword: topic.keyword }
        : undefined,
    });
    piece.draftId = draft._id;
    piece.slug = draft.slug;
    piece.title = draft.page.title;
    const url = `${this.seo.siteUrl}/${draft.slug}`;

    await this.spendAi(2);
    let d = await this.writer.derive({
      guide: draft.page,
      url,
      facts: productFacts(),
    });
    let check = await this.check(d, piece);
    if (check.retry) {
      await this.spendAi(2);
      d = await this.writer.derive({
        guide: draft.page,
        url,
        facts: productFacts(),
        feedback: [...check.problems, check.notes].filter(Boolean).join('\n'),
      });
      check = await this.check(d, piece);
    }
    piece.derivatives = d;
    piece.score = check.score;
    piece.scoreNotes = check.notes;
    piece.problems = check.problems;

    piece.assets = await this.renderAssets(piece.day, d);
    piece.markModified('assets');
    piece.posts = this.schedule(cfg, piece.day);
    piece.status = piece.problems.length
      ? 'needs_review'
      : cfg.mode === 'auto'
        ? 'approved'
        : 'ready';
    if (piece.status === 'approved') piece.approvedAt = new Date();
    piece.error = '';
    await piece.save();

    const when = piece.posts
      .filter((p) => p.status === 'pending')
      .map((p) => `${p.channel} ${limaTime(p.scheduledFor)}`)
      .join(', ');
    await this.notify(
      piece.status === 'needs_review'
        ? `Contenido del ${piece.day} necesita revisión`
        : `Contenido del ${piece.day} listo: ${piece.title}`,
      `<p><strong>${esc(piece.title)}</strong> (puntaje ${piece.score ?? '—'}/10)</p>` +
        (piece.problems.length
          ? `<p>No se publica hasta que lo revises:</p><ul>${piece.problems.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`
          : piece.status === 'approved'
            ? `<p>Se publica solo (${esc(when)}) salvo que lo rechaces antes.</p>`
            : `<p>Apruébalo para que se publique (${esc(when)}).</p>`) +
        `<p><a href="${this.seo.siteUrl}/admin/contenido">Abrir el panel de contenidos</a></p>`,
    );
  }

  /** Controles (R5). `retry` = vale la pena pedir otra versión a la IA. */
  private async check(d: Derivatives, piece: ContentPiece) {
    const texts = allTexts(d);
    const hard = [
      ...factProblems(texts),
      ...brandProblems(texts),
      ...limitProblems(d),
    ];
    const problems = [...hard];
    const since = addDays(piece.day, -90);
    const prev = await this.pieces
      .find({ day: { $gte: since, $ne: piece.day }, title: { $ne: '' } })
      .select('title day')
      .lean()
      .exec();
    const dup = prev.find(
      (p) => similarity(p.title, piece.title) >= DUPLICATE_THRESHOLD,
    );
    if (dup)
      problems.push(`Se parece a la pieza del ${dup.day}: «${dup.title}»`);
    let score: number | undefined;
    let notes = '';
    try {
      const s = await this.writer.score(d);
      score = s.score;
      notes = s.notes;
    } catch (e) {
      notes = `No se pudo evaluar: ${errMsg(e)}`;
    }
    if (score !== undefined && score < MIN_SCORE)
      problems.push(`Puntaje de calidad ${score}/10 (mínimo ${MIN_SCORE})`);
    if (score === undefined) problems.push('Sin puntaje de calidad');
    const retry = hard.length > 0 || (score !== undefined && score < MIN_SCORE);
    return { problems, score, notes, retry };
  }

  private async renderAssets(day: string, d: Derivatives) {
    const n = d.slides.length;
    const folder = `content/${day}`;
    const feed: string[] = [];
    for (let i = 0; i < n; i++) {
      const jpg = await pngToJpeg(await slidePng(d.slides[i], i, n, 'feed'));
      feed.push(
        (
          await this.upload.uploadBuffer(
            jpg,
            'image/jpeg',
            folder,
            `feed-${i + 1}.jpg`,
          )
        ).url,
      );
    }
    const stories: Buffer[] = [];
    for (let i = 0; i < n; i++)
      stories.push(await slidePng(d.slides[i], i, n, 'story'));
    const story: string[] = [];
    for (let i = 0; i < n; i++)
      story.push(
        (
          await this.upload.uploadBuffer(
            stories[i],
            'image/png',
            folder,
            `story-${i + 1}.png`,
          )
        ).url,
      );
    const mp4 = await storyVideo(stories);
    const video = (
      await this.upload.uploadBuffer(mp4, 'video/mp4', folder, 'video.mp4')
    ).url;
    return { feed, story, video };
  }

  /** Publicaciones del día: una por red, a su hora; las no conectadas quedan para copiar. */
  schedule(cfg: ContentConfig, day: string): ContentPost[] {
    const allowed = channelsForDay(cfg, day);
    return CHANNELS.map((ch): ContentPost => {
      const s = this.channel(cfg, ch);
      const base = {
        channel: ch,
        attempts: 0,
        scheduledFor: limaAt(day, s.time),
      };
      if (!allowed.includes(ch))
        return { ...base, status: 'skipped', error: 'No se publica ese día' };
      if (ch !== 'blog' && !s.secret)
        return {
          ...base,
          status: 'skipped',
          error: 'Sin conectar: copia el texto desde el panel',
        };
      if (!s.enabled)
        return { ...base, status: 'skipped', error: 'Red apagada' };
      return { ...base, status: 'pending' };
    });
  }

  // ------------------------------------------------------------ revisión

  list() {
    return this.pieces.find().sort({ day: -1 }).limit(60).lean().exec();
  }

  private async find(id: string) {
    if (!Types.ObjectId.isValid(id))
      throw new NotFoundException('Pieza no encontrada');
    const p = await this.pieces.findById(id).exec();
    if (!p) throw new NotFoundException('Pieza no encontrada');
    return p;
  }

  async get(id: string) {
    return (await this.find(id)).toObject();
  }

  async approve(id: string) {
    const p = await this.find(id);
    if (!['ready', 'needs_review'].includes(p.status))
      throw new BadRequestException(
        'Solo se aprueba una pieza lista o en revisión',
      );
    p.status = 'approved';
    p.approvedAt = new Date();
    await p.save();
    return p.toObject();
  }

  async reject(id: string) {
    const p = await this.find(id);
    if (p.status === 'done')
      throw new BadRequestException('La pieza ya se publicó');
    p.status = 'rejected';
    p.posts = p.posts.map((x) =>
      x.status === 'pending'
        ? { ...x, status: 'skipped', error: 'Rechazada' }
        : x,
    );
    p.markModified('posts');
    await p.save();
    if (p.draftId) {
      const published = p.posts.some(
        (x) => x.channel === 'blog' && x.status === 'published',
      );
      if (!published)
        await this.drafts
          .setStatus(String(p.draftId), 'rejected')
          .catch(() => undefined);
    }
    return p.toObject();
  }

  /** Borra la pieza (y su guía si no se publicó) y la vuelve a generar. */
  async regenerate(id: string) {
    const p = await this.find(id);
    if (p.posts.some((x) => x.status === 'published'))
      throw new BadRequestException(
        'Ya hay publicaciones hechas con esta pieza',
      );
    const stale =
      Date.now() - new Date(p.updatedAt ?? 0).getTime() > 30 * 60_000;
    if (p.status === 'generating' && !stale)
      throw new BadRequestException('La pieza se está generando');
    if (p.draftId)
      await this.drafts
        .setStatus(String(p.draftId), 'rejected')
        .catch(() => undefined);
    const day = p.day;
    await this.pieces.deleteOne({ _id: p._id }).exec();
    return this.generateFor(day);
  }

  /** Edita los textos; vuelve a pasar los controles sin IA y redibuja si cambiaron las láminas. */
  async updateDerivatives(id: string, d: Partial<Derivatives>) {
    const p = await this.find(id);
    if (!p.derivatives)
      throw new BadRequestException('La pieza no tiene textos');
    if (['done', 'rejected', 'generating'].includes(p.status))
      throw new BadRequestException('Esta pieza ya no se edita');
    const str = (v: unknown, fallback: string) =>
      typeof v === 'string' ? v.trim() : fallback;
    const next: Derivatives = {
      linkedin: str(d.linkedin, p.derivatives.linkedin),
      facebook: str(d.facebook, p.derivatives.facebook),
      instagram: str(d.instagram, p.derivatives.instagram),
      hashtags: Array.isArray(d.hashtags)
        ? d.hashtags
            .map((h) => String(h).replace(/^#+/, '').trim())
            .filter(Boolean)
        : p.derivatives.hashtags,
      slides: Array.isArray(d.slides)
        ? d.slides.map((s) => ({
            title: str(s?.title, ''),
            body: str(s?.body, ''),
          }))
        : p.derivatives.slides,
      videoTitle: str(d.videoTitle, p.derivatives.videoTitle),
      videoDescription: str(d.videoDescription, p.derivatives.videoDescription),
    };
    const slidesChanged =
      JSON.stringify(next.slides) !== JSON.stringify(p.derivatives.slides);
    const texts = allTexts(next);
    const problems = [
      ...factProblems(texts),
      ...brandProblems(texts),
      ...limitProblems(next),
    ];
    p.derivatives = next;
    p.markModified('derivatives');
    // Lo editado a mano lo revisó una persona: ya no cuenta el puntaje de la IA.
    p.problems = problems;
    if (slidesChanged && !problems.length) {
      p.assets = await this.renderAssets(p.day, next);
      p.markModified('assets');
    }
    await p.save();
    return p.toObject();
  }

  /** Adelanta una red (o todas las pendientes) a ahora; reintenta las fallidas. */
  async publishNow(id: string, channel?: Channel) {
    const p = await this.find(id);
    // Una pieza se cierra aunque una red falle: esa red se puede reintentar.
    const retry =
      !!channel &&
      p.status === 'done' &&
      p.posts.some((x) => x.channel === channel && x.status === 'failed');
    if (retry) p.status = 'approved';
    if (p.status !== 'approved')
      throw new BadRequestException('Aprueba la pieza antes de publicarla');
    if (p.problems.length)
      throw new BadRequestException('Resuelve los problemas antes de publicar');
    const now = new Date();
    p.posts = p.posts.map((x) => {
      if (channel && x.channel !== channel) return x;
      if (x.status === 'pending') return { ...x, scheduledFor: now };
      if (channel && x.status === 'failed')
        return {
          ...x,
          status: 'pending',
          attempts: 0,
          error: undefined,
          verification: undefined,
          warning: undefined,
          scheduledFor: now,
        };
      return x;
    });
    p.markModified('posts');
    await p.save();
    await this.publishDue({ id, channel });
    await this.verifyPiece(id, true);
    return (await this.find(id)).toObject();
  }

  // ------------------------------------------------------------ publicación

  /** Sin `only`, todo lo que está en hora (el cron); con `only`, esa pieza y red. */
  async publishDue(only?: { id: string; channel?: Channel }) {
    const now = new Date();
    const due = await this.pieces
      .find({
        ...(only ? { _id: new Types.ObjectId(only.id) } : {}),
        status: 'approved',
        posts: {
          $elemMatch: { status: 'pending', scheduledFor: { $lte: now } },
        },
      })
      .exec();
    for (const piece of due) {
      if (piece.problems.length) continue;
      const order = [...piece.posts]
        .filter(
          (x) =>
            x.status === 'pending' &&
            new Date(x.scheduledFor) <= now &&
            (!only?.channel || x.channel === only.channel),
        )
        .sort((a, b) =>
          a.channel === 'blog' ? -1 : b.channel === 'blog' ? 1 : 0,
        );
      for (const post of order) await this.publishOne(piece, post.channel);
      await this.finishIfDone(piece);
    }
  }

  private async finishIfDone(piece: ContentPiece) {
    const fresh = await this.pieces.findById(piece._id).exec();
    if (
      fresh &&
      fresh.status === 'approved' &&
      fresh.posts.every((x) => !['pending', 'publishing'].includes(x.status))
    ) {
      fresh.status = 'done';
      await fresh.save();
    }
  }

  private async setPost(
    pieceId: unknown,
    ch: Channel,
    patch: Partial<ContentPost>,
  ) {
    const $set = Object.fromEntries(
      Object.entries(patch).map(([k, v]) => [`posts.$.${k}`, v]),
    );
    await this.pieces
      .updateOne(
        { _id: pieceId as Types.ObjectId, 'posts.channel': ch },
        { $set },
      )
      .exec();
  }

  /**
   * Guarda el resultado solo si la publicación sigue como se leyó: el cron y el
   * botón pueden coincidir, o haberse reintentado mientras la red respondía.
   */
  private async setVerified(
    pieceId: unknown,
    post: ContentPost,
    patch: Partial<ContentPost>,
  ): Promise<boolean> {
    const r = await this.pieces
      .updateOne(
        {
          _id: pieceId as Types.ObjectId,
          posts: {
            $elemMatch: {
              channel: post.channel,
              status: 'published',
              externalId: post.externalId ?? null,
              'verification.state': post.verification?.state ?? null,
            },
          },
        },
        {
          $set: Object.fromEntries(
            Object.entries(patch).map(([k, v]) => [`posts.$.${k}`, v]),
          ),
        },
      )
      .exec();
    return r.modifiedCount > 0;
  }

  private async publishOne(piece: ContentPiece, ch: Channel) {
    // Reclamo atómico: si otro proceso ya la tomó, no se publica dos veces.
    const claim = await this.pieces
      .updateOne(
        {
          _id: piece._id,
          posts: { $elemMatch: { channel: ch, status: 'pending' } },
        },
        { $set: { 'posts.$.status': 'publishing' } },
      )
      .exec();
    if (!claim.modifiedCount) return;
    const current = (await this.pieces.findById(piece._id).lean().exec())!;
    const post = current.posts.find((x) => x.channel === ch)!;
    const blog = current.posts.find((x) => x.channel === 'blog');
    const blogUrl = `${this.seo.siteUrl}/${current.slug}`;
    try {
      if (ch === 'blog') {
        if (!current.draftId) throw new Error('La pieza no tiene guía');
        await this.drafts.publish(String(current.draftId));
        await this.setPost(piece._id, ch, {
          status: 'published',
          verification: TO_CONFIRM,
          url: blogUrl,
          externalId: current.slug,
          publishedAt: new Date(),
          error: undefined,
        });
        return;
      }
      // Las redes enlazan a la guía: esperar a que esté publicada.
      if (blog && blog.status !== 'published' && blog.status !== 'skipped') {
        await this.setPost(piece._id, ch, {
          status: 'pending',
          scheduledFor: new Date(Date.now() + RETRY_BASE_MS),
        });
        return;
      }
      const cfg = await this.getConfig();
      const acc = this.channel(cfg, ch);
      if (!acc.enabled) {
        await this.setPost(piece._id, ch, {
          status: 'skipped',
          error: 'Red apagada',
        });
        return;
      }
      const secret = this.secretOf(acc);
      const target = blog?.status === 'published' ? blogUrl : this.seo.siteUrl;
      const url = `${target}?utm_source=${ch}&utm_medium=social&utm_campaign=maya-auto-${current.day}`;
      const res = await PUBLISHERS[ch](
        {
          title: current.title,
          derivatives: current.derivatives!,
          url,
          feed: current.assets?.feed ?? [],
          video: current.assets?.video,
        },
        acc,
        secret,
        this.saveSecret(ch),
      );
      await this.setPost(piece._id, ch, {
        status: 'published',
        verification: TO_CONFIRM,
        warning: res.warning,
        url: res.url,
        externalId: res.externalId,
        publishedAt: new Date(),
        error: undefined,
      });
    } catch (e) {
      const msg = errMsg(e);
      const attempts = (post.attempts ?? 0) + 1;
      if (e instanceof AuthError || attempts >= MAX_ATTEMPTS) {
        await this.setPost(piece._id, ch, {
          status: 'failed',
          attempts,
          error: msg,
        });
        if (e instanceof AuthError && ch !== 'blog')
          await this.configs
            .updateOne(
              { key: 'main' },
              { $set: { [`channels.${ch}.authError`]: msg } },
            )
            .exec();
        await this.notify(
          `No se publicó en ${ch} (${current.day})`,
          `<p>${esc(msg)}</p><p>${e instanceof AuthError ? 'Revisa la conexión de la red en el panel.' : 'Se intentó 3 veces.'} <a href="${this.seo.siteUrl}/admin/contenido">Abrir el panel</a></p>`,
        );
      } else {
        await this.setPost(piece._id, ch, {
          status: 'pending',
          attempts,
          error: msg,
          scheduledFor: new Date(
            Date.now() + RETRY_BASE_MS * 2 ** (attempts - 1),
          ),
        });
      }
      this.logger.warn(`[contenido] ${ch} ${current.day}: ${msg}`);
    }
  }

  // ------------------------------------------------------------ confirmación

  /** Lo que el proceso vuelve a consultar solo. */
  private toConfirm(post: ContentPost): boolean {
    const state = post.verification?.state;
    // «Falta un paso» (el borrador de TikTok) puede completarse ese mismo día.
    const recent =
      Date.now() - new Date(post.publishedAt ?? 0).getTime() < VERIFY_FOR_MS;
    return state === 'processing' || (state === 'limited' && recent);
  }

  /** Confirma lo que las redes aceptaron y todavía no se sabe si salió. */
  async verifyDue() {
    const due = await this.pieces
      .find({
        posts: {
          $elemMatch: {
            status: 'published',
            $or: [
              { 'verification.state': 'processing' },
              {
                'verification.state': 'limited',
                publishedAt: { $gt: new Date(Date.now() - VERIFY_FOR_MS) },
              },
            ],
          },
        },
      })
      .select('_id')
      .lean()
      .exec();
    for (const p of due) await this.verifyPiece(String(p._id), true);
  }

  /** `onlyPending`: solo lo que sigue por confirmar (el cron). */
  async verifyPiece(id: string, onlyPending = false) {
    const p = (await this.find(id)).toObject();
    const cfg = await this.getConfig();
    for (const post of p.posts) {
      if (post.status !== 'published') continue;
      if (onlyPending && !this.toConfirm(post)) continue;
      await this.verifyOne(p, post, cfg);
    }
    return (await this.find(id)).toObject();
  }

  private async verifyOne(
    piece: ContentPiece,
    post: ContentPost,
    cfg: ContentConfig,
  ) {
    const ch = post.channel;
    const before = post.verification?.state;
    const checkedAt = new Date();
    let r: VerifyResult;
    try {
      if (ch === 'blog') r = await verifyBlog(post.url ?? '', piece.title);
      else if (!post.externalId)
        r = { state: 'unverifiable', detail: 'La red no devolvió el id' };
      else {
        const acc = this.channel(cfg, ch);
        r = await verifyPost(
          ch,
          post.externalId,
          acc,
          this.secretOf(acc),
          this.saveSecret(ch),
        );
      }
    } catch (e) {
      // Una caída de la red no borra lo que ya se sabía.
      if (!(e instanceof AuthError) && before && before !== 'processing')
        return;
      r = {
        state: e instanceof AuthError ? 'unverifiable' : 'processing',
        detail: errMsg(e),
      };
    }
    // No poder comprobar ahora (caída, token vencido) no desmiente lo confirmado.
    if (
      before === 'verified' &&
      (r.state === 'processing' || r.state === 'unverifiable')
    )
      return;
    if (r.state === 'rejected') {
      const saved = await this.setVerified(piece._id, post, {
        status: 'failed',
        error: r.detail,
        verification: undefined,
      });
      if (!saved) return;
      await this.notify(
        `${ch} rechazó la publicación (${piece.day})`,
        `<p>${esc(r.detail)}</p><p>Corrige la causa y pulsa «Reintentar» en <a href="${this.seo.siteUrl}/admin/contenido">el panel</a>.</p>`,
      );
      return;
    }
    const since = new Date(post.publishedAt ?? 0).getTime();
    const expired =
      r.state === 'processing' && checkedAt.getTime() - since > VERIFY_FOR_MS;
    const saved = await this.setVerified(piece._id, post, {
      ...(r.url ? { url: r.url } : {}),
      verification: {
        state: expired ? 'unverifiable' : r.state,
        detail: expired ? `Sin confirmar tras 24 horas: ${r.detail}` : r.detail,
        checkedAt,
      },
    });
    if (saved && expired && before === 'processing')
      await this.notify(
        `No se pudo confirmar la publicación en ${ch} (${piece.day})`,
        `<p>${esc(r.detail)}</p><p>Ábrela y revisa si salió: <a href="${this.seo.siteUrl}/admin/contenido">panel</a>.</p>`,
      );
  }

  // ------------------------------------------------------------ métricas

  async refreshMetrics() {
    const cfg = await this.getConfig();
    const since = addDays(limaDay(), -14);
    const list = await this.pieces
      .find({ day: { $gte: since }, 'posts.status': 'published' })
      .exec();
    for (const piece of list) {
      const signups = await this.signupsBySource(`maya-auto-${piece.day}`);
      for (const post of piece.posts) {
        if (post.status !== 'published') continue;
        let m: PostMetrics | null = null;
        if (post.channel !== 'blog' && post.externalId) {
          const acc = this.channel(cfg, post.channel);
          try {
            m = await fetchMetrics(
              post.channel,
              post.externalId,
              acc,
              this.secretOf(acc),
            );
          } catch (e) {
            this.logger.warn(
              `[contenido] métricas ${post.channel}: ${errMsg(e)}`,
            );
          }
        }
        await this.setPost(piece._id, post.channel, {
          metrics: {
            ...(post.metrics ?? {}),
            ...(m ?? {}),
            signups: signups[post.channel] ?? 0,
          },
          metricsAt: new Date(),
        });
      }
    }
  }

  /** Empresas registradas por red con la campaña de la pieza (UTM del primer toque). */
  async signupsBySource(campaign: string): Promise<Record<string, number>> {
    const rows = await this.tenants
      .aggregate<{
        _id: string;
        n: number;
      }>([
        { $match: { 'acquisition.utmCampaign': campaign } },
        { $group: { _id: '$acquisition.utmSource', n: { $sum: 1 } } },
      ])
      .exec();
    return Object.fromEntries(rows.map((r) => [r._id, r.n]));
  }

  /** Ranking de pilares de las últimas 4 semanas (lo usa el plan). */
  async ranking() {
    const since = addDays(limaDay(), -28);
    const list = await this.pieces
      .find({
        day: { $gte: since },
        pillar: { $exists: true },
        'posts.status': 'published',
      })
      .select('pillar posts')
      .lean()
      .exec();
    const by = new Map<
      string,
      { pieces: number; score: number; signups: number }
    >();
    for (const p of list) {
      const r = by.get(p.pillar!) ?? { pieces: 0, score: 0, signups: 0 };
      r.pieces++;
      for (const post of p.posts) {
        r.score += engagement(post.metrics);
        r.signups += post.metrics?.signups ?? 0;
      }
      by.set(p.pillar!, r);
    }
    return [...by.entries()]
      .map(([pillar, r]) => ({
        pillar,
        pieces: r.pieces,
        score: r.score / r.pieces,
        signups: r.signups,
      }))
      .sort((a, b) => b.score - a.score);
  }
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const limaTime = (d: Date) =>
  new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(d));
