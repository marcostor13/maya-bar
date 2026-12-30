import { AiCreditsException } from '../billing/ai-credits.service';
import { agentFailureReason } from './agent-failure';

describe('agentFailureReason (HU148)', () => {
  it.each([
    [
      'Claude API error: {"type":"authentication_error","message":"invalid x-api-key"}',
      'clave de IA',
    ],
    ['No hay API key de claude', 'clave de IA'],
    ['Claude API error: Your credit balance is too low', 'sin saldo'],
    ['OpenAI API error: insufficient_quota', 'sin saldo'],
    ['Claude API error: overloaded_error', 'saturado'],
    ['The operation was aborted due to timeout', 'saturado'],
    ['algo raro', 'no pudo generar'],
  ])('%s', (error, expected) => {
    expect(agentFailureReason(new Error(error))).toContain(expected);
  });

  it('no enseña el texto del proveedor, que puede traer la clave', () => {
    const out = agentFailureReason(
      new Error('OpenAI API error: Incorrect API key provided: sk-abc123'),
    );
    expect(out).not.toContain('sk-abc123');
  });

  it('sin créditos de la plataforma dice cómo recargar', () => {
    expect(agentFailureReason(new AiCreditsException())).toContain('créditos');
  });
});
