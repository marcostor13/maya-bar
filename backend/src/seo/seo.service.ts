import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Cron } from '@nestjs/schedule';
import { Model } from 'mongoose';
import { MailService } from '../mail/mail.service';
import { SecretBox } from '../shared/secret-box';
import { DEFAULT_SALES_EMAIL } from '../billing/emails/billing-notices.service';
import {
  analyzeAnswer,
  analyzePage,
  diffAlerts,
  geoFailure,
  parseSitemap,
  pickQuestions,
  robotsBlocksAi,
} from './seo-analysis';
import { GeoClient } from './geo.client';
import { GEO_QUESTIONS } from './geo-questions';
import { domainOf, GscClient, parseServiceAccount } from './gsc.client';
import {
  SeoConfig,
  SeoRun,
  type GeoAnswer,
  type SeoPart,
  type TechIssue,
} from './seo.schemas';

/** Clave pública de IndexNow (la misma de `frontend/scripts/indexnow.mjs`). */
export const INDEXNOW_KEY = '89d3bef2f317ec2509ea6d827a9a2e58';
const MANUAL_COOLDOWN_MS = 10 * 60_000;
const FETCH_TIMEOUT_MS = 20_000;
/** Una corrida en `running` más vieja que esto quedó colgada (proceso caído). */
const STALE_RUN_MS = 45 * 60_000;
/** Tiempo máximo de cada parte (R8): lo que no termine se registra como fallo. */
const PART_TIMEOUT_MS: Record<SeoPart, number> = {
  technical: 10 * 60_000,
  indexnow: 60_000,
  geo: 20 * 60_000,
  gsc: 2 * 60_000,
};
/** El GEO deja de hacer preguntas nuevas pasado este tiempo. */
const GEO_BUDGET_MS = 15 * 60_000;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () =>
        reject(
          new Error(
            `Superó el tiempo máximo (${Math.round(ms / 60_000) || 1} min)`,
          ),
        ),
      ms,
    );
  });
  return Promise.race([p, limit]).finally(() => clearTimeout(timer));
}

export interface SeoConfigInput {
  notifyEmail?: string;
  questionsPerDay?: number;
  gscProperty?: string;
  /** JSON de la cuenta de servicio; `''` la borra. */
  gscCredentials?: string;
}

