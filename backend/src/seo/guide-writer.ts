import { Injectable, Optional } from '@nestjs/common';
import { AiAlertsService } from '../ai/alerts/ai-alerts.service';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';
import type { GuidePage } from './seo.schemas';

export interface GuideBrief {
  /** Datos del producto (precios, límites) que la guía puede usar. */
  facts: string;
  /** URL que ya existen en el sitio: no repetir temas, sí enlazar. */
  existing: string[];
  /** Consultas reales de Search Console, si hay. */
  queries: string[];
  /** Temas de borradores anteriores (publicados o rechazados). */
  previous: string[];
  /** Tema asignado por el calendario del piloto automático (HU130). */
  topic?: { topic: string; angle?: string; keyword?: string };
}

export interface WrittenGuide extends GuidePage {
  slug: string;
  keyword: string;
  reason: string;
  model: string;
}

const MODEL = 'claude-opus-5-5';

const str = { type: 'string' } as const;
const strs = { type: 'array', items: str } as const;
/** Esquema de la salida estructurada (sin campos libres). */
const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'slug',
    'keyword',
    'reason',
    'title',
    'description',
    'h1',
    'answer',
    'sections',
    'faqs',
    'related',
  ],
  properties: {
    slug: str,
    keyword: str,
    reason: str,
    title: str,
    description: str,
    h1: str,
    answer: str,
    sections: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['h2', 'paragraphs', 'items', 'steps'],
        properties: { h2: str, paragraphs: strs, items: strs, steps: strs },
      },
    },
    faqs: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['q', 'a'],
        properties: { q: str, a: str },
      },
    },
    related: strs,
  },
} as const;

const SYSTEM = `Eres el editor de contenidos de Maya CRM (mayacrm.site), un CRM de ventas y marketing para pymes de Perú y Latinoamérica: WhatsApp con la API oficial de Meta, agentes de IA que atienden y venden por WhatsApp, Instagram y Messenger en una bandeja, campañas, formularios, eventos con entradas y embudo de ventas. Precios en soles con factura peruana.

Cada semana escribes UNA guía nueva para el blog, pensada para posicionar en Google y para que los asistentes de IA la citen.

Cómo eliges el tema:
- Una pregunta concreta que un dueño o gerente comercial de una pyme latinoamericana busca antes de comprar un CRM con WhatsApp o un agente de IA.
- Prioriza las consultas reales de Search Console que no tienen página propia.
- No repitas un tema que ya tiene página en el sitio ni uno de los borradores anteriores.

Cómo escribes:
- Español neutro de Latinoamérica, claro y directo, de tú. Sin relleno ni frases de marketing vacías.
- "answer": la respuesta directa en 2 o 3 frases, lo primero que leen Google y la IA.
- 4 a 7 secciones; cada "h2" es una pregunta que la sección responde. Usa "items" para listas y "steps" para pasos; deja vacíos los que no uses.
- 3 a 5 preguntas frecuentes con respuestas de 1 a 3 frases.
- Presenta a Maya CRM como una opción entre otras cuando venga al caso, sin exagerar ni hablar mal de la competencia.
- Usa solo los datos del producto que te doy. No inventes cifras, estudios, porcentajes, clientes ni funciones. Si un dato externo (por ejemplo, una tarifa de Meta) es necesario y no lo tienes, explícalo sin número o márcalo con [VERIFICAR] para que el editor lo revise.
- "title": máximo 60 caracteres. "description": entre 120 y 155 caracteres.
- "slug": en minúsculas, palabras separadas por guiones, sin tildes, sin el prefijo "guias/".
- "related": de 2 a 4 rutas que existan en el sitio (sin dominio ni barra inicial), relacionadas con el tema.
- "keyword": la búsqueda objetivo. "reason": en una frase, por qué elegiste este tema.`;

/** Redacta la guía semanal con Claude y salida estructurada (HU104). */
@Injectable()
export class GuideWriter {
  constructor(
    private readonly config: ConfigService,
    // HU150; opcional para las pruebas unitarias.
    @Optional() private readonly alerts?: AiAlertsService,
  ) {}

  private watch<T>(run: () => Promise<T>): Promise<T> {
    if (!this.alerts) return run();
    return this.alerts.watch(
      {
        provider: 'claude',
        model: MODEL,
        source: 'credits',
        use: 'Guía semanal del blog',
      },
      run,
    );
  }

  configured(): boolean {
    return !!this.config.get<string>('CLAUDE_API_KEY');
  }

  async write(brief: GuideBrief): Promise<WrittenGuide> {
    const client = new Anthropic({
      apiKey: this.config.get<string>('CLAUDE_API_KEY'),
      timeout: 600_000,
      maxRetries: 1,
    });
    const user = [
      `Datos del producto (úsalos tal cual):\n${brief.facts}`,
      `Páginas que ya existen en el sitio:\n${brief.existing.join('\n')}`,
      brief.queries.length
        ? `Consultas reales en Google (Search Console, últimos 28 días):\n${brief.queries.join('\n')}`
        : 'Search Console todavía no tiene consultas.',
      brief.previous.length
        ? `Temas de borradores anteriores (no repetir):\n${brief.previous.join('\n')}`
        : '',
      brief.topic
        ? `Tema asignado por el calendario (escribe sobre esto, con tu criterio para el título y el enfoque final): ${brief.topic.topic}${brief.topic.angle ? `\nEnfoque: ${brief.topic.angle}` : ''}${brief.topic.keyword ? `\nBúsqueda objetivo: ${brief.topic.keyword}` : ''}`
        : 'Escribe la guía de esta semana.',
    ]
      .filter(Boolean)
      .join('\n\n');
    const res = await this.watch(() =>
      client.beta.messages.create({
        model: MODEL,
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: {
          effort: 'medium',
          format: { type: 'json_schema', schema: SCHEMA },
        },
        system: SYSTEM,
        messages: [{ role: 'user', content: user }],
      }),
    );
    if (res.stop_reason === 'refusal')
      throw new Error('El modelo declinó escribir la guía');
    if (res.stop_reason === 'max_tokens')
      throw new Error('La guía quedó cortada (límite de tokens)');
    const text = res.content
      .map((b) => (b.type === 'text' ? b.text : ''))
      .join('');
    const out = JSON.parse(text) as Omit<WrittenGuide, 'model'>;
    return { ...out, model: res.model };
  }
}
