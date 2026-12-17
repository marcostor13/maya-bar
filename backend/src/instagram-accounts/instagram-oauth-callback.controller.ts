import { Controller, Get, Query, Res, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { InstagramAccountsService } from './instagram-accounts.service';
import { InstagramOAuthService } from '../instagram/instagram-oauth.service';
import { friendlyMetaError } from '../shared/meta-errors';

/**
 * Callback PÚBLICO (sin JWT) al que Meta redirige el navegador tras la autorización.
 * La identidad del tenant viaja en `state` (firmado por InstagramOAuthService.signState),
 * no en un header — el navegador llega aquí por una navegación normal, no un XHR autenticado.
 */
@Controller('instagram-accounts/oauth')
export class InstagramOAuthCallbackController {
  private readonly logger = new Logger(InstagramOAuthCallbackController.name);

  constructor(
    private accounts: InstagramAccountsService,
    private oauth: InstagramOAuthService,
    private config: ConfigService,
  ) {}

  @Get('callback')
  async callback(
    @Query('code') code: string,
    @Query('state') state: string,
    @Query('error_description') errorDescription: string,
    @Res() res: Response,
  ) {
    const frontend = (this.config.get<string>('FRONTEND_URL') || '').replace(
      /\/$/,
      '',
    );
    const redirect = (params: Record<string, string>) =>
      res.redirect(
        `${frontend}/settings?${new URLSearchParams(params).toString()}`,
      );

    if (errorDescription)
      return redirect({
        ig_oauth: 'error',
        reason: friendlyMetaError(errorDescription),
      });
    if (!code || !state)
      return redirect({
        ig_oauth: 'error',
        reason: 'Faltan parámetros de Meta',
      });

    const decoded = this.oauth.verifyState(state);
    if (!decoded)
      return redirect({
        ig_oauth: 'error',
        reason: 'Estado inválido o expirado, intenta de nuevo',
      });

    let step = 'canje del código';
    try {
      const short = await this.oauth.exchangeCodeForToken(code);
      this.logger.log(`IG OAuth: código canjeado (user_id=${short.userId})`);
      step = 'token de larga duración';
      // HU116: sin token largo no se conecta. Un token de 1 h deja la cuenta
      // "conectada" pero muda en una hora, sin que nadie se entere.
      const long = await this.oauth.exchangeForLongLivedToken(
        short.accessToken,
      );
      step = 'perfil de la cuenta';
      const profile = await this.oauth.fetchProfile(long.accessToken);
      const result = await this.accounts.connectFromOAuth(decoded.tenantId, {
        userId: profile.userId || short.userId,
        username: profile.username,
        accessToken: long.accessToken,
        expiresIn: long.expiresIn,
        oauthUserId: short.userId,
      });
      // HU118: activa en otra empresa → el usuario confirma "Mover a esta empresa".
      if (result.pendingId)
        return redirect({
          ig_oauth: 'conflict',
          pending: result.pendingId,
          ...(profile.username ? { username: profile.username } : {}),
        });
      return redirect({
        ig_oauth: 'success',
        account: String(result.account?._id ?? ''),
      });
    } catch (err) {
      this.logger.error(
        `Instagram OAuth callback error en ${step}: ${String(err)}`,
      );
      return redirect({ ig_oauth: 'error', reason: friendlyMetaError(err) });
    }
  }
}
