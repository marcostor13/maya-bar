import {
  Injectable,
  Inject,
  BadRequestException,
  Logger,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiAlertsService } from '../ai/alerts/ai-alerts.service';
import { EMBEDDINGS_PROVIDER } from '../ai/providers/ai-provider.interface';
import type { EmbeddingsProvider } from '../ai/providers/ai-provider.interface';

import { EMBEDDING_MODEL } from '../ai/providers/http-embeddings.provider';

export {
  EMBEDDING_MODEL,
  EMBEDDING_DIMS,
} from '../ai/providers/http-embeddings.provider';

@Injectable()
export class EmbeddingsService {
  private readonly logger = new Logger(EmbeddingsService.name);
  private openaiKey: string;

  constructor(
    private config: ConfigService,
    @Inject(EMBEDDINGS_PROVIDER) private provider: EmbeddingsProvider,
    // HU150; opcional para las pruebas unitarias.
    @Optional() private alerts?: AiAlertsService,
  ) {
    this.openaiKey = config.get<string>('OPENAI_API_KEY') ?? '';
  }

  get enabled(): boolean {
    return !!this.openaiKey;
  }

  /** Genera embeddings para uno o varios textos (batch). */
  async embed(
    input: string | string[],
    tenantId?: string,
  ): Promise<number[][]> {
    if (!this.openaiKey)
      throw new BadRequestException(
        'OPENAI_API_KEY no configurada (requerida para embeddings/RAG)',
      );
    const texts = (Array.isArray(input) ? input : [input]).map((t) =>
      t.replace(/\n/g, ' ').slice(0, 8000),
    );
    const run = () => this.provider.embed(texts);
    if (!this.alerts) return run();
    return this.alerts.watch(
      {
        provider: 'openai',
        model: EMBEDDING_MODEL,
        source: 'credits',
        tenantId,
        use: 'Base de conocimiento de los agentes',
      },
      run,
    );
  }

  async embedOne(text: string, tenantId?: string): Promise<number[]> {
    const [vec] = await this.embed(text, tenantId);
    return vec;
  }
}
