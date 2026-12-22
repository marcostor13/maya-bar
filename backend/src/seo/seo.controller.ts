import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Post,
  Put,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthReq } from '../auth/permissions';
import { SeoService } from './seo.service';

class SeoConfigDto {
  /** `''` vuelve al destino por defecto. */
  @IsOptional()
  @ValidateIf((o: SeoConfigDto) => !!o.notifyEmail)
  @IsEmail()
  notifyEmail?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(40)
  questionsPerDay?: number;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  gscProperty?: string;

  /** JSON de la cuenta de servicio de Google; `''` la borra. */
  @IsOptional()
  @IsString()
  @MaxLength(10_000)
  gscCredentials?: string;
}

/** Panel de SEO/GEO (HU103): solo el superadmin. */
@Controller('admin/seo')
@UseGuards(JwtAuthGuard)
export class SeoController {
  constructor(private seo: SeoService) {}

  private only(req: AuthReq) {
    if (req.user.role !== 'SUPERADMIN') throw new ForbiddenException();
  }

  @Get('runs')
  runs(@Request() req: AuthReq, @Query('limit') limit?: string) {
    this.only(req);
    return this.seo.listRuns(Number(limit) || 30);
  }

  @Post('run')
  run(@Request() req: AuthReq) {
    this.only(req);
    return this.seo.runManual();
  }

  /** Search Console no acepta cuentas de servicio como usuarias: se verifican por DNS. */
  @Post('gsc/verification-token')
  gscToken(@Request() req: AuthReq) {
    this.only(req);
    return this.seo.gscVerificationToken();
  }

  @Post('gsc/verify')
  gscVerify(@Request() req: AuthReq) {
    this.only(req);
    return this.seo.gscVerify();
  }

  @Get('config')
  config(@Request() req: AuthReq) {
    this.only(req);
    return this.seo.publicConfig();
  }

  @Put('config')
  update(@Request() req: AuthReq, @Body() body: SeoConfigDto) {
    this.only(req);
    return this.seo.updateConfig(body);
  }
}
