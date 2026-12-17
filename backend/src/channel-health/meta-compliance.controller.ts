import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { parseSignedRequest } from '../shared/meta-signed-request';
import { MetaComplianceService, MetaPlatform } from './meta-compliance.service';

type SignedBody = { signed_request?: string };

/**
 * Rutas PÚBLICAS que Meta llama con un `signed_request` (HU117). Se configuran en
 * el panel de la app: Instagram → Configuración de la API (con `?platform=instagram`)
 * y Facebook Login → Configuración.
 *
 *   {PUBLIC_API_URL}/meta/deauthorize?platform=instagram|facebook
 *   {PUBLIC_API_URL}/meta/data-deletion?platform=instagram|facebook
 */
@Controller('meta')
export class MetaComplianceController {
  constructor(private compliance: MetaComplianceService) {}

  /** Valida la firma con el secreto de la app que corresponde a la plataforma. */
  private verify(platform: string | undefined, body: SignedBody) {
    const p: MetaPlatform = platform === 'instagram' ? 'instagram' : 'facebook';
    const secrets =
      p === 'instagram'
        ? [process.env.INSTAGRAM_APP_SECRET, process.env.FACEBOOK_APP_SECRET]
        : [process.env.FACEBOOK_APP_SECRET];
    const req = parseSignedRequest(body?.signed_request, secrets);
    if (!req) throw new BadRequestException('signed_request inválido');
    return { platform: p, userId: req.user_id };
  }

  @Post('deauthorize')
  @HttpCode(200)
  async deauthorize(
    @Query('platform') platform: string,
    @Body() body: SignedBody,
  ) {
    const { platform: p, userId } = this.verify(platform, body);
    await this.compliance.deauthorize(p, userId);
    return { success: true };
  }

  @Post('data-deletion')
  @HttpCode(200)
  dataDeletion(@Query('platform') platform: string, @Body() body: SignedBody) {
    const { platform: p, userId } = this.verify(platform, body);
    return this.compliance.requestDeletion(p, userId);
  }

  /** Página pública de estado que Meta muestra al usuario. */
  @Get('data-deletion/:code')
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Cache-Control', 'no-store')
  async status(@Param('code') code: string) {
    const row = await this.compliance.status(code);
    if (!row)
      throw new NotFoundException('Código de confirmación no encontrado');
    const when = row.createdAt
      ? row.createdAt.toLocaleString('es-PE', { timeZone: 'America/Lima' })
      : '';
    return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Solicitud de borrado · Maya CRM</title><meta name="robots" content="noindex"><style>body{font-family:Inter,system-ui,sans-serif;background:#FAFAFA;color:#0F172A;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0}main{background:#fff;border-radius:24px;padding:32px;max-width:440px;box-shadow:0 20px 50px rgba(15,23,42,.08)}h1{font-size:20px;margin:0 0 12px}p{font-size:14px;line-height:1.6;color:#475569}code{background:#F1F5F9;padding:2px 8px;border-radius:6px}</style></head><body><main><h1>Solicitud de borrado completada</h1><p>Código: <code>${code}</code></p><p>Recibida el ${when}. Maya CRM ya eliminó los accesos y los datos de perfil de tu cuenta de ${row.platform === 'instagram' ? 'Instagram' : 'Facebook'}, y dejó de usarla.</p><p>Las conversaciones con clientes pertenecen a la empresa que las atendió; para borrarlas, escríbele a esa empresa o revisa su página de privacidad.</p></main></body></html>`;
  }
}
