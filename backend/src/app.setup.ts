import type { NestExpressApplication } from '@nestjs/platform-express';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NextFunction, Request, Response } from 'express';
import { AllExceptionsFilter } from './shared/http-exception.filter';
import { ShortDomainMiddleware } from './links/redirect.controller';

import { isPanelOrigin } from './agency/white-label';

/** Rutas públicas que aceptan cualquier origen. */
const PUBLIC_CORS_PREFIXES = [
  '/public/forms',
  '/public/events',
  '/public/landing-domains',
  // Chat web (HU69): lo llama el widget desde el sitio de la empresa; el dominio lo valida el servicio.
  '/public/webchat',
];

/**
 * Todo lo que se le monta a la app entre crearla y ponerla a escuchar. Vive
 * aparte de `main.ts` para que las pruebas e2e arranquen exactamente la misma
 * aplicación (mismos pipes, filtro, CORS y middleware) y no una copia que se
 * desincronice.
 */
export function configureApp(app: NestExpressApplication): void {
  // La API corre detrás de un único proxy (Traefik en Coolify). Sin esto
  // `req.ip` es la IP de Traefik y el límite por IP de /auth sería uno solo
  // para todo el mundo. Con 1 se toma la IP que añadió Traefik, no la que
  // pueda inventarse el cliente en X-Forwarded-For.
  app.set('trust proxy', 1);

  // El límite por defecto (100 kB) se queda corto para una plantilla de email
  // con su diseño y su HTML compilado.
  app.useBodyParser('json', { limit: '2mb' });

  // Links cortos en dominio propio: se resuelven por `Host` antes que
  // cualquier ruta, porque en ese dominio la API no existe.
  const shortDomains = app.get(ShortDomainMiddleware);
  app.use((req: Request, res: Response, next: NextFunction) => {
    // Un fallo aquí no debe tumbar la API: se sigue con la ruta normal.
    shortDomains.use(req, res, next).catch(() => {
      if (!res.headersSent) next();
    });
  });
  // La API no es un sitio: que Google no la indexe. Sin esto, la raíz de
  // api.mayacrm.site salía en Search Console como "Soft 404". Va después de los
  // links cortos, que no pasan por aquí.
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    next();
  });
  app
    .getHttpAdapter()
    .get('/robots.txt', (_req: Request, res: Response) =>
      res.type('text/plain').send('User-agent: *\nDisallow: /\n'),
    );
  const configService = app.get(ConfigService);

  // whitelist recorta propiedades sin decorador en el DTO (protege contra mass-assignment
  // en services que hacen `$set: dto`). Sin forbidNonWhitelisted: el frontend envía objetos
  // completos (_id, createdAt, ...) en varios PATCH y deben recortarse sin error.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new AllExceptionsFilter());

  // La API pública de formularios se embebe en landings de terceros, así que
  // debe aceptar cualquier origen. Va ANTES de enableCors: el middleware de
  // `cors` no pisa la cabecera si el origen no está en su lista blanca.
  app.use((req: Request, res: Response, next: NextFunction) => {
    // También la landing de eventos: con dominio propio (HU25) llama a la API
    // desde un origen que no está en la lista blanca.
    if (!PUBLIC_CORS_PREFIXES.some((p) => req.originalUrl.startsWith(p)))
      return next();
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin ?? '*');
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    // Se reflejan las cabeceras pedidas: con sesión abierta el interceptor
    // añade `Authorization` y, si no se acepta, el navegador bloquea la landing.
    res.setHeader(
      'Access-Control-Allow-Headers',
      req.headers['access-control-request-headers'] ??
        'Content-Type, Authorization',
    );
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  const corsOrigins = configService.get<string>('CORS_ORIGINS');
  const frontendUrl = configService.get<string>('FRONTEND_URL');

  // La app nativa (Capacitor) no manda el dominio del sitio como origen: con
  // `androidScheme: 'https'` el WebView se identifica como `https://localhost`.
  // Se añaden SIEMPRE, también cuando CORS_ORIGINS está fijado, o la app
  // arranca pero ninguna petición pasa.
  const nativeAppOrigins = ['https://localhost', 'capacitor://localhost'];

  const configuredOrigins = corsOrigins
    ? corsOrigins
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean)
    : frontendUrl
      ? [
          frontendUrl,
          'http://localhost:4200',
          'https://mayacrm.site',
          'https://www.mayacrm.site',
        ]
      : null;

  const allowed = configuredOrigins
    ? new Set([...configuredOrigins, ...nativeAppOrigins])
    : null;
  app.enableCors({
    // Además de la lista fija, el dominio de panel de cada agencia (HU72).
    origin: allowed
      ? (
          origin: string | undefined,
          cb: (err: Error | null, ok?: boolean) => void,
        ) => cb(null, !origin || allowed.has(origin) || isPanelOrigin(origin))
      : true,
    credentials: true,
  });
}
