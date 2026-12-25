import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';
import type { GuidePage } from '../seo/seo.schemas';
import { PILLARS, type Derivatives, type Pillar } from './autopilot.schemas';

const MODEL = 'claude-opus-5-5';
const str = { type: 'string' } as const;
const strs = { type: 'array', items: str } as const;

const PLAN_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['days'],
  properties: {
    days: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['day', 'pillar', 'topic', 'angle', 'keyword'],
        properties: {
          day: str,
          pillar: { type: 'string', enum: Object.keys(PILLARS) },
          topic: str,
          angle: str,
          keyword: str,
        },
      },
    },
  },
} as const;

const DERIVE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'linkedin',
    'facebook',
    'instagram',
    'hashtags',
    'slides',
    'videoTitle',
    'videoDescription',
  ],
  properties: {
    linkedin: str,
    facebook: str,
    instagram: str,
    hashtags: strs,
    slides: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'body'],
        properties: { title: str, body: str },
      },
    },
    videoTitle: str,
    videoDescription: str,
  },
} as const;

const SCORE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['score', 'notes'],
  properties: { score: { type: 'integer' }, notes: str },
} as const;

const BRAND = `Maya CRM (mayacrm.site) es un CRM de ventas y marketing para pymes de Perú y Latinoamérica: WhatsApp con la API oficial de Meta, agentes de IA que atienden y venden por WhatsApp, Instagram y Messenger en una sola bandeja, campañas, formularios, eventos y embudo de ventas. Precios en soles con factura peruana.

Reglas de marca que nunca se rompen:
- No digas "Meta Business Partner", "socio oficial", "certificado", "avalado" ni "recomendado por Meta". Sí puedes decir "API oficial de WhatsApp" y "conexión oficial con Instagram y Messenger".
- Maya NO responde comentarios de Instagram o Facebook, NO trae Lead Ads y NO responde después de 24 horas sin plantilla: no lo prometas.
- No inventes cifras, estudios, porcentajes, clientes ni testimonios. Usa solo los datos del producto que te doy.`;

export interface PlanBrief {
  days: string[];
  pillars: Pillar[];
  facts: string;
  existing: string[];
  previous: string[];
  queries: string[];
  ranking: string[];
}

export interface PlannedDay {
  day: string;
  pillar: Pillar;
  topic: string;
  angle: string;
  keyword: string;
}

/** Plan semanal, versiones por red y evaluación de calidad con Claude (HU130). */
@Injectable()
export class ContentWriter {
  constructor(private readonly config: ConfigService) {}

  configured(): boolean {
    return !!this.config.get<string>('CLAUDE_API_KEY');
  }

  /** Comprueba la clave y el modelo leyendo su ficha: no gasta tokens (HU138). */
  async check(): Promise<{ ok: boolean; detail: string }> {
    const apiKey = this.config.get<string>('CLAUDE_API_KEY');
    if (!apiKey)
      return { ok: false, detail: 'Falta CLAUDE_API_KEY en el servidor' };
    try {
      await new Anthropic({
        apiKey,
        timeout: 20_000,
        maxRetries: 1,
      }).models.retrieve(MODEL);
      return { ok: true, detail: `La clave funciona con ${MODEL}` };
    } catch (e) {
      const status =
        e instanceof Anthropic.APIError
          ? (e.status as number | undefined)
          : undefined;
      if (status === 401)
        return {
          ok: false,
          detail: 'Claude rechazó la clave: genera otra y cámbiala en Coolify',
        };
      if (status === 403 || status === 404)
        return { ok: false, detail: `La clave no tiene acceso a ${MODEL}` };
      return {
        ok: false,
        detail: `No se pudo comprobar${status ? ` (HTTP ${status})` : ''}: inténtalo de nuevo`,
      };
    }
  }

