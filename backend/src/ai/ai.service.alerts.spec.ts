import { BadRequestException } from '@nestjs/common';
import { AiService } from './ai.service';

function setup(chat: jest.Mock) {
  const env: Record<string, string> = {
    CLAUDE_API_KEY: 'c',
    OPENAI_API_KEY: 'o',
  };
  const alerts = {
    ok: jest.fn(),
    fail: jest.fn(),
    watch: jest.fn((_: unknown, run: () => Promise<string>) => run()),
  };
  const svc = new AiService(
    { get: (k: string) => env[k] } as never,
    { chat, chatWithTools: jest.fn(), listModels: jest.fn() },
    undefined,
    undefined,
    undefined,
    alerts as never,
  );
  return { svc, alerts };
}
const limit = new BadRequestException(
  'Claude API error: You have reached your specified API usage limits.',
);
const msgs = [{ role: 'user' as const, content: 'x' }];

describe('AiService: aviso de caída (HU150)', () => {
  it('C2, R8: el tope de gasto pasa a otro proveedor y avisa quién respondió', async () => {
    const { svc, alerts } = setup(
      jest.fn().mockRejectedValueOnce(limit).mockResolvedValue('hola'),
    );
    await expect(svc.chatMessages(msgs)).resolves.toBe('hola');
    expect(alerts.fail).toHaveBeenCalledTimes(1);
    expect(alerts.fail).toHaveBeenCalledWith(
      expect.objectContaining({ provider: 'claude', source: 'credits' }),
      limit,
      'openai',
    );
    expect(alerts.ok).toHaveBeenCalledWith(
      expect.objectContaining({ provider: 'openai' }),
      expect.any(Date),
    );
  });

  it('si fallan todos avisa de cada uno, sin sustituto', async () => {
    const { svc, alerts } = setup(jest.fn().mockRejectedValue(limit));
    await expect(svc.chat('x')).rejects.toBe(limit);
    expect(alerts.fail.mock.calls.map((c) => (c as unknown[])[2])).toEqual([
      undefined,
      undefined,
    ]);
  });

  it('con proveedor fijo dice de qué empresa y de qué agente es', async () => {
    const { svc, alerts } = setup(jest.fn().mockResolvedValue('hola'));
    await svc.chatMessages(msgs, {
      provider: 'openai',
      model: 'gpt-x',
      apiKeys: { openai: 'propia' },
      use: 'Agente «Ana»',
      meter: { tenantId: 't1', action: 'agent_reply' },
    });
    expect(alerts.watch).toHaveBeenCalledWith(
      {
        provider: 'openai',
        model: 'gpt-x',
        source: 'byok',
        tenantId: 't1',
        use: 'Agente «Ana»',
      },
      expect.any(Function),
    );
  });
});
