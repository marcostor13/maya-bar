import { BadRequestException } from '@nestjs/common';
import { AiCreditsException } from '../../billing/ai-credits.service';
import {
  classifyAiFailure,
  redactAiError,
  withProviderStatus,
} from './ai-failure';

const fail = (msg: string, status: number) =>
  withProviderStatus(new BadRequestException(msg), status);

describe('classifyAiFailure (HU150)', () => {
  it.each([
    [
      'Claude API error: {"type":"error","error":{"type":"invalid_request_error","message":"You have reached your specified API usage limits. You will regain access on 2027-01-01 at 00:00 UTC."}}',
      400,
      'limit',
    ],
    [
      'Claude API error: {"error":{"type":"invalid_request_error","message":"You have reached your specified workspace API usage limits."}}',
      400,
      'limit',
    ],
    [
      'Claude API error: {"error":{"type":"invalid_request_error","message":"Your credit balance is too low to access the Anthropic API."}}',
      400,
      'credit',
    ],
    [
      'Claude API error: {"error":{"type":"authentication_error","message":"invalid x-api-key"}}',
      401,
      'auth',
    ],
    ['Claude API error: {"error":{"type":"overloaded_error"}}', 529, 'busy'],
    [
      `openai API error: {"error":{"message":"Function tools conflict with the default 'reasoning_effort'. Set it to 'none'."}}`,
      400,
      'request',
    ],
    [
      'openai API error: {"error":{"message":"You exceeded your current quota","code":"insufficient_quota"}}',
      429,
      'credit',
    ],
    [
      'openai API error: {"error":{"message":"Rate limit reached"}}',
      429,
      'busy',
    ],
    [
      'openai API error: {"error":{"message":"The model `gpt-x` does not exist or you do not have access to it.","code":"model_not_found"}}',
      404,
      'model',
    ],
    [
      'deepseek API error: {"error":{"message":"Insufficient Balance"}}',
      402,
      'credit',
    ],
    ['openai API error: <html>Bad gateway</html>', 502, 'busy'],
  ])('%s → %s', (msg, status, kind) => {
    expect(classifyAiFailure(fail(msg, status))).toBe(kind);
  });

  it('un 429 que habla de facturación es saturación, no falta de saldo', () => {
    expect(
      classifyAiFailure(
        fail(
          'openai API error: Rate limit reached for requests per min. Add a payment method at /account/billing',
          429,
        ),
        'openai',
      ),
    ).toBe('busy');
  });

  it('un 403 sobre un recurso no invalida toda la clave', () => {
    expect(
      classifyAiFailure(
        fail(
          'Claude API error: {"type":"permission_error","message":"Your API key does not have permission to use the specified resource."}',
          403,
        ),
      ),
    ).toBe('request');
  });

  it('Gemini: clave inválida avisa; su límite por minuto es pasajero', () => {
    expect(
      classifyAiFailure(
        fail('Gemini API error: {"message":"API key not valid."}', 400),
        'gemini',
      ),
    ).toBe('auth');
    expect(
      classifyAiFailure(
        fail('Gemini API error: You exceeded your current quota', 429),
        'gemini',
      ),
    ).toBe('busy');
  });

  it('reconoce los errores del SDK de Anthropic y los de red', () => {
    expect(
      classifyAiFailure(
        Object.assign(new Error('401 invalid x-api-key'), { status: 401 }),
      ),
    ).toBe('auth');
    expect(classifyAiFailure(new TypeError('fetch failed'))).toBe('busy');
    expect(
      classifyAiFailure(
        new DOMException(
          'The operation was aborted due to timeout',
          'TimeoutError',
        ),
      ),
    ).toBe('busy');
  });

  it('R10: créditos de Maya, falta de clave y errores propios no avisan', () => {
    expect(classifyAiFailure(new AiCreditsException())).toBeNull();
    expect(
      classifyAiFailure(
        new BadRequestException('OPENAI_API_KEY no configurada'),
      ),
    ).toBeNull();
    expect(classifyAiFailure(new Error('El modelo declinó'))).toBeNull();
  });

  it('C6: quita las claves del texto que va al log', () => {
    const out = redactAiError(
      new Error(
        'Incorrect API key provided: sk-proj-ab*****WXYZ y AIzaSyD-123 ?key=abc123',
      ),
    );
    expect(out).not.toMatch(/WXYZ|SyD|abc123/);
  });
});
