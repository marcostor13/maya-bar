import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiService } from './ai.service';
import { AI_CHAT_PROVIDER } from './providers/ai-provider.interface';

// ─── helpers ─────────────────────────────────────────────────────────────────

const mockProvider = { chat: jest.fn() };

async function makeService(
  env: Record<string, string> = {},
): Promise<AiService> {
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      AiService,
      {
        provide: ConfigService,
        useValue: { get: jest.fn((key: string) => env[key]) },
      },
      { provide: AI_CHAT_PROVIDER, useValue: mockProvider },
    ],
  }).compile();
  return module.get<AiService>(AiService);
}

// ─── tests ───────────────────────────────────────────────────────────────────

describe('AiService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockProvider.chat.mockResolvedValue('respuesta IA');
  });

  // ─── chat (prompt simple, keys de entorno) ─────────────────────────────────

  describe('chat', () => {
    it('uses DeepSeek in auto mode when DEEPSEEK_API_KEY is set', async () => {
      const service = await makeService({ DEEPSEEK_API_KEY: 'dk' });
      const result = await service.chat('hola');

      expect(result).toBe('respuesta IA');
      expect(mockProvider.chat).toHaveBeenCalledWith({
        provider: 'deepseek',
        apiKey: 'dk',
        model: 'deepseek-chat',
        maxTokens: 1024,
        messages: [{ role: 'user', content: 'hola' }],
        errorLabel: 'DeepSeek',
      });
    });

    it('falls back to Claude in auto mode when only CLAUDE_API_KEY is set', async () => {
      const service = await makeService({ CLAUDE_API_KEY: 'ck' });
      await service.chat('hola', { maxTokens: 300 });

      expect(mockProvider.chat).toHaveBeenCalledWith({
        provider: 'claude',
        apiKey: 'ck',
        model: 'claude-haiku-4-5',
        maxTokens: 300,
        messages: [{ role: 'user', content: 'hola' }],
        errorLabel: 'Claude',
      });
    });

    it('falls back to OpenAI in auto mode when only OPENAI_API_KEY is set', async () => {
      const service = await makeService({ OPENAI_API_KEY: 'ok' });
      await service.chat('hola');

      expect(mockProvider.chat).toHaveBeenCalledWith(
        expect.objectContaining({
          provider: 'openai',
          apiKey: 'ok',
          model: 'gpt-4o-mini',
          errorLabel: 'OpenAI',
        }),
      );
    });

    it('throws when an explicit provider has no key configured', async () => {
      const service = await makeService({ DEEPSEEK_API_KEY: 'dk' });
      await expect(service.chat('x', { provider: 'openai' })).rejects.toThrow(
        new BadRequestException('OPENAI_API_KEY no configurada'),
      );
      expect(mockProvider.chat).not.toHaveBeenCalled();
    });

    it('auto: si DeepSeek falla por la cuenta, pasa a Claude y luego a OpenAI', async () => {
      const service = await makeService({
        DEEPSEEK_API_KEY: 'dk',
        CLAUDE_API_KEY: 'ck',
        OPENAI_API_KEY: 'ok',
      });
      mockProvider.chat
        .mockRejectedValueOnce(
          new Error('DeepSeek API error: 402 Insufficient Balance'),
        )
        .mockRejectedValueOnce(
          new Error('Claude API error: 401 invalid x-api-key'),
        )
        .mockResolvedValueOnce('desde openai');

      await expect(service.chat('hola')).resolves.toBe('desde openai');
      expect(
        mockProvider.chat.mock.calls.map(([r]) => [r.provider, r.model]),
      ).toEqual([
        ['deepseek', 'deepseek-chat'],
        ['claude', 'claude-haiku-4-5'],
        ['openai', 'gpt-4o-mini'],
      ]);
    });

    it('auto: un error que no es de la cuenta no cambia de proveedor', async () => {
      const service = await makeService({
        DEEPSEEK_API_KEY: 'dk',
        CLAUDE_API_KEY: 'ck',
      });
      mockProvider.chat.mockRejectedValueOnce(
        new Error('DeepSeek API error: 400 bad request'),
      );
      await expect(service.chat('hola')).rejects.toThrow('400 bad request');
      expect(mockProvider.chat).toHaveBeenCalledTimes(1);
    });

    it('proveedor explícito: no pasa a otro aunque falle por la cuenta', async () => {
      const service = await makeService({
        DEEPSEEK_API_KEY: 'dk',
        CLAUDE_API_KEY: 'ck',
      });
      mockProvider.chat.mockRejectedValueOnce(
        new Error('Claude API error: 401 invalid x-api-key'),
      );
      await expect(service.chat('x', { provider: 'claude' })).rejects.toThrow(
        '401',
      );
      expect(mockProvider.chat).toHaveBeenCalledTimes(1);
    });

    it('throws when no key is configured at all', async () => {
      const service = await makeService();
      await expect(service.chat('x')).rejects.toThrow(
        new BadRequestException(
          'No hay API key de IA configurada (DEEPSEEK_API_KEY, CLAUDE_API_KEY o OPENAI_API_KEY)',
        ),
      );
    });
  });

  // ─── chatMessages (historial + keys por-tenant) ────────────────────────────

  describe('chatMessages', () => {
    const messages = [
      { role: 'system' as const, content: 'Eres útil.' },
      { role: 'user' as const, content: 'hola' },
    ];

    it('passes defaults (maxTokens 1024, temperature 0.4) and env key', async () => {
      const service = await makeService({ OPENAI_API_KEY: 'ok' });
      const result = await service.chatMessages(messages);

      expect(result).toBe('respuesta IA');
      expect(mockProvider.chat).toHaveBeenCalledWith({
        provider: 'openai',
        apiKey: 'ok',
        model: undefined,
        maxTokens: 1024,
        temperature: 0.4,
        messages,
      });
    });

    it('normalizes empty-string model to undefined', async () => {
      const service = await makeService({ OPENAI_API_KEY: 'ok' });
      await service.chatMessages(messages, { model: '  ' });
      expect(mockProvider.chat.mock.calls[0][0].model).toBeUndefined();
    });

    it('forwards explicit model, temperature and maxTokens', async () => {
      const service = await makeService({ CLAUDE_API_KEY: 'ck' });
      await service.chatMessages(messages, {
        provider: 'claude',
        model: 'claude-sonnet-4-5',
        temperature: 0.9,
        maxTokens: 2048,
      });

      expect(mockProvider.chat).toHaveBeenCalledWith({
        provider: 'claude',
        apiKey: 'ck',
        model: 'claude-sonnet-4-5',
        maxTokens: 2048,
        temperature: 0.9,
        messages,
      });
    });

    it('prefers per-tenant apiKeys over environment keys', async () => {
      const service = await makeService({ DEEPSEEK_API_KEY: 'env-dk' });
      await service.chatMessages(messages, {
        apiKeys: { deepseek: 'tenant-dk' },
      });

      expect(mockProvider.chat).toHaveBeenCalledWith(
        expect.objectContaining({ provider: 'deepseek', apiKey: 'tenant-dk' }),
      );
    });

    it('resolves gemini when only a tenant gemini key exists', async () => {
      const service = await makeService();
      await service.chatMessages(messages, { apiKeys: { gemini: 'tg' } });

      expect(mockProvider.chat).toHaveBeenCalledWith(
        expect.objectContaining({ provider: 'gemini', apiKey: 'tg' }),
      );
    });

    it('throws when no key is available for any provider', async () => {
      const service = await makeService();
      await expect(service.chatMessages(messages)).rejects.toThrow(
        new BadRequestException(
          'No hay API key de IA configurada (DeepSeek, Claude, OpenAI o Gemini)',
        ),
      );
    });

    it('auto: si DeepSeek no tiene saldo, responde con Claude', async () => {
      mockProvider.chat
        .mockRejectedValueOnce(
          new BadRequestException(
            'deepseek API error: {"error":{"message":"Insufficient Balance"}}',
          ),
        )
        .mockResolvedValueOnce('desde claude');
      const service = await makeService({
        DEEPSEEK_API_KEY: 'dk',
        CLAUDE_API_KEY: 'ck',
      });

      await expect(service.chatMessages(messages)).resolves.toBe(
        'desde claude',
      );
      expect(mockProvider.chat.mock.calls.map((c) => c[0].provider)).toEqual([
        'deepseek',
        'claude',
      ]);
    });

    it('auto: un error que no es de la cuenta no cambia de proveedor', async () => {
      mockProvider.chat.mockRejectedValueOnce(
        new BadRequestException('deepseek API error: context too long'),
      );
      const service = await makeService({
        DEEPSEEK_API_KEY: 'dk',
        CLAUDE_API_KEY: 'ck',
      });

      await expect(service.chatMessages(messages)).rejects.toThrow(
        'context too long',
      );
      expect(mockProvider.chat).toHaveBeenCalledTimes(1);
    });

    it('con proveedor fijo no cambia de proveedor', async () => {
      mockProvider.chat.mockRejectedValueOnce(
        new BadRequestException('deepseek API error: Insufficient Balance'),
      );
      const service = await makeService({
        DEEPSEEK_API_KEY: 'dk',
        CLAUDE_API_KEY: 'ck',
      });

      await expect(
        service.chatMessages(messages, { provider: 'deepseek' }),
      ).rejects.toThrow('Insufficient Balance');
      expect(mockProvider.chat).toHaveBeenCalledTimes(1);
    });

    it('propagates provider errors', async () => {
      mockProvider.chat.mockRejectedValue(
        new BadRequestException('openai API error: boom'),
      );
      const service = await makeService({ OPENAI_API_KEY: 'ok' });
      await expect(service.chatMessages(messages)).rejects.toThrow(
        'openai API error: boom',
      );
    });
  });

  // ─── onUsage (HU107) ───────────────────────────────────────────────────────

  describe('onUsage', () => {
    it('avisa al llamador de proveedor, modelo y tokens reales, sin medidor de créditos', async () => {
      mockProvider.chat.mockImplementation(
        (req: { onUsage?: (u: Record<string, unknown>) => void }) => {
          req.onUsage?.({
            inputTokens: 120,
            outputTokens: 30,
            model: 'deepseek-chat',
          });
          return Promise.resolve('ok');
        },
      );
      const service = await makeService();
      const seen: unknown[] = [];
      await service.chatMessages([{ role: 'user', content: 'hola' }], {
        apiKeys: { deepseek: 'tenant-dk' },
        onUsage: (u) => seen.push(u),
      });
      expect(seen).toEqual([
        {
          provider: 'deepseek',
          model: 'deepseek-chat',
          inputTokens: 120,
          outputTokens: 30,
        },
      ]);
    });

    it('sin onUsage ni medidor la llamada va directa al proveedor', async () => {
      const service = await makeService({ DEEPSEEK_API_KEY: 'dk' });
      await service.chatMessages([{ role: 'user', content: 'hola' }]);
      const req = mockProvider.chat.mock.calls[0][0] as { onUsage?: unknown };
      expect(req.onUsage).toBeUndefined();
    });
  });

  // ─── prefer ────────────────────────────────────────────────────────────────

  describe('prefer', () => {
    const messages = [{ role: 'user' as const, content: 'hola' }];
    const used = () =>
      (mockProvider.chat.mock.calls.at(-1)?.[0] ?? {}) as {
        provider?: string;
        apiKey?: string;
      };

    it('usa el proveedor preferido si hay key suya, aunque DeepSeek vaya antes', async () => {
      const service = await makeService({
        DEEPSEEK_API_KEY: 'dk',
        CLAUDE_API_KEY: 'ck',
      });
      await service.chatMessages(messages, { prefer: 'claude' });
      expect(used()).toMatchObject({ provider: 'claude', apiKey: 'ck' });
    });

    it('la key de la empresa del proveedor preferido manda sobre la del servidor', async () => {
      const service = await makeService({ CLAUDE_API_KEY: 'ck' });
      await service.chatMessages(messages, {
        prefer: 'claude',
        apiKeys: { openai: 'tenant-ok', claude: 'tenant-ck' },
      });
      expect(used()).toMatchObject({ provider: 'claude', apiKey: 'tenant-ck' });
    });

    it('sin key del preferido sigue el orden habitual', async () => {
      const service = await makeService({ DEEPSEEK_API_KEY: 'dk' });
      await service.chatMessages(messages, { prefer: 'claude' });
      expect(used()).toMatchObject({ provider: 'deepseek', apiKey: 'dk' });
    });
  });

  // ─── parseJson ─────────────────────────────────────────────────────────────

  describe('parseJson', () => {
    it('extracts a JSON object embedded in text', async () => {
      const service = await makeService();
      expect(service.parseJson<{ a: number }>('bla {"a": 1} bla')).toEqual({
        a: 1,
      });
    });

    it('extracts a JSON array', async () => {
      const service = await makeService();
      expect(service.parseJson<number[]>('resultado: [1,2,3]')).toEqual([
        1, 2, 3,
      ]);
    });

    it('throws BadRequestException when there is no JSON', async () => {
      const service = await makeService();
      expect(() => service.parseJson('sin json')).toThrow(
        new BadRequestException('La IA devolvió una respuesta inválida'),
      );
    });

    it('throws a readable error when the JSON is cut off', async () => {
      const service = await makeService();
      expect(() => service.parseJson('{"a": {"b": 1}')).toThrow(
        new BadRequestException(
          'La IA devolvió una respuesta incompleta o con formato inválido',
        ),
      );
    });
  });
});
