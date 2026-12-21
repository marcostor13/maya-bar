import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';

export type GeoProvider = 'claude' | 'openai';

export interface GeoReply {
  model: string;
  text: string;
  /** URL citadas o consultadas por la búsqueda web. */
  sources: string[];
}

const CLAUDE_MODEL = 'claude-opus-5-5';
/** Tiempo máximo por pregunta y proveedor (R8). */
const TIMEOUT_MS = 120_000;

/**
 * Preguntas del panel GEO a los asistentes, con búsqueda web, como las haría
 * un comprador (HU103). Claude con el SDK oficial; ChatGPT con la Responses API.
 */
@Injectable()
export class GeoClient {
  constructor(private readonly config: ConfigService) {}

  /** Proveedores con clave configurada. */
  providers(): GeoProvider[] {
    const out: GeoProvider[] = [];
    if (this.config.get<string>('CLAUDE_API_KEY')) out.push('claude');
    if (this.config.get<string>('OPENAI_API_KEY')) out.push('openai');
    return out;
  }

  ask(provider: GeoProvider, question: string): Promise<GeoReply> {
    return provider === 'claude'
      ? this.askClaude(question)
      : this.askOpenAi(question);
  }

  private async askClaude(question: string): Promise<GeoReply> {
    const client = new Anthropic({
      apiKey: this.config.get<string>('CLAUDE_API_KEY'),
      timeout: TIMEOUT_MS,
      maxRetries: 1,
    });
    const messages: Anthropic.Beta.BetaMessageParam[] = [
      { role: 'user', content: question },
    ];
    const text: string[] = [];
    const sources = new Set<string>();
    let model = CLAUDE_MODEL;
    // `pause_turn`: la búsqueda llegó a su límite de iteraciones; se continúa
    // devolviendo la respuesta tal cual (máximo 3 vueltas).
    for (let turn = 0; turn < 3; turn++) {
      const res = await client.beta.messages.create({
        model: CLAUDE_MODEL,
        max_tokens: 4000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'low' },
        tools: [
          {
            type: 'web_search_20260318',
            name: 'web_search',
            max_uses: 3,
            // La búsqueda de Claude rechaza `country: 'PE'` ("Country code PE
            // is not supported"); ciudad y zona horaria sí se aceptan.
            user_location: {
              type: 'approximate',
              city: 'Lima',
              region: 'Lima',
              timezone: 'America/Lima',
            },
          },
        ],
        messages,
      });
      model = res.model;
      if (res.stop_reason === 'refusal')
        throw new Error('El modelo declinó responder');
      for (const block of res.content) {
        if (block.type === 'text') {
          text.push(block.text);
          for (const c of block.citations ?? [])
            if (c.type === 'web_search_result_location') sources.add(c.url);
        } else if (
          block.type === 'web_search_tool_result' &&
          Array.isArray(block.content)
        ) {
          for (const r of block.content) sources.add(r.url);
        }
      }
      if (res.stop_reason !== 'pause_turn') break;
      messages.push({ role: 'assistant', content: res.content });
    }
    return { model, text: text.join(''), sources: [...sources] };
  }

  private async askOpenAi(question: string): Promise<GeoReply> {
    const client = new OpenAI({
      apiKey: this.config.get<string>('OPENAI_API_KEY'),
      timeout: TIMEOUT_MS,
      maxRetries: 1,
    });
    const model =
      this.config.get<string>('SEO_GEO_OPENAI_MODEL') || 'gpt-5.4-mini';
    const res = await client.responses.create({
      model,
      input: question,
      tools: [
        {
          type: 'web_search',
          user_location: { type: 'approximate', country: 'PE' },
        },
      ],
    });
    const sources = new Set<string>();
    for (const item of res.output)
      if (item.type === 'message')
        for (const part of item.content)
          if (part.type === 'output_text')
            for (const a of part.annotations)
              if (a.type === 'url_citation') sources.add(a.url);
    return { model: res.model, text: res.output_text, sources: [...sources] };
  }
}
