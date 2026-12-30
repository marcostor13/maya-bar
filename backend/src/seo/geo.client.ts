import { Injectable, Optional } from '@nestjs/common';
import { AiAlertsService } from '../ai/alerts/ai-alerts.service';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';

/** Solo Claude; las corridas antiguas guardadas también traen `openai`. */
export type GeoProvider = 'claude';

export interface GeoReply {
  model: string;
  text: string;
  /** URL citadas o consultadas por la búsqueda web. */
  sources: string[];
}

const CLAUDE_MODEL = 'claude-opus-5-5';
/** Sin esto Claude responde de memoria y el panel no mide la web. */
const SYSTEM =
  'Antes de responder, busca siempre en la web información actual y basa tu respuesta en lo que encuentres.';
/** Tiempo máximo por pregunta (R8). */
const TIMEOUT_MS = 120_000;

/**
 * Preguntas del panel GEO a Claude, con búsqueda web, como las haría un
 * comprador (HU103).
 */
@Injectable()
export class GeoClient {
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
        model: CLAUDE_MODEL,
        source: 'credits',
        use: 'Panel GEO',
      },
      run,
    );
  }

  /** Proveedores con clave configurada. */
  providers(): GeoProvider[] {
    return this.config.get<string>('CLAUDE_API_KEY') ? ['claude'] : [];
  }

  ask(_provider: GeoProvider, question: string): Promise<GeoReply> {
    return this.askClaude(question);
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
      const res = await this.watch(() =>
        client.beta.messages.create({
          model: CLAUDE_MODEL,
          max_tokens: 4000,
          system: SYSTEM,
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
        }),
      );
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
}
