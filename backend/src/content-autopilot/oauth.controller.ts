import { Controller, Get, Logger, Param, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ContentOAuthService, PROVIDERS, type Provider } from './oauth';

/**
 * Callback PÚBLICO (sin JWT) del «Conectar» del piloto automático: la red
 * redirige aquí el navegador. La autorización viaja en `state`, firmado y con
 * vencimiento, que solo emite el superadmin desde el panel.
 */
@Controller('content-oauth')
export class ContentOAuthCallbackController {
  private readonly logger = new Logger(ContentOAuthCallbackController.name);

  constructor(private readonly oauth: ContentOAuthService) {}

  @Get(':provider/callback')
  async callback(
    @Param('provider') provider: string,
    @Query('code') code: string,
    @Query('state') state: string,
    @Query('error') error: string,
    @Query('error_description') errorDescription: string,
    @Res() res: Response,
  ) {
    const back = (q: Record<string, string>) =>
      res.redirect(this.oauth.panelUrl(q));
    if (!PROVIDERS.includes(provider as Provider))
      return back({ oauth: 'error', reason: 'Red desconocida' });
    const st = this.oauth.verifyState(state, provider);
    if (!st)
      return back({
        oauth: 'error',
        provider,
        reason:
          'La autorización venció o no es válida: vuelve a pulsar Conectar',
      });
    if (error || !code)
      return back({
        oauth: 'error',
        provider,
        reason: (errorDescription || error || 'Autorización cancelada').slice(
          0,
          200,
        ),
      });
    try {
      const name = await this.oauth.finish(provider as Provider, code, st);
      return back({ oauth: 'ok', provider, account: name.slice(0, 120) });
    } catch (e) {
      const msg = (e as Error).message || String(e);
      this.logger.warn(`[contenido] conectar ${provider}: ${msg}`);
      return back({ oauth: 'error', provider, reason: msg.slice(0, 200) });
    }
  }
}
