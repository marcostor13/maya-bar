import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Optional } from '@nestjs/common';
import { AiService, type AiApiKeys } from '../ai/ai.service';
import { CostTracker } from './prospecting-cost';
import {
  type Channel,
  type ContactData,
  detectChannels,
  inPeru,
  instagramUrl,
  matchesChannels,
  whatsappFromLink,
  whatsappFromPhone,
} from './prospecting-channels';
import { geocode, overpassSearch, validOsmTags } from './prospecting-osm';
import { ProspectingSchedulesService } from './prospecting-schedules.service';
import { SettingsService } from '../settings/settings.service';
import { ProspectSearch } from './prospect-search.schema';
import {
  Prospect,
  ProspectPerson,
  ProspectResearch,
  ResearchStep,
} from './prospect.schema';
import {
  PlaceCandidate,
  WebsiteReport,
  domainOf,
  errorText,
  hunterDomainSearch,
  normalizeUrl,
  placeDetails,
  placesTextSearch,
  runPageSpeed,
  scrapeWebsite,
  serperPlaces,
  serperSearch,
  extractSocial,
  extractEmails,
  type SearchResult,
} from './prospecting-sources';

/** Llamadas a la IA: generosas, porque la salida es JSON largo. */
const AI_MAX_TOKENS = 8000;
const AI_TIMEOUT_MS = 4 * 60_000;
/** Candidatos que se puntúan por llamada a la IA. */
const SCORE_CHUNK = 25;
/** Webs que se leen a la vez para sacar los canales de contacto. */
const ENRICH_BATCH = 6;
/** Tope de candidatos por búsqueda: acota las llamadas a la IA. */
const MAX_CANDIDATES = 150;

const CHANNEL_LABEL: Record<string, string> = {
  email: 'correo',
  whatsapp: 'WhatsApp',
  instagram: 'Instagram',
  phone: 'teléfono / contacto directo',
};

type ScoredCandidate = PlaceCandidate & {
  fitScore: number;
  fitReason?: string;
  industry?: string;
};

const matchInstagram = (url?: string) =>
  /instagram\.com/i.test(url ?? '') ? url : undefined;

export interface ProspectingKeys {
  places?: string;
  pageSpeed?: string;
  serper?: string;
  hunter?: string;
  ai: AiApiKeys;
  /** Empresa que paga los créditos de IA (HU43). */
  tenantId?: string;
  /** Contador de costo de la ejecución en curso (HU107). */
  cost?: CostTracker;
}

@Injectable()
export class ProspectingResearchService {
  private readonly logger = new Logger(ProspectingResearchService.name);

  constructor(
    @InjectModel(ProspectSearch.name)
    private searchModel: Model<ProspectSearch>,
    @InjectModel(Prospect.name) private prospectModel: Model<Prospect>,
    private ai: AiService,
    private settings: SettingsService,
    // Opcional para las pruebas unitarias.
    @Optional() private schedules?: ProspectingSchedulesService,
  ) {}

  async keys(tenantId: string): Promise<ProspectingKeys> {
    const cfg = await this.settings.get(tenantId);
    return {
      tenantId,
      places: cfg?.googlePlacesApiKey?.trim() || undefined,
      // PageSpeed también acepta la key de Google Places si tiene la API habilitada.
      pageSpeed: cfg?.pageSpeedApiKey?.trim() || undefined,
      serper: cfg?.serperApiKey?.trim() || undefined,
      hunter: cfg?.hunterApiKey?.trim() || undefined,
      ai: {
        deepseek: cfg?.deepseekApiKey,
        claude: cfg?.claudeApiKey,
        openai: cfg?.openaiApiKey,
        gemini: cfg?.geminiApiKey,
      },
    };
  }

  hasAi(keys: ProspectingKeys): Promise<boolean> {
    return this.ai.hasAnyKey(keys.ai);
  }

