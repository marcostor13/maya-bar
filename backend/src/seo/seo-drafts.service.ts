import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Cron } from '@nestjs/schedule';
import { Model, Types } from 'mongoose';
import { MailService } from '../mail/mail.service';
import {
  PLANS,
  RETIRED_PLAN_IDS,
  SOLD_PLAN_IDS,
} from '../billing/plans.catalog';
import { SETUP_PACKAGES } from '../billing/setup.catalog';
import { GUIDE_FIXES } from './guide-fixes';
import { GuideWriter, type GuideBrief } from './guide-writer';
import { parseSitemap } from './seo-analysis';
import { SeoConfig, SeoDraft, SeoRun, type GuidePage } from './seo.schemas';
import { SeoService, limaDay } from './seo.service';

const MANUAL_COOLDOWN_MS = 10 * 60_000;
const SLUG_RE = /^guias\/[a-z0-9]+(?:-[a-z0-9]+)*$/;

const clean = (s: unknown, max = 4000) =>
  (typeof s === 'string' ? s : typeof s === 'number' ? String(s) : '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

/** `"Cómo elegir…"` → `como-elegir`. */
export function slugify(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/^guias\//, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/, '');
}

/** Normaliza la guía (lo que venga de la IA o del editor). */
export function normalizePage(p: Partial<GuidePage>): GuidePage {
  const list = (v: unknown, max = 600) =>
    (Array.isArray(v) ? v : []).map((x) => clean(x, max)).filter(Boolean);
  return {
    title: clean(p.title, 120),
    description: clean(p.description, 300),
    h1: clean(p.h1, 200),
    answer: clean(p.answer, 1200),
    sections: (Array.isArray(p.sections) ? p.sections : [])
      .map((s) => ({
        h2: clean(s?.h2, 200),
        paragraphs: list(s?.paragraphs, 3000),
        items: list(s?.items),
        steps: list(s?.steps),
      }))
      .filter((s) => s.h2),
    faqs: (Array.isArray(p.faqs) ? p.faqs : [])
      .map((f) => ({ q: clean(f?.q, 300), a: clean(f?.a, 1200) }))
      .filter((f) => f.q && f.a),
    related: list(p.related, 200).map((r) => r.replace(/^\/+/, '')),
  };
}

/** «plan Inicia», «Crece cuesta S/…» o «S/ 99 + IGV»: planes que ya no se venden. */
const RETIRED_RE = (() => {
  const names = RETIRED_PLAN_IDS.map((id) => PLANS[id].name).join('|');
  const prices = RETIRED_PLAN_IDS.map((id) => PLANS[id].monthly!.PEN).join('|');
  return new RegExp(
    `\\b[Pp]lan (?:${names})\\b|\\b(?:${names})\\b[^.;"]{0,15}S/|S/ ?(?:${prices}) \\+ IGV`,
  );
})();

/** Aplica los pares [publicado, nuevo] de `GUIDE_FIXES`; lo vacío se quita. */
export function fixPage(page: GuidePage, pairs: [string, string][]): GuidePage {
  const m = new Map(pairs);
  const t = (s: string) => m.get(s) ?? s;
  return normalizePage({
    ...page,
    answer: t(page.answer),
    sections: page.sections.map((s) => ({
      ...s,
      paragraphs: s.paragraphs.map(t),
      items: s.items.map(t),
    })),
    faqs: page.faqs.map((f) => ({ ...f, a: t(f.a) })),
  });
}

/** Lo que impide publicar (R4 de HU104). Vacío = se puede publicar. */
export function publishProblems(slug: string, p: GuidePage): string[] {
  const out: string[] = [];
  if (!SLUG_RE.test(slug))
    out.push('La ruta debe ser guias/<palabras-con-guiones>');
  if (!p.title || p.title.length > 70)
    out.push('El título debe tener entre 1 y 70 caracteres');
  if (p.description.length < 50 || p.description.length > 170)
    out.push('La descripción debe tener entre 50 y 170 caracteres');
  if (!p.h1 || !p.answer) out.push('Faltan el H1 o la respuesta corta');
  if (p.sections.length < 2) out.push('La guía necesita al menos 2 secciones');
  const text = JSON.stringify(p);
  // La IA también escribe «[VERIFICAR tarifa vigente…]»: cuenta cualquier variante.
  if (/\[VERIFICAR/i.test(text))
    out.push('Quedan datos marcados con [VERIFICAR]');
  const old = text.match(RETIRED_RE);
  if (old) out.push(`Cita un plan o precio retirado: «${old[0]}»`);
  return out;
}

/** Datos del producto que la guía puede usar (del catálogo, nunca inventados). */
export function productFacts(): string {
  const plans = [...SOLD_PLAN_IDS, 'empresa' as const].map((id) => {
    const p = PLANS[id];
    const price = p.monthly
      ? `S/ ${p.monthly.PEN} + IGV al mes (US$${p.monthly.USD})`
      : 'precio a medida';
    const l = p.limits;
    return `- ${p.name}: ${price}. Límites: ${JSON.stringify(l)}`;
  });
  const setups = Object.values(SETUP_PACKAGES).map(
    (s) =>
      `- ${s.name}: S/ ${s.price.PEN} + IGV (US$${s.price.USD}), pago único.`,
  );
  return [
    'Planes (sin permanencia; anual: pagas 10 meses y recibes 12; trimestral: 5 % menos):',
    ...plans,
    'Recepción IA NO incluye campañas masivas de WhatsApp, recuperación de clientes, varias sedes ni roles a medida: son del plan Clínica, que sirve para cualquier rubro.',
    'Implementación obligatoria en toda cuenta nueva (en mensual, hoy se paga solo la implementación y el plan desde el mes siguiente):',
    ...setups,
    'No hay prueba gratis: hay una demo para mirar en https://mayacrm.site/demo y una demo guiada de 30 minutos.',
    'Pagos por Mercado Pago (tarjeta o Yape), con boleta o factura electrónica peruana.',
    'WhatsApp con la API oficial de Meta (Cloud API); Meta cobra aparte sus mensajes, sin recargo de Maya.',
  ].join('\n');
}

/** Guías semanales en borrador y su publicación sin deploy (HU104). */
@Injectable()
export class SeoDraftsService implements OnModuleInit {
  private readonly logger = new Logger(SeoDraftsService.name);

  constructor(
    @InjectModel(SeoDraft.name) private drafts: Model<SeoDraft>,
    @InjectModel(SeoRun.name) private runs: Model<SeoRun>,
    @InjectModel(SeoConfig.name) private configs: Model<SeoConfig>,
    private readonly seo: SeoService,
    private readonly writer: GuideWriter,
    private readonly mail: MailService,
  ) {}

  async onModuleInit() {
    try {
      await this.fixPublished();
    } catch (e) {
      this.logger.error(`[seo] Corregir guías: ${(e as Error).message}`);
    }
  }

  /** HU153: precios retirados y notas internas en guías ya publicadas. */
  async fixPublished() {
    let fixed = 0;
    for (const [slug, pairs] of Object.entries(GUIDE_FIXES)) {
      const d = await this.drafts.findOne({ slug }).exec();
      if (!d) continue;
      const next = fixPage(d.page, pairs);
      if (JSON.stringify(next) === JSON.stringify(normalizePage(d.page)))
        continue;
      d.page = next;
      d.markModified('page');
      await d.save();
      fixed++;
    }
    if (fixed) this.logger.log(`[seo] ${fixed} guías con precios al día`);
    return fixed;
  }

  /** Lunes 8:00 (Lima): un borrador por semana. */
  @Cron('0 8 * * 1', { timeZone: 'America/Lima' })
  async weekly() {
    if (!this.seo.cronEnabled()) return;
    const recent = await this.drafts
      .exists({ createdAt: { $gte: new Date(Date.now() - 6 * 86_400_000) } })
      .exec();
    if (recent) return;
    try {
      await this.generate();
    } catch (e) {
      const msg = (e as Error).message;
      this.logger.error(`[seo] guía semanal: ${msg}`);
      const cfg = await this.seo.getConfig();
      await this.mail
        .sendHtml({
          to: cfg.notifyEmail || this.seo.defaultEmail(),
          subject: 'No se pudo redactar la guía de esta semana',
          html: `<p>La redacción automática falló: ${msg.replace(/</g, '&lt;')}</p><p>Puedes reintentarla en <a href="${this.seo.siteUrl}/admin/seo">el panel SEO</a>.</p>`,
        })
        .catch(() => undefined);
    }
  }

  async generateManual() {
    const cfg = await this.seo.getConfig();
    const last = cfg.lastDraftAt?.getTime() ?? 0;
    if (Date.now() - last < MANUAL_COOLDOWN_MS)
      throw new HttpException(
        'Espera unos minutos antes de pedir otro borrador',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    await this.configs
      .updateOne({ key: 'main' }, { $set: { lastDraftAt: new Date() } })
      .exec();
    try {
      return await this.generate();
    } catch (e) {
      // Si falló, se puede reintentar enseguida.
      await this.configs
        .updateOne({ key: 'main' }, { $unset: { lastDraftAt: 1 } })
        .exec();
      throw e;
    }
  }

  async existingPaths(): Promise<string[]> {
    const site = this.seo.siteUrl;
    const res = await fetch(`${site}/sitemap.xml`, {
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok)
      throw new Error(`No se pudo leer el sitemap (HTTP ${res.status})`);
    return parseSitemap(await res.text())
      .map((e) => e.loc.replace(site, '').replace(/^\/+/, ''))
      .filter(Boolean);
  }

  /** Consultas de la última corrida con Search Console. */
  async recentQueries(): Promise<string[]> {
    const lastGsc = await this.runs
      .findOne({ 'gsc.queries.0': { $exists: true } })
      .sort({ date: -1 })
      .lean()
      .exec();
    return lastGsc?.gsc && 'queries' in lastGsc.gsc
      ? lastGsc.gsc.queries.map(
          (q) =>
            `${q.key} (${q.impressions} impresiones, posición ${q.position})`,
        )
      : [];
  }

  async generate(
    opts: { topic?: GuideBrief['topic']; notify?: boolean } = {},
  ): Promise<SeoDraft> {
    if (!this.writer.configured())
      throw new BadRequestException(
        'Falta CLAUDE_API_KEY para redactar la guía',
      );
    const existing = await this.existingPaths();
    const drafts = await this.drafts
      .find()
      .select('slug keyword status')
      .lean()
      .exec();
    const queries = await this.recentQueries();
    const g = await this.writer.write({
      facts: productFacts(),
      existing: existing.map((p) => `/${p}`),
      queries,
      previous: drafts.map(
        (d) => `${d.slug} — ${d.keyword ?? ''} (${d.status})`,
      ),
      topic: opts.topic,
    });
    const taken = new Set([...existing, ...drafts.map((d) => d.slug)]);
    let slug = `guias/${slugify(g.slug || g.title) || 'guia'}`;
    for (let i = 2; taken.has(slug); i++)
      slug = `guias/${slugify(g.slug || g.title)}-${i}`;
    const page = normalizePage(g);
    page.related = page.related.filter((r) => existing.includes(r)).slice(0, 4);
    const draft = await this.drafts.create({
      slug,
      status: 'draft',
      keyword: clean(g.keyword, 200),
      reason: clean(g.reason, 500),
      page,
      aiModel: g.model,
    });
    if (opts.notify !== false) await this.notify(draft);
    return draft;
  }

  private async notify(d: SeoDraft) {
    const cfg = await this.seo.getConfig();
    const to = cfg.notifyEmail || this.seo.defaultEmail();
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    try {
      await this.mail.sendHtml({
        to,
        subject: `Nueva guía en borrador: ${d.page.title}`,
        html: `<p>La guía de esta semana está lista para revisar:</p><p><strong>${esc(d.page.title)}</strong><br>${esc(d.reason ?? '')}</p><p><a href="${this.seo.siteUrl}/admin/seo">Revisarla y publicarla</a></p>`,
      });
    } catch (e) {
      this.logger.warn(`[seo] aviso del borrador: ${(e as Error).message}`);
    }
  }

  list() {
    return this.drafts.find().sort({ createdAt: -1 }).limit(100).lean().exec();
  }

  private async find(id: string) {
    if (!Types.ObjectId.isValid(id))
      throw new NotFoundException('Borrador no encontrado');
    const d = await this.drafts.findById(id).exec();
    if (!d) throw new NotFoundException('Borrador no encontrado');
    return d;
  }

  async update(id: string, body: { slug?: string; page?: Partial<GuidePage> }) {
    const d = await this.find(id);
    if (d.status === 'rejected')
      throw new BadRequestException('El borrador fue descartado');
    if (body.slug !== undefined) {
      if (d.status === 'published')
        throw new BadRequestException(
          'No se cambia la ruta de una guía publicada',
        );
      const slug = `guias/${slugify(body.slug)}`;
      if (!SLUG_RE.test(slug)) throw new BadRequestException('Ruta no válida');
      if (
        slug !== d.slug &&
        (await this.drafts.exists({ slug, _id: { $ne: d._id } }).exec())
      )
        throw new BadRequestException('Ya hay una guía con esa ruta');
      d.slug = slug;
    }
    if (body.page) d.page = normalizePage({ ...d.page, ...body.page });
    d.markModified('page');
    await d.save();
    return d.toObject();
  }

  async publish(id: string) {
    const d = await this.find(id);
    if (d.status === 'rejected')
      throw new BadRequestException('El borrador fue descartado');
    const problems = publishProblems(d.slug, d.page);
    if (problems.length) throw new BadRequestException(problems.join('. '));
    // Sin sitemap no se puede comprobar que la ruta esté libre: no se publica.
    const existing = await this.existingPaths().catch(() => {
      throw new BadRequestException(
        'No se pudo leer el sitemap para comprobar la ruta; inténtalo en unos minutos',
      );
    });
    if (d.status !== 'published' && existing.includes(d.slug))
      throw new BadRequestException('Esa ruta ya existe en el sitio');
    d.status = 'published';
    d.publishedAt ??= new Date();
    await d.save();
    try {
      await this.seo.pingIndexNow([`${this.seo.siteUrl}/${d.slug}`]);
    } catch (e) {
      this.logger.warn(`[seo] IndexNow de la guía: ${(e as Error).message}`);
    }
    return d.toObject();
  }

  async setStatus(id: string, status: 'draft' | 'rejected') {
    const d = await this.find(id);
    d.status = status;
    await d.save();
    return d.toObject();
  }

  /** Guías publicadas, con la forma de `ContentPage` del frontend. */
  async published() {
    const list = await this.drafts
      .find({ status: 'published' })
      .sort({ publishedAt: -1 })
      .lean()
      .exec();
    return list.map((d) => this.toContent(d));
  }

  async publishedBySlug(slug: string) {
    const d = await this.drafts
      .findOne({ slug: `guias/${slug}`, status: 'published' })
      .lean()
      .exec();
    if (!d) throw new NotFoundException('Guía no encontrada');
    return this.toContent(d);
  }

  private toContent(
    d: Pick<SeoDraft, 'slug' | 'page' | 'publishedAt' | 'updatedAt'>,
  ) {
    const day = (x?: Date) => (x ? limaDay(x) : limaDay());
    return {
      slug: d.slug,
      kind: 'guia' as const,
      ...d.page,
      published: day(d.publishedAt),
      updated: day(d.updatedAt ?? d.publishedAt),
    };
  }
}