/** Día de hoy en Lima (AAAA-MM-DD). */
export const limaDay = (d = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(d);

const errMsg = (e: unknown) =>
  (e instanceof Error ? e.message : String(e)).slice(0, 300);

/**
 * Monitoreo diario de SEO y GEO (HU103): chequeo técnico del sitio, IndexNow,
 * panel GEO en ChatGPT y Claude, y Search Console. Una corrida por día; avisa
 * por correo cuando algo cambia.
 */
@Injectable()
export class SeoService {
  private readonly logger = new Logger(SeoService.name);
  private readonly box: SecretBox;

  constructor(
    @InjectModel(SeoRun.name) private runs: Model<SeoRun>,
    @InjectModel(SeoConfig.name) private configs: Model<SeoConfig>,
    private readonly geo: GeoClient,
    private readonly gsc: GscClient,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {
    this.box = new SecretBox(
      config.get<string>('EMAIL_ENCRYPTION_KEY') ||
        config.getOrThrow<string>('JWT_SECRET'),
    );
  }

  get siteUrl(): string {
    return (
      this.config.get<string>('SEO_SITE_URL') || 'https://mayacrm.site'
    ).replace(/\/$/, '');
  }

  /** El cron solo corre en producción (o con `SEO_MONITOR_ENABLED=true`). */
  cronEnabled(): boolean {
    const flag = this.config.get<string>('SEO_MONITOR_ENABLED');
    if (flag) return flag === 'true';
    return this.config.get<string>('NODE_ENV') === 'production';
  }

  @Cron('0 7 * * *', { timeZone: 'America/Lima' })
  async daily() {
    if (!this.cronEnabled()) return;
    try {
      await this.run('cron');
    } catch (e) {
      this.logger.error(`[seo] corrida diaria: ${errMsg(e)}`);
    }
  }

  async getConfig(): Promise<SeoConfig> {
    return this.configs
      .findOneAndUpdate(
        { key: 'main' },
        { $setOnInsert: { key: 'main' } },
        { upsert: true, returnDocument: 'after' },
      )
      .exec();
  }

  /** Configuración para el panel: la credencial nunca sale (R9). */
  async publicConfig() {
    const c = await this.getConfig();
    return {
      notifyEmail: c.notifyEmail ?? '',
      defaultNotifyEmail: this.defaultEmail(),
      questionsPerDay: c.questionsPerDay,
      gscProperty: c.gscProperty,
      gscConfigured: !!c.gscCredentials,
      geoProviders: this.geo.providers(),
      cronEnabled: this.cronEnabled(),
    };
  }

  async updateConfig(i: SeoConfigInput) {
    const $set: Record<string, unknown> = {};
    const $unset: Record<string, 1> = {};
    if (i.notifyEmail !== undefined)
      if (i.notifyEmail.trim()) $set.notifyEmail = i.notifyEmail.trim();
      else $unset.notifyEmail = 1;
    if (i.questionsPerDay !== undefined)
      $set.questionsPerDay = i.questionsPerDay;
    if (i.gscProperty !== undefined) $set.gscProperty = i.gscProperty.trim();
    if (i.gscCredentials !== undefined)
      if (i.gscCredentials.trim()) {
        try {
          parseServiceAccount(i.gscCredentials);
        } catch (e) {
          throw new BadRequestException(errMsg(e));
        }
        $set.gscCredentials = this.box.encrypt(i.gscCredentials.trim());
      } else $unset.gscCredentials = 1;
    await this.getConfig();
    await this.configs
      .updateOne(
        { key: 'main' },
        {
          ...(Object.keys($set).length ? { $set } : {}),
          ...(Object.keys($unset).length ? { $unset } : {}),
        },
      )
      .exec();
    return this.publicConfig();
  }

  listRuns(limit = 30) {
    return this.runs
      .find()
      .sort({ date: -1 })
      .limit(Math.min(Math.max(limit, 1), 90))
      .select('-technical.lastmods')
      .lean()
      .exec();
  }

  defaultEmail() {
    return this.config.get<string>('SALES_NOTIFY_EMAIL') || DEFAULT_SALES_EMAIL;
  }

  /** Corrida manual desde el panel (R7): reemplaza la de hoy, una cada 10 min. */
  async runManual() {
    const cfg = await this.getConfig();
    const last = cfg.lastManualRunAt?.getTime() ?? 0;
    if (Date.now() - last < MANUAL_COOLDOWN_MS)
      throw new HttpException(
        'Espera unos minutos antes de volver a correrlo',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    await this.configs
      .updateOne({ key: 'main' }, { $set: { lastManualRunAt: new Date() } })
      .exec();
    return this.run('manual', true);
  }

  /**
   * Una corrida (R1): reclama el día con un upsert atómico; si ya existe y no
   * es forzada, devuelve la existente sin repetir nada.
   */
  async run(trigger: 'cron' | 'manual', force = false): Promise<SeoRun> {
    const date = limaDay();
    const prior = await this.runs
      .findOneAndUpdate(
        { date },
        {
          $setOnInsert: {
            date,
            status: 'running',
            trigger,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        },
        // Sin timestamps: reclamar no debe tocar `updatedAt`, que dice si la
        // corrida en curso sigue viva.
        { upsert: true, returnDocument: 'before', timestamps: false },
      )
      .exec();
    if (prior) {
      const stale =
        prior.status === 'running' &&
        Date.now() - (prior.get('updatedAt') as Date).getTime() > STALE_RUN_MS;
      // Corriendo de verdad, o ya hecha y sin forzar: no se repite.
      if (prior.status === 'running' ? !stale : !force) return prior;
      // Retoma una corrida colgada o rehace la de hoy; el filtro evita que dos
      // procesos la tomen a la vez.
      const taken = await this.runs
        .updateOne(
          prior.status === 'running'
            ? {
                date,
                status: 'running',
                updatedAt: prior.get('updatedAt') as Date,
              }
            : { date, status: 'done' },
          {
            $set: {
              status: 'running',
              trigger,
              geo: [],
              failures: {},
              alerts: [],
            },
            $unset: {
              technical: 1,
              indexnow: 1,
              gsc: 1,
              finishedAt: 1,
              emailedAt: 1,
            },
          },
        )
        .exec();
      if (!taken.modifiedCount) return prior;
    }
    const previous = await this.runs
      .find({ date: { $lt: date }, status: 'done' })
      .sort({ date: -1 })
      .limit(30)
      .lean()
      .exec();
    const cfg = await this.getConfig();
    const failures: Partial<Record<SeoPart, string>> = {};
    const part = async <T>(name: SeoPart, fn: () => Promise<T>) => {
      try {
        return await withTimeout(fn(), PART_TIMEOUT_MS[name]);
      } catch (e) {
        failures[name] = errMsg(e);
        this.logger.warn(`[seo] ${name}: ${failures[name]}`);
        return undefined;
      }
    };

    const technical = await part('technical', () => this.technical());
    const prevLastmods = previous.find((r) => r.technical?.lastmods)?.technical
      ?.lastmods;
    const indexnow = technical
      ? await part('indexnow', () =>
          this.indexNow(technical.lastmods, prevLastmods),
        )
      : undefined;
    const geo = (await part('geo', () => this.geoPanel(cfg))) ?? [];
    const geoDown = geoFailure(geo);
    if (geoDown && !failures.geo) {
      failures.geo = geoDown;
      this.logger.warn(`[seo] geo: ${geoDown}`);
    }
    const gsc = await part('gsc', () => this.gscSummary(cfg));

    const cur = { technical, geo, gsc, failures };
    const alerts = diffAlerts(cur, previous);
    const doc = await this.runs
      .findOneAndUpdate(
        { date },
        {
          $set: {
            status: 'done',
            ...(technical ? { technical } : {}),
            ...(indexnow ? { indexnow } : {}),
            ...(gsc ? { gsc } : {}),
            geo,
            failures,
            alerts,
            finishedAt: new Date(),
          },
        },
        { returnDocument: 'after' },
      )
      .exec();
    if (alerts.length) await this.notify(date, alerts, cfg);
    return doc!;
  }

  private async get(url: string) {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'MayaCRM-SEO-Monitor/1.0' },
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    return { status: res.status, body: res.ok ? await res.text() : '' };
  }

  /** R2: cada URL del sitemap, robots.txt y llms.txt. */
  async technical() {
    const site = this.siteUrl;
    const sm = await this.get(`${site}/sitemap.xml`);
    if (sm.status !== 200)
      throw new Error(`No se pudo leer el sitemap (HTTP ${sm.status})`);
    const entries = parseSitemap(sm.body);
    const issues: TechIssue[] = [];
    const queue = [...entries];
    const worker = async () => {
      for (let e = queue.shift(); e; e = queue.shift()) {
        try {
          const r = await this.get(e.loc);
          issues.push(...analyzePage(e.loc, r.status, r.body));
        } catch (err) {
          issues.push({ url: e.loc, code: 'status', detail: errMsg(err) });
        }
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    const robots = await this.get(`${site}/robots.txt`);
    if (robots.status !== 200)
      issues.push({
        url: `${site}/robots.txt`,
        code: 'status',
        detail: `HTTP ${robots.status}`,
      });
    else
      for (const bot of robotsBlocksAi(robots.body))
        issues.push({
          url: `${site}/robots.txt`,
          code: `blocks-${bot}`,
          detail: `robots.txt bloquea a ${bot}`,
        });
    const llms = await this.get(`${site}/llms.txt`);
    if (llms.status !== 200)
      issues.push({
        url: `${site}/llms.txt`,
        code: 'status',
        detail: `HTTP ${llms.status}`,
      });
    issues.sort((a, b) => a.url.localeCompare(b.url));
    return {
      checked: entries.length,
      issues,
      lastmods: Object.fromEntries(
        entries.map((e) => [e.loc, e.lastmod ?? '']),
      ),
    };
  }

  /** R3: solo las URL nuevas o con `lastmod` distinto a la corrida anterior. */
  async indexNow(cur: Record<string, string>, prev?: Record<string, string>) {
    const urls = Object.keys(cur).filter((u) => !prev || prev[u] !== cur[u]);
    return this.pingIndexNow(urls);
  }

  /** Envía URL a IndexNow (también lo usan las guías publicadas, HU104). */
  async pingIndexNow(urls: string[]) {
    if (!urls.length) return { sent: [] };
    const host = new URL(this.siteUrl).host;
    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host,
        key: INDEXNOW_KEY,
        keyLocation: `${this.siteUrl}/${INDEXNOW_KEY}.txt`,
        urlList: urls,
      }),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (res.status >= 400) throw new Error(`IndexNow HTTP ${res.status}`);
    return { sent: urls, status: res.status };
  }

  /** R4: las preguntas del día a cada proveedor con clave. */
  async geoPanel(cfg: SeoConfig): Promise<GeoAnswer[]> {
    const providers = this.geo.providers();
    if (!providers.length) return [];
    const cursor = cfg.geoCursor ?? 0;
    const { questions } = pickQuestions(cursor, cfg.questionsPerDay ?? 6);
    const deadline = Date.now() + GEO_BUDGET_MS;
    const answers: GeoAnswer[] = [];
    let asked = 0;
    for (const q of questions) {
      // Sin tiempo para más: las que faltan quedan para mañana (R8).
      if (Date.now() > deadline) break;
      asked++;
      await Promise.all(
        providers.map(async (provider) => {
          try {
            const r = await this.geo.ask(provider, q.q);
            answers.push({
              questionId: q.id,
              question: q.q,
              provider,
              model: r.model,
              ...analyzeAnswer(r.text, r.sources),
              sources: r.sources.slice(0, 15),
              excerpt: r.text.slice(0, 700),
            });
          } catch (e) {
            answers.push({
              questionId: q.id,
              question: q.q,
              provider,
              model: '',
              mentioned: false,
              cited: false,
              competitors: [],
              sources: [],
              excerpt: '',
              error: errMsg(e),
            });
          }
        }),
      );
    }
    await this.configs
      .updateOne(
        { key: 'main' },
        { $set: { geoCursor: (cursor + asked) % GEO_QUESTIONS.length } },
      )
      .exec();
    const order = (a: GeoAnswer) => `${a.questionId}:${a.provider}`;
    return answers.sort((a, b) => order(a).localeCompare(order(b)));
  }

  /** Cuenta de servicio guardada y dominio de la propiedad, o 400 claro. */
  private async verificationTarget() {
    const cfg = await this.getConfig();
    if (!cfg.gscCredentials)
      throw new BadRequestException(
        'Primero pega el JSON de la cuenta de servicio',
      );
    try {
      return {
        sa: parseServiceAccount(this.box.decrypt(cfg.gscCredentials)),
        domain: domainOf(cfg.gscProperty),
      };
    } catch (e) {
      throw new BadRequestException(errMsg(e));
    }
  }

  /** Registro TXT que verifica a la cuenta de servicio como propietaria. */
  async gscVerificationToken() {
    const { sa, domain } = await this.verificationTarget();
    try {
      const token = await this.gsc.verificationToken(sa, domain);
      return { domain, type: 'TXT', host: '@', value: token };
    } catch (e) {
      throw new BadRequestException(errMsg(e));
    }
  }

  /** Comprueba el TXT; con éxito el monitor ya puede leer Search Console. */
  async gscVerify() {
    const { sa, domain } = await this.verificationTarget();
    try {
      await this.gsc.verifyDomain(sa, domain);
    } catch (e) {
      throw new BadRequestException(errMsg(e));
    }
    this.logger.log(
      `Search Console: ${sa.client_email} verificada como propietaria de ${domain}`,
    );
    return { verified: true, domain, account: sa.client_email };
  }

  /** R5: Search Console, si hay cuenta de servicio. */
  async gscSummary(cfg: SeoConfig) {
    if (!cfg.gscCredentials) return { configured: false as const };
    const sa = parseServiceAccount(this.box.decrypt(cfg.gscCredentials));
    return this.gsc.summary(sa, cfg.gscProperty);
  }

  private async notify(date: string, alerts: string[], cfg: SeoConfig) {
    const to = cfg.notifyEmail || this.defaultEmail();
    const esc = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    try {
      await this.mail.sendHtml({
        to,
        subject: `SEO/GEO de Maya CRM: ${alerts.length} cambio${alerts.length === 1 ? '' : 's'} (${date})`,
        html: `<p>Resultado del monitoreo del ${date}:</p><ul>${alerts
          .map((a) => `<li>${esc(a)}</li>`)
          .join(
            '',
          )}</ul><p><a href="${this.siteUrl}/admin/seo">Ver el panel SEO/GEO</a></p>`,
        text: `Monitoreo SEO/GEO del ${date}:\n${alerts.map((a) => `- ${a}`).join('\n')}\n\n${this.siteUrl}/admin/seo`,
      });
      await this.runs
        .updateOne({ date }, { $set: { emailedAt: new Date() } })
        .exec();
    } catch (e) {
      this.logger.warn(`[seo] no se pudo enviar el aviso: ${errMsg(e)}`);
    }
  }
}