  private async askJson<T>(
    keys: ProspectingKeys,
    system: string,
    user: string,
    action: 'text' | 'prospecting' = 'text',
  ): Promise<T> {
    const text = await this.ai.chatMessages(
      [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      {
        apiKeys: keys.ai,
        // Claude si hay key suya; si no, el orden habitual de proveedores.
        prefer: 'claude',
        maxTokens: AI_MAX_TOKENS,
        temperature: 0.3,
        timeoutMs: AI_TIMEOUT_MS,
        onUsage: (u) => keys.cost?.ai(u),
        ...(keys.tenantId
          ? { meter: { tenantId: keys.tenantId, action } }
          : {}),
      },
    );
    return this.ai.parseJson<T>(text);
  }

  // ──────────────────────────────────────────────────────────────────────
  // Fase 1: búsqueda de empresas
  // ──────────────────────────────────────────────────────────────────────

  async runSearch(search: ProspectSearch): Promise<void> {
    const cost = new CostTracker();
    try {
      await this.searchCompanies(search, cost);
    } finally {
      // El costo se guarda termine bien o mal: lo gastado, gastado está (HU107).
      try {
        await this.searchModel
          .updateOne({ _id: search._id }, { $inc: cost.inc('cost') })
          .exec();
      } catch (err) {
        this.logger.warn(
          `No se guardó el costo de la búsqueda ${String(search._id)}: ${errorText(err)}`,
        );
      }
      if (search.scheduleId)
        await this.schedules
          ?.addCost(search.scheduleId, cost.snapshot().totalUsd)
          .catch((err) =>
            this.logger.warn(
              `No se sumó el costo a la programación ${String(search.scheduleId)}: ${errorText(err)}`,
            ),
          );
    }
  }

  /** Suma al prospecto lo gastado en su informe, termine bien o mal (HU107). */
  private async saveProspectCost(
    prospect: Prospect,
    field: 'research.cost' | 'material.cost',
    cost: CostTracker,
  ): Promise<void> {
    try {
      await this.prospectModel
        .updateOne({ _id: prospect._id }, { $inc: cost.inc(field) })
        .exec();
    } catch (err) {
      this.logger.warn(
        `No se guardó el costo del prospecto ${String(prospect._id)}: ${errorText(err)}`,
      );
    }
  }

  /** Consultas de las últimas ejecuciones de la misma programación (HU108). */
  private async usedQueries(search: ProspectSearch): Promise<string[]> {
    if (!search.scheduleId) return [];
    try {
      const previous = await this.searchModel
        .find(
          { scheduleId: search.scheduleId, _id: { $ne: search._id } },
          { queries: 1 },
        )
        .sort({ createdAt: -1 })
        .limit(3)
        .lean()
        .exec();
      return [...new Set(previous.flatMap((p) => p.queries ?? []))].slice(
        0,
        30,
      );
    } catch {
      return [];
    }
  }

  private async searchCompanies(
    search: ProspectSearch,
    cost: CostTracker,
  ): Promise<void> {
    const tenantId = String(search.tenantId);
    const keys: ProspectingKeys = { ...(await this.keys(tenantId)), cost };
    const progress = (text: string) =>
      this.searchModel
        .updateOne({ _id: search._id }, { $set: { progress: text } })
        .exec();
    const wanted = search.channels ?? [];
    if (search.source === 'google_places' && !keys.places)
      throw new Error(
        'Falta la API key de Google Places. Configúrala o elige otra fuente.',
      );
    const used = await this.usedQueries(search);
    // Fuente: la pedida, y si no la mejor disponible; OpenStreetMap es gratis.
    const source: 'google_places' | 'serper' | 'osm' =
      search.source === 'osm'
        ? 'osm'
        : keys.places
          ? 'google_places'
          : keys.serper
            ? 'serper'
            : 'osm';

    await progress('Definiendo el cliente ideal y las búsquedas…');
    const plan = await this.askJson<{
      idealProfile?: string;
      queries?: string[];
      osmTags?: string[];
    }>(
      keys,
      'Eres un estratega de desarrollo de negocio B2B. Respondes solo JSON válido.',
      `Una empresa quiere encontrar clientes potenciales.

SERVICIOS QUE OFRECE:
${search.services}

CLIENTE IDEAL (según la empresa): ${search.idealCustomer || 'no especificado'}
SECTORES A PRIORIZAR: ${search.industries.join(', ') || 'los que mejor encajen'}
ZONA: ${search.location || search.geo?.label || 'no especificada'}
CANALES DE CONTACTO QUE SE BUSCAN: ${wanted.length ? wanted.map((c) => CHANNEL_LABEL[c] ?? c).join(', ') : 'cualquiera'}
INDICACIONES DEL USUARIO (tienen prioridad): ${search.instructions || 'ninguna'}${
        used.length
          ? `\nBÚSQUEDAS YA HECHAS EN EJECUCIONES ANTERIORES (no las repitas: prueba otros tipos de negocio, nichos o subzonas): ${used.join(' | ')}`
          : ''
      }

Devuelve:
{
  "idealProfile": "2-4 frases: qué tipo de negocio necesita estos servicios y qué señales lo delatan",
  "queries": ["6 a 8 búsquedas cortas para Google Maps, tipo '<tipo de negocio> en <zona>'"],
  "osmTags": ["4 a 8 etiquetas de OpenStreetMap clave=valor de esos tipos de negocio, p. ej. amenity=dentist, shop=clothes, office=estate_agent"]
}
Las búsquedas deben ser tipos de negocio concretos que compran estos servicios, siempre con la zona.`,
    );
    const queries = (plan.queries ?? [])
      .map((q) => String(q).trim())
      .filter(Boolean)
      .slice(0, 8);
    // Sin búsquedas de la IA se arman con lo que escribió el usuario.
    if (!queries.length) queries.push(...fallbackQueries(search));
    const osmTags = validOsmTags(plan.osmTags ?? []);
    await this.searchModel
      .updateOne(
        { _id: search._id },
        {
          $set: {
            queries: source === 'osm' && osmTags.length ? osmTags : queries,
            idealProfile: plan.idealProfile ?? '',
          },
        },
      )
      .exec();

    // Zona: la elegida en el mapa o, para OpenStreetMap, la geocodificada.
    // Si OpenStreetMap se pidió a propósito, sus fallos detienen la búsqueda;
    // si se llegó a él por no tener otra fuente, se sigue con la IA.
    const osmRequired = search.source === 'osm';
    let geo = search.geo;
    if (source === 'osm' && !geo) {
      if (!search.location?.trim()) {
        if (osmRequired)
          throw new Error('Indica una zona para buscar en OpenStreetMap');
      } else {
        await progress('Ubicando la zona en el mapa…');
        cost.source('osm');
        const [place] = await geocode(search.location, 1).catch((err) => {
          if (osmRequired) throw err;
          return [];
        });
        if (place)
          geo = {
            lat: place.lat,
            lng: place.lng,
            radiusKm: place.radiusKm,
            label: place.label,
          };
        else if (osmRequired)
          throw new Error(
            `No se encontró la zona «${search.location}». Elígela en el mapa.`,
          );
      }
    }

    // Empresas ya prospectadas en este tenant: no se repiten.
    const known = await this.prospectModel
      .find({ tenantId: search.tenantId }, { placeId: 1, domain: 1, name: 1 })
      .lean()
      .exec();
    const seen = new Set<string>();
    for (const p of known) {
      if (p.placeId) seen.add(`p:${p.placeId}`);
      if (p.domain) seen.add(`d:${p.domain}`);
      seen.add(`n:${p.name.toLowerCase()}`);
    }

    // Con canales pedidos se revisan más empresas: no todas los tienen.
    const target = search.maxResults * (wanted.length ? 3 : 2);
    const candidates: PlaceCandidate[] = [];
    const sources = new Set<string>();
    const add = (list: PlaceCandidate[]) => {
      for (const c of list) {
        if (candidates.length >= MAX_CANDIDATES) break;
        const ids = [
          c.placeId ? `p:${c.placeId}` : '',
          domainOf(c.website) ? `d:${domainOf(c.website)}` : '',
          `n:${c.name.toLowerCase()}`,
        ].filter(Boolean);
        if (ids.some((id) => seen.has(id))) continue;
        ids.forEach((id) => seen.add(id));
        candidates.push(c);
        sources.add(c.source);
      }
    };

    const national = inPeru(search.location || geo?.label, geo);
    const errors: string[] = [];
    if (source === 'osm') {
      if (osmTags.length && geo) {
        await progress(
          `Buscando en OpenStreetMap (${osmTags.length} tipos de negocio)…`,
        );
        cost.source('osm');
        try {
          add(await overpassSearch(osmTags, geo, Math.max(target * 2, 60)));
        } catch (err) {
          if (osmRequired) throw err;
          this.logger.warn(`OpenStreetMap falló: ${errorText(err)}`);
        }
      }
    } else {
      for (const [i, query] of queries.entries()) {
        if (candidates.length >= target) break;
        await progress(
          `Buscando empresas (${i + 1}/${queries.length}): ${query}`,
        );
        try {
          // Solo se cuenta la llamada que respondió: las rechazadas no se cobran.
          if (source === 'google_places') {
            const found = await placesTextSearch(
              query,
              keys.places as string,
              geo,
            );
            cost.source('placesSearch');
            add(found);
          } else {
            const found = await serperPlaces(query, keys.serper as string);
            cost.source('serper');
            add(found);
          }
        } catch (err) {
          errors.push(errorText(err));
          this.logger.warn(`Búsqueda "${query}" falló: ${errorText(err)}`);
        }
      }
    }

    // Sin fuentes (o sin resultados) la IA propone empresas conocidas.
    if (!candidates.length) {
      if (source !== 'osm' && errors.length === queries.length)
        throw new Error(
          `Las fuentes de búsqueda fallaron: ${errors[0] ?? 'sin respuesta'}`,
        );
      // Quien eligió OpenStreetMap no recibe empresas propuestas por la IA.
      if (osmRequired)
        throw new Error(
          'OpenStreetMap no tiene negocios de ese tipo en la zona. Amplía el radio o elige otra fuente.',
        );
      await progress('Pidiendo a la IA empresas candidatas…');
      add(await this.aiCandidates(keys, search, plan.idealProfile ?? ''));
    }

    await progress(
      `Evaluando ${candidates.length} empresas contra tus servicios…`,
    );
    const scored = (await this.scoreCandidates(keys, search, candidates)).sort(
      (a, b) => b.fitScore - a.fitScore,
    );

    // Canales de contacto: lo que trae la fuente más lo que diga su web (HU106).
    await progress('Buscando correo, WhatsApp e Instagram de cada empresa…');
    const top: (ScoredCandidate & ContactData & { channels: Channel[] })[] = [];
    for (
      let i = 0;
      i < scored.length && top.length < search.maxResults;
      i += ENRICH_BATCH
    ) {
      const batch = await Promise.all(
        scored
          .slice(i, i + ENRICH_BATCH)
          .map((c) => this.withContacts(c, cost, national)),
      );
      for (const c of batch)
        if (
          top.length < search.maxResults &&
          matchesChannels(c.channels, wanted)
        )
          top.push(c);
    }

    if (top.length)
      await this.prospectModel.insertMany(
        top.map((c) => ({
          tenantId: search.tenantId,
          searchId: search._id,
          createdBy: search.createdBy,
          name: c.name,
          website: normalizeUrl(c.website),
          domain: domainOf(c.website),
          phone: c.phone,
          email: c.email,
          whatsapp: c.whatsapp,
          instagram: c.instagram,
          channels: c.channels,
          address: c.address,
          industry: c.industry || c.category,
          description: c.description,
          source: c.source,
          placeId: c.placeId,
          rating: c.rating,
          reviewsCount: c.reviewsCount,
          mapsUrl: c.mapsUrl,
          fitScore: c.fitScore,
          fitReason: c.fitReason,
          status: 'new',
          research: { state: 'idle' },
          material: { state: 'idle' },
        })),
      );

    await this.searchModel
      .updateOne(
        { _id: search._id },
        {
          $set: {
            status: 'done',
            // "Buscar más" suma a lo ya encontrado en la misma búsqueda.
            found: await this.prospectModel
              .countDocuments({ searchId: search._id })
              .exec(),
            sources: [...sources],
            progress: '',
            error: top.length
              ? undefined
              : wanted.length
                ? 'No se encontraron empresas nuevas con esos canales de contacto'
                : 'No se encontraron empresas nuevas',
          },
          $unset: { lockedUntil: 1 },
        },
      )
      .exec();
    if (search.scheduleId)
      await this.schedules?.recordSuccess(search.scheduleId, top.length);
  }

  /** Completa correo, WhatsApp e Instagram leyendo la web de la empresa. */
  private async withContacts<T extends PlaceCandidate>(
    c: T,
    cost: CostTracker,
    national = false,
  ): Promise<T & ContactData & { channels: Channel[] }> {
    const contact: ContactData = {
      email: c.email,
      phone: c.phone,
      whatsapp: c.whatsapp ?? whatsappFromPhone(c.phone, national),
      // Si su "web" es un perfil de Instagram, ese es su canal.
      instagram: c.instagram ?? instagramUrl(matchInstagram(c.website)),
    };
    const hasOwnSite = !!domainOf(c.website);
    if (
      hasOwnSite &&
      (!contact.email || !contact.whatsapp || !contact.instagram)
    ) {
      try {
        const site = await scrapeWebsite(c.website as string);
        cost.source('web', site?.pagesVisited?.length || 1);
        const social = site?.social ?? [];
        const phones = site?.phones ?? [];
        contact.email ||= site?.emails?.[0];
        contact.whatsapp ||=
          whatsappFromLink(social.find((x) => x.network === 'whatsapp')?.url) ??
          phones.map((p) => whatsappFromPhone(p, national)).find(Boolean);
        contact.instagram ||= instagramUrl(
          social.find((x) => x.network === 'instagram')?.url,
        );
        contact.phone ||= phones[0];
      } catch (err) {
        this.logger.debug(`Web de ${c.name} no leída: ${errorText(err)}`);
      }
    }
    return { ...c, ...contact, channels: detectChannels(contact) };
  }

  private async aiCandidates(
    keys: ProspectingKeys,
    search: ProspectSearch,
    idealProfile: string,
  ): Promise<PlaceCandidate[]> {
    const res = await this.askJson<{
      companies?: {
        name?: string;
        website?: string;
        industry?: string;
        city?: string;
        description?: string;
      }[];
    }>(
      keys,
      'Eres un investigador de mercado. Solo mencionas empresas reales que conoces con certeza. Respondes solo JSON válido.',
      `Perfil de cliente ideal: ${idealProfile}
Servicios que se le venderían: ${search.services.slice(0, 2000)}
Zona: ${search.location || 'cualquiera'}

Lista hasta ${Math.min(search.maxResults * 2, 40)} empresas REALES de esa zona que encajen. Si no conoces la web con certeza, déjala vacía.
{"companies":[{"name":"","website":"","industry":"","city":"","description":"una frase"}]}`,
    );
    return (res.companies ?? [])
      .filter((c) => c.name)
      .map((c) => ({
        name: String(c.name),
        website: c.website || undefined,
        category: c.industry,
        address: c.city,
        description: c.description,
        source: 'ai' as const,
      }));
  }

  private async scoreCandidates(
    keys: ProspectingKeys,
    search: ProspectSearch,
    candidates: PlaceCandidate[],
  ): Promise<
    (PlaceCandidate & {
      fitScore: number;
      fitReason?: string;
      industry?: string;
    })[]
  > {
    const out: (PlaceCandidate & {
      fitScore: number;
      fitReason?: string;
      industry?: string;
    })[] = [];
    for (let i = 0; i < candidates.length; i += SCORE_CHUNK) {
      const chunk = candidates.slice(i, i + SCORE_CHUNK);
      const list = chunk
        .map(
          (c, j) =>
            `${j}. ${c.name} | ${c.category ?? ''} | ${c.address ?? ''} | web: ${c.website ? 'sí' : 'NO'} | reseñas: ${c.reviewsCount ?? '?'} (${c.rating ?? '?'}★)${c.description ? ` | ${c.description}` : ''}`,
        )
        .join('\n');
      let scores: {
        i?: number;
        score?: number;
        reason?: string;
        industry?: string;
      }[] = [];
      try {
        const res = await this.askJson<{ scores?: typeof scores }>(
          keys,
          'Eres un analista de ventas B2B que califica prospectos. Respondes solo JSON válido.',
          `SERVICIOS QUE VENDEMOS:
${search.services.slice(0, 3000)}

CLIENTE IDEAL: ${search.idealCustomer || 'no especificado'}
INDICACIONES DEL USUARIO (tienen prioridad): ${search.instructions || 'ninguna'}

Califica de 0 a 100 qué tan probable es que cada empresa necesite y pueda pagar estos servicios. Considera señales como no tener web, pocas reseñas, sector, tamaño aparente.
${list}

{"scores":[{"i":0,"score":80,"industry":"sector corto","reason":"una frase concreta de por qué encaja o no"}]}`,
        );
        scores = res.scores ?? [];
      } catch (err) {
        this.logger.warn(`Puntuación de candidatos falló: ${errorText(err)}`);
      }
      chunk.forEach((c, j) => {
        const s = scores.find((x) => Number(x.i) === j);
        out.push({
          ...c,
          fitScore: Math.max(
            0,
            Math.min(100, Math.round(Number(s?.score ?? 50))),
          ),
          fitReason: s?.reason,
          industry: s?.industry,
        });
      });
    }
    return out;
  }

  // ──────────────────────────────────────────────────────────────────────
  // Fase 2: investigación exhaustiva de una empresa
  // ──────────────────────────────────────────────────────────────────────

  async runResearch(prospect: Prospect): Promise<void> {
    const cost = new CostTracker();
    try {
      await this.research(prospect, cost);
    } finally {
      await this.saveProspectCost(prospect, 'research.cost', cost);
    }
  }

  private async research(prospect: Prospect, cost: CostTracker): Promise<void> {
    const tenantId = String(prospect.tenantId);
    const keys: ProspectingKeys = { ...(await this.keys(tenantId)), cost };
    const steps: ResearchStep[] = [];
    const data: Partial<ProspectResearch> = {};
    const save = (patch: Record<string, unknown>) =>
      this.prospectModel
        .updateOne({ _id: prospect._id }, { $set: patch })
        .exec();
    const step = async (
      key: string,
      label: string,
      run: () => Promise<string | undefined | void>,
      skipReason?: string,
    ) => {
      if (skipReason) {
        steps.push({ key, label, status: 'skipped', detail: skipReason });
        return;
      }
      try {
        const detail = await run();
        steps.push({ key, label, status: 'ok', detail: detail || undefined });
      } catch (err) {
        steps.push({ key, label, status: 'failed', detail: errorText(err) });
      }
      await save({ 'research.steps': steps });
    };

    // Una página de Facebook o Instagram no es web propia: se trata como red.
    let website = domainOf(prospect.website) ? prospect.website : undefined;
    const searchResults: SearchResult[] = [];
    const city = prospect.address?.split(',').slice(-2).join(',').trim() ?? '';

    // 1. Ficha de Google Maps: reseñas, horario, valoración.
    await step(
      'place',
      'Ficha de Google Maps',
      async () => {
        cost.source('placeDetails');
        const details = await placeDetails(
          prospect.placeId as string,
          keys.places as string,
        );
        data.place = details as unknown as Record<string, unknown>;
        return `${details.reviewsCount ?? 0} reseñas · ${details.rating ?? '—'}★`;
      },
      !prospect.placeId
        ? 'Empresa sin ficha de Google Maps'
        : !keys.places
          ? 'Falta la API key de Google Places'
          : undefined,
    );

    // 2. Búsqueda en Google: web propia, redes, prensa.
    await step(
      'search',
      'Búsqueda en Google',
      async () => {
        cost.source('serper');
        const results = await serperSearch(
          `"${prospect.name}" ${city}`,
          keys.serper as string,
          10,
        );
        searchResults.push(...results);
        if (!website) {
          const own = results.find((r) => domainOf(r.link));
          if (own) website = normalizeUrl(new URL(own.link).origin);
        }
        return `${results.length} resultados`;
      },
      keys.serper ? undefined : 'Falta la API key de Serper',
    );

    // 3. Personas: perfiles de LinkedIn asociados a la empresa.
    const linkedinPeople: SearchResult[] = [];
    await step(
      'people_search',
      'Personas en LinkedIn',
      async () => {
        cost.source('serper');
        const results = await serperSearch(
          `site:linkedin.com/in "${prospect.name}" (gerente OR director OR fundador OR CEO OR dueño OR owner)`,
          keys.serper as string,
          10,
        );
        linkedinPeople.push(...results);
        return `${results.length} perfiles`;
      },
      keys.serper ? undefined : 'Falta la API key de Serper',
    );

    // 4. Sitio web: contenido, tecnología, contacto y redes.
    let site: WebsiteReport | undefined;
    await step(
      'website',
      'Análisis del sitio web',
      async () => {
        site = await scrapeWebsite(website as string);
        cost.source('web', site?.pagesVisited?.length || 1);
        data.website = site as unknown as Record<string, unknown>;
        if (!site.reachable)
          throw new Error(site.error || 'La web no responde');
        return `${site.pagesVisited.length} páginas · ${site.technologies.slice(0, 4).join(', ') || 'sin tecnologías detectadas'}`;
      },
      website ? undefined : 'La empresa no tiene web conocida',
    );

    // 5. Rendimiento y SEO técnico.
    await step(
      'pagespeed',
      'PageSpeed (móvil y escritorio)',
      async () => {
        const target = site?.finalUrl || website || '';
        const [mobile, desktop] = await Promise.allSettled([
          runPageSpeed(target, 'mobile', keys.pageSpeed || keys.places),
          runPageSpeed(target, 'desktop', keys.pageSpeed || keys.places),
        ]);
        if (mobile.status === 'rejected' && desktop.status === 'rejected')
          throw mobile.reason;
        data.pageSpeed = {
          mobile: mobile.status === 'fulfilled' ? mobile.value : undefined,
          desktop: desktop.status === 'fulfilled' ? desktop.value : undefined,
        };
        const m =
          mobile.status === 'fulfilled' ? mobile.value.performance : undefined;
        return `Rendimiento móvil ${m ?? '—'}/100`;
      },
      website && site?.reachable ? undefined : 'Sin web accesible que medir',
    );

    // 6. Correos y personas del dominio.
    const domain = domainOf(website);
    const people: ProspectPerson[] = [];
    await step(
      'hunter',
      'Correos y personas (Hunter)',
      async () => {
        cost.source('hunter');
        const res = await hunterDomainSearch(
          domain as string,
          keys.hunter as string,
        );
        for (const p of res.people)
          people.push({
            ...p,
            source: 'hunter',
            notes: p.confidence ? `Confianza ${p.confidence}%` : undefined,
          });
        data.emails = res.genericEmails;
        return `${res.people.length} personas · ${res.genericEmails.length} correos genéricos`;
      },
      !domain
        ? 'Sin dominio propio'
        : keys.hunter
          ? undefined
          : 'Falta la API key de Hunter',
    );

    // Consolidar contacto y redes de todas las fuentes.
    const social = [
      ...(site?.social ?? []),
      ...extractSocial(prospect.website ?? ''),
      ...extractSocial(searchResults.map((r) => r.link).join(' ')),
    ].filter((s, i, arr) => arr.findIndex((x) => x.url === s.url) === i);
    const emails = [
      ...new Set([
        ...(site?.emails ?? []),
        ...(data.emails ?? []),
        ...extractEmails(searchResults.map((r) => r.snippet ?? '').join(' ')),
      ]),
    ];
    const phones = [
      ...new Set(
        [...(site?.phones ?? []), prospect.phone].filter(Boolean) as string[],
      ),
    ];

    // 7. Síntesis con IA.
    let ai: Record<string, unknown> = {};
    await step('ai', 'Síntesis con IA', async () => {
      ai = await this.synthesize(keys, prospect, {
        site,
        place: data.place,
        pageSpeed: data.pageSpeed,
        social,
        emails,
        phones,
        searchResults,
        linkedinPeople,
        people,
      });
      return undefined;
    });
    if (!Object.keys(ai).length)
      throw new Error(
        steps.find((s) => s.key === 'ai')?.detail ||
          'La IA no devolvió la síntesis',
      );

    const aiPeople = Array.isArray(ai.people)
      ? (ai.people as ProspectPerson[])
      : [];
    const mergedPeople = [...people];
    const previous = prospect.research?.people ?? [];
    for (const p of aiPeople) {
      if (!p?.name) continue;
      const existing = mergedPeople.find(
        (x) => x.name.toLowerCase() === String(p.name).toLowerCase(),
      );
      if (existing) {
        existing.role ||= p.role;
        existing.linkedin ||= p.linkedin;
      } else
        mergedPeople.push({
          name: String(p.name),
          role: p.role,
          linkedin: p.linkedin,
          email: p.email,
          source: p.source || 'ia',
          notes: p.notes,
        });
    }
    delete ai.people;

    const patch: Record<string, unknown> = {
      'research.state': 'done',
      'research.finishedAt': new Date(),
      'research.error': null,
      'research.steps': steps,
      'research.place': data.place ?? null,
      'research.website': data.website ?? null,
      'research.pageSpeed': data.pageSpeed ?? null,
      'research.social': social,
      'research.searchResults': searchResults.slice(0, 10),
      'research.emails': emails,
      'research.phones': phones,
      'research.people': keepContactLinks(mergedPeople, previous).slice(0, 15),
      'research.ai': ai,
      'research.lockedUntil': null,
    };
    // Canales de contacto con todo lo que apareció al investigar (HU106).
    const contact: ContactData = {
      email: prospect.email || emails[0],
      phone: prospect.phone || phones[0],
      whatsapp:
        prospect.whatsapp ||
        whatsappFromLink(social.find((x) => x.network === 'whatsapp')?.url) ||
        phones
          .map((p) => whatsappFromPhone(p, inPeru(prospect.address)))
          .find(Boolean),
      instagram:
        prospect.instagram ||
        instagramUrl(social.find((x) => x.network === 'instagram')?.url),
    };
    if (contact.whatsapp) patch.whatsapp = contact.whatsapp;
    if (contact.instagram) patch.instagram = contact.instagram;
    patch.channels = detectChannels(contact);
    // Rellena los datos de contacto de la ficha si estaban vacíos.
    if (!prospect.website && website) {
      patch.website = website;
      patch.domain = domainOf(website);
    }
    if (!prospect.email && emails[0]) patch.email = emails[0];
    if (!prospect.phone && phones[0]) patch.phone = phones[0];
    if (!prospect.industry && typeof ai.industry === 'string')
      patch.industry = ai.industry;
    if (typeof ai.fitScore === 'number')
      patch.fitScore = Math.max(0, Math.min(100, Math.round(ai.fitScore)));
    await save(patch);
  }

  private async synthesize(
    keys: ProspectingKeys,
    prospect: Prospect,
    input: {
      site?: WebsiteReport;
      place?: Record<string, unknown>;
      pageSpeed?: Record<string, unknown>;
      social: { network: string; url: string }[];
      emails: string[];
      phones: string[];
      searchResults: SearchResult[];
      linkedinPeople: SearchResult[];
      people: ProspectPerson[];
    },
  ): Promise<Record<string, unknown>> {
    const search = prospect.searchId
      ? await this.searchModel.findById(prospect.searchId).lean().exec()
      : null;
    const site = input.site;
    const siteSummary = site
      ? JSON.stringify({
          url: site.finalUrl,
          https: site.https,
          respuestaMs: site.responseMs,
          titulo: site.title,
          metaDescripcion: site.description,
          responsive: site.hasViewport,
          openGraph: site.hasOpenGraph,
          schemaOrg: site.hasSchemaOrg,
          h1: site.h1Count,
          imagenesSinAlt: `${site.imagesWithoutAlt}/${site.images}`,
          palabras: site.wordCount,
          copyright: site.copyrightYear,
          tecnologias: site.technologies,
          formularioContacto: site.hasContactForm,
          blog: site.hasBlog,
          tienda: site.hasEcommerce,
        })
      : 'No tiene web o no respondió.';

    return this.askJson<Record<string, unknown>>(
      keys,
      'Eres un analista de inteligencia comercial. Investigas empresas para preparar una venta consultiva. Nunca inventas datos: si algo no aparece en la información, lo dices. Respondes solo JSON válido en español.',
      `EMPRESA: ${prospect.name}
Sector: ${prospect.industry ?? '—'} · Dirección: ${prospect.address ?? '—'}
Teléfono: ${prospect.phone ?? '—'} · Web: ${prospect.website ?? site?.finalUrl ?? '—'}
Google Maps: ${prospect.rating ?? '—'}★ con ${prospect.reviewsCount ?? 0} reseñas

NUESTROS SERVICIOS:
${search?.services?.slice(0, 2500) ?? 'No especificados'}

FICHA DE GOOGLE MAPS:
${input.place ? JSON.stringify(input.place).slice(0, 3500) : 'No disponible'}

SITIO WEB (técnico):
${siteSummary}

CONTENIDO DE LA WEB:
${site?.excerpt?.slice(0, 7000) ?? '—'}

PAGESPEED:
${input.pageSpeed ? JSON.stringify(input.pageSpeed).slice(0, 2500) : 'No medido'}

REDES SOCIALES ENCONTRADAS: ${input.social.map((s) => s.url).join(', ') || 'ninguna'}
CORREOS: ${input.emails.join(', ') || 'ninguno'} · TELÉFONOS: ${input.phones.join(', ') || 'ninguno'}

RESULTADOS DE GOOGLE:
${input.searchResults.map((r) => `- ${r.title} (${r.link}): ${r.snippet ?? ''}`).join('\n') || '—'}

PERFILES DE LINKEDIN:
${input.linkedinPeople.map((r) => `- ${r.title} (${r.link}): ${r.snippet ?? ''}`).join('\n') || '—'}

PERSONAS YA IDENTIFICADAS:
${input.people.map((p) => `- ${p.name}, ${p.role ?? ''} ${p.email ?? ''}`).join('\n') || '—'}

Devuelve este JSON:
{
  "summary": "qué hace la empresa, a quién vende y cómo, en 3-4 frases",
  "industry": "sector corto",
  "sizeEstimate": "micro | pequeña | mediana | grande, con la señal que lo indica",
  "yearsActive": "si se deduce, si no null",
  "valueProposition": "cómo se presenta ante sus clientes",
  "digitalMaturity": 0-100,
  "fitScore": 0-100 (qué tan buen cliente sería para nuestros servicios),
  "fitReason": "por qué",
  "strengths": ["fortalezas de su presencia digital y negocio"],
  "weaknesses": ["debilidades concretas detectadas, con el dato que lo demuestra"],
  "painPoints": ["problemas probables que nuestros servicios resuelven"],
  "opportunities": ["oportunidades concretas para venderle"],
  "reviewsInsight": "qué dicen sus clientes en las reseñas (elogios y quejas), o null",
  "socialPresence": "evaluación de sus redes: en cuáles está y qué tan activo parece",
  "decisionMakers": "quién probablemente decide la compra",
  "people": [{"name":"","role":"","linkedin":"url o null","source":"linkedin | web | google","notes":"qué se sabe"}],
  "approach": "cómo recomiendas abordarlos: canal, momento y ángulo",
  "talkingPoints": ["temas para abrir conversación, basados en datos reales"],
  "risks": ["objeciones o señales de que no comprarán"]
}
En "people" incluye SOLO personas que aparezcan en la información con nombre real.`,
      'prospecting',
    );
  }

  // ──────────────────────────────────────────────────────────────────────
  // Fase 3: material de alto valor
  // ──────────────────────────────────────────────────────────────────────

  async runMaterial(prospect: Prospect): Promise<void> {
    const cost = new CostTracker();
    try {
      await this.material(prospect, cost);
    } finally {
      await this.saveProspectCost(prospect, 'material.cost', cost);
    }
  }

  private async material(prospect: Prospect, cost: CostTracker): Promise<void> {
    const keys: ProspectingKeys = {
      ...(await this.keys(String(prospect.tenantId))),
      cost,
    };
    const search = prospect.searchId
      ? await this.searchModel.findById(prospect.searchId).lean().exec()
      : null;
    const r = prospect.research ?? { state: 'idle' };
    const site = r.website as WebsiteReport | undefined;
    const research = {
      empresa: {
        nombre: prospect.name,
        sector: prospect.industry,
        direccion: prospect.address,
        web: prospect.website,
        googleMaps: { rating: prospect.rating, reseñas: prospect.reviewsCount },
      },
      analisis: r.ai,
      web: site
        ? {
            alcanzable: site.reachable,
            https: site.https,
            responsive: site.hasViewport,
            titulo: site.title,
            metaDescripcion: site.description,
            schemaOrg: site.hasSchemaOrg,
            openGraph: site.hasOpenGraph,
            imagenesSinAlt: `${site.imagesWithoutAlt}/${site.images}`,
            copyright: site.copyrightYear,
            tecnologias: site.technologies,
            formularioContacto: site.hasContactForm,
            blog: site.hasBlog,
            tienda: site.hasEcommerce,
          }
        : 'sin web',
      pageSpeed: r.pageSpeed,
      redes: r.social,
      reseñas: (r.place as { reviews?: unknown[] } | undefined)?.reviews?.slice(
        0,
        5,
      ),
      personas: r.people?.slice(0, 5),
    };

    const system =
      'Eres un consultor senior de marketing y transformación digital. Preparas material de alto valor para abrir una relación comercial: útil por sí mismo aunque el prospecto no compre. Basas cada hallazgo en datos de la investigación, sin inventar cifras. Respondes solo JSON válido en español.';
    const context = `NUESTROS SERVICIOS:
${search?.services?.slice(0, 3000) ?? 'No especificados'}

INVESTIGACIÓN DEL PROSPECTO:
${JSON.stringify(research).slice(0, 14000)}

${prospect.material?.instructions ? `INDICACIONES DEL VENDEDOR: ${prospect.material.instructions}\n` : ''}
`;

    // Tres llamadas y no una: el material entero no cabe en el tope de salida
    // de la IA y el JSON llegaba cortado a medias.
    const { diagnosis = {} } = await this.askJson<{
      diagnosis?: Record<string, unknown>;
    }>(
      keys,
      system,
      `${context}Genera:
{
  "diagnosis": {
    "score": 0-100,
    "headline": "titular del diagnóstico, directo y concreto",
    "summary": "resumen ejecutivo de 4-6 frases",
    "areas": [
      {"area": "Sitio web | Velocidad y experiencia móvil | SEO y visibilidad en Google | Google Maps y reseñas | Redes sociales | Conversión y captación | Medición y analítica | Reputación",
       "score": 0-100, "status": "good | warning | critical",
       "findings": ["hallazgo con el dato que lo prueba"],
       "recommendations": ["acción concreta"]}
    ]
  }
}
Incluye de 5 a 8 áreas en el diagnóstico.`,
    );

    const basis = `${context}DIAGNÓSTICO YA ELABORADO (sé coherente con él):
${JSON.stringify(diagnosis).slice(0, 8000)}

`;
    const [{ plan = {} }, { outreach = {} }] = await Promise.all([
      this.askJson<{ plan?: Record<string, unknown> }>(
        keys,
        system,
        `${basis}Genera:
{
  "plan": {
    "vision": "cómo se vería su presencia digital ideal en 6-12 meses",
    "quickWins": ["mejoras de impacto inmediato y bajo costo"],
    "initiatives": [{"title":"","description":"","impact":"alto | medio | bajo","effort":"alto | medio | bajo","timeline":"ej. 2-4 semanas"}],
    "kpis": ["indicadores para medir la mejora"],
    "suggestedServices": [{"service":"uno de nuestros servicios","why":"qué problema suyo resuelve","outcome":"resultado esperado"}],
    "extraIdeas": ["ideas creativas adicionales que no piden, pero les ayudarían"]
  }
}`,
      ),
      this.askJson<{ outreach?: Record<string, unknown> }>(
        keys,
        system,
        `${basis}Genera:
{
  "outreach": {
    "emailSubject": "asunto que invite a abrir, sin clickbait",
    "email": "correo en frío de máx. 150 palabras que aporte valor (un hallazgo del diagnóstico) y proponga enviar el diagnóstico completo o una llamada de 15 min",
    "whatsapp": "mensaje corto y humano de máx. 60 palabras",
    "linkedin": "nota de conexión de máx. 280 caracteres",
    "callScript": "guion breve para una llamada: apertura, pregunta de descubrimiento, valor, cierre",
    "followUps": ["2 mensajes de seguimiento, espaciados, cada uno aportando algo nuevo"]
  }
}
Firma los mensajes como [Tu nombre].`,
      ),
    ]);

    await this.prospectModel
      .updateOne(
        { _id: prospect._id },
        {
          $set: {
            'material.state': 'done',
            'material.generatedAt': new Date(),
            'material.error': null,
            'material.diagnosis': diagnosis,
            'material.plan': plan,
            'material.outreach': outreach,
            'material.lockedUntil': null,
          },
        },
      )
      .exec();
  }
}

/** Búsquedas mínimas cuando la IA no propone ninguna. */
export function fallbackQueries(search: {
  industries: string[];
  idealCustomer: string;
  location: string;
}): string[] {
  const where = search.location ? ` en ${search.location}` : '';
  const kinds = search.industries.length
    ? search.industries
    : [search.idealCustomer.split(/[.,;\n]/)[0]?.trim() || 'empresas'];
  return kinds.slice(0, 8).map((k) => `${k}${where}`);
}

/**
 * Al reinvestigar se rehace la lista de personas: las que ya se pasaron a
 * contactos conservan el enlace para no crearlas dos veces.
 */
export function keepContactLinks(
  people: ProspectPerson[],
  previous: ProspectPerson[],
): ProspectPerson[] {
  const linked = previous.filter((p) => p.customerId);
  const key = (p: ProspectPerson) => p.name.trim().toLowerCase();
  const out = people.map((p) => {
    const old = linked.find((x) => key(x) === key(p));
    return old ? { ...p, customerId: old.customerId } : p;
  });
  // Las que ya eran contacto y esta vez no aparecieron se conservan.
  for (const old of linked)
    if (!out.some((p) => key(p) === key(old))) out.push(old);
  return out;
}