  private async call<T>(
    system: string,
    user: string,
    schema: { [key: string]: unknown },
    effort: 'low' | 'medium',
    maxTokens = 8000,
  ): Promise<T> {
    const client = new Anthropic({
      apiKey: this.config.get<string>('CLAUDE_API_KEY'),
      timeout: 300_000,
      maxRetries: 1,
    });
    const res = await client.beta.messages.create({
      model: MODEL,
      max_tokens: maxTokens,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort, format: { type: 'json_schema', schema } },
      system,
      messages: [{ role: 'user', content: user }],
    });
    if (res.stop_reason === 'refusal') throw new Error('El modelo declinó');
    if (res.stop_reason === 'max_tokens')
      throw new Error('La respuesta quedó cortada (límite de tokens)');
    const text = res.content
      .map((b) => (b.type === 'text' ? b.text : ''))
      .join('');
    return JSON.parse(text) as T;
  }

  async planWeek(b: PlanBrief): Promise<PlannedDay[]> {
    const system = `${BRAND}

Eres el editor del calendario de contenidos. Cada día se publica UNA pieza: una guía en el blog y sus versiones para LinkedIn, Facebook, Instagram, TikTok y YouTube Shorts. El público son dueños y gerentes comerciales de pymes latinoamericanas.

Cómo eliges los temas:
- Un tema concreto y útil por día, que alguien buscaría en Google o le preguntaría a una IA.
- Reparte los pilares que te doy durante la semana; da más peso a los pilares con mejores resultados.
- Prioriza consultas reales de Search Console sin página propia.
- No repitas temas de páginas existentes ni de piezas anteriores.
- "topic": el título tentativo. "angle": en una frase, el enfoque o caso concreto. "keyword": la búsqueda objetivo.`;
    const user = [
      `Días a planificar: ${b.days.join(', ')}`,
      `Pilares disponibles:\n${b.pillars.map((p) => `- ${p}: ${PILLARS[p]}`).join('\n')}`,
      b.ranking.length
        ? `Resultados por pilar (últimas 4 semanas):\n${b.ranking.join('\n')}`
        : 'Todavía no hay resultados por pilar.',
      `Datos del producto:\n${b.facts}`,
      `Páginas que ya existen:\n${b.existing.join('\n')}`,
      b.previous.length
        ? `Temas anteriores (no repetir):\n${b.previous.join('\n')}`
        : '',
      b.queries.length
        ? `Consultas de Search Console:\n${b.queries.join('\n')}`
        : '',
      'Devuelve un tema por cada día pedido.',
    ]
      .filter(Boolean)
      .join('\n\n');
    const out = await this.call<{ days: PlannedDay[] }>(
      system,
      user,
      PLAN_SCHEMA,
      'medium',
    );
    return out.days;
  }

  async derive(input: {
    guide: GuidePage;
    url: string;
    facts: string;
    feedback?: string;
  }): Promise<Derivatives> {
    const system = `${BRAND}

Conviertes una guía del blog en publicaciones para redes sociales, en español neutro de Latinoamérica, de tú, sin relleno ni frases de marketing vacías. No uses emojis.

- "linkedin": 900 a 1.600 caracteres. Gancho en la primera línea, párrafos cortos, cierra invitando a leer la guía completa con la URL que te doy.
- "facebook": 300 a 700 caracteres, cercano, con la URL al final.
- "instagram": 400 a 1.200 caracteres para acompañar un carrusel; cierra con "Guía completa en mayacrm.site/guias". Sin la URL larga y sin hashtags en este texto.
- "hashtags": 5 a 10, sin "#", en minúsculas y sin tildes.
- "slides": 5 a 7 láminas del carrusel. La primera es el gancho (título corto que despierte curiosidad, cuerpo de una frase). Las del medio, una idea por lámina (título de máximo 60 caracteres, cuerpo de máximo 200). La última invita a escribir a Maya o a leer la guía en mayacrm.site.
- "videoTitle": título para TikTok y YouTube Shorts, máximo 90 caracteres, sin hashtags.
- "videoDescription": 2 o 3 frases y la URL de la guía.`;
    const sections = input.guide.sections
      .map(
        (s) =>
          `## ${s.h2}\n${[...s.paragraphs, ...s.items, ...s.steps].join('\n')}`,
      )
      .join('\n\n')
      .slice(0, 12000);
    const user = [
      `URL de la guía: ${input.url}`,
      `Datos del producto (úsalos tal cual):\n${input.facts}`,
      `Guía:\n# ${input.guide.h1}\n${input.guide.answer}\n\n${sections}`,
      input.feedback
        ? `La versión anterior fue rechazada por el control de calidad. Corrige esto:\n${input.feedback}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');
    const d = await this.call<Derivatives>(
      system,
      user,
      DERIVE_SCHEMA,
      'medium',
    );
    return {
      ...d,
      hashtags: d.hashtags
        .map((h) => h.replace(/^#+/, '').replace(/\s+/g, '').toLowerCase())
        .filter(Boolean),
    };
  }

  async score(d: Derivatives): Promise<{ score: number; notes: string }> {
    const system = `${BRAND}

Eres un editor exigente. Evalúa de 1 a 10 este paquete de publicaciones: gancho, claridad, utilidad real para una pyme, llamado a la acción y respeto de las reglas de marca. 7 o más = se puede publicar. En "notes", en 1 a 3 frases, lo que hay que mejorar.`;
    const out = await this.call<{ score: number; notes: string }>(
      system,
      JSON.stringify(d),
      SCORE_SCHEMA,
      'low',
      2000,
    );
    return {
      score: Math.max(1, Math.min(10, Math.round(out.score))),
      notes: out.notes,
    };
  }
}
