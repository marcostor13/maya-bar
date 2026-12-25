import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Post,
  Put,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthReq } from '../auth/permissions';
import {
  CHANNELS,
  PILLARS,
  type Channel,
  type Pillar,
} from './autopilot.schemas';
import { AutopilotService } from './autopilot.service';
import {
  APP_PROVIDERS,
  ContentOAuthService,
  type AppProvider,
  type Provider,
} from './oauth';

class ConfigDto {
  @IsOptional() @IsBoolean() enabled?: boolean;
  @IsOptional() @IsIn(['review', 'auto']) mode?: 'review' | 'auto';
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  days?: number[];
  @IsOptional()
  @IsArray()
  @IsIn(CHANNELS, { each: true })
  saturdayChannels?: Channel[];
  @IsOptional()
  @IsArray()
  @IsIn(Object.keys(PILLARS), { each: true })
  pillars?: Pillar[];
  @IsOptional()
  @ValidateIf((o: ConfigDto) => !!o.notifyEmail)
  @IsEmail()
  notifyEmail?: string;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(3)
  @Max(50)
  maxAiCallsPerDay?: number;
}

class ChannelDto {
  @IsOptional() @IsBoolean() enabled?: boolean;
  @IsOptional() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) time?: string;
  @IsOptional() @IsString() @MaxLength(200) accountId?: string;
  /** JSON con los secretos de la red; `''` borra la conexión. */
  @IsOptional() @IsString() @MaxLength(10_000) secret?: string;
  @IsOptional() @IsIn(['direct', 'inbox']) tiktokMode?: 'direct' | 'inbox';
  @IsOptional() @IsString() @MaxLength(40) privacy?: string;
  @IsOptional() @IsBoolean() reel?: boolean;
}

class AppDto {
  @IsString() @MaxLength(200) clientId: string;
  @IsOptional() @IsString() @MaxLength(500) clientSecret?: string;
}

class TopicDto {
  @IsIn(Object.keys(PILLARS)) pillar: Pillar;
  @IsString() @MaxLength(200) topic: string;
  @IsOptional() @IsString() @MaxLength(400) angle?: string;
  @IsOptional() @IsString() @MaxLength(200) keyword?: string;
}

class SlideDto {
  @IsString() @MaxLength(200) title: string;
  @IsString() @MaxLength(600) body: string;
}

class DerivativesDto {
  @IsOptional() @IsString() @MaxLength(5000) linkedin?: string;
  @IsOptional() @IsString() @MaxLength(5000) facebook?: string;
  @IsOptional() @IsString() @MaxLength(5000) instagram?: string;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(40)
  @IsString({ each: true })
  hashtags?: string[];
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => SlideDto)
  slides?: SlideDto[];
  @IsOptional() @IsString() @MaxLength(200) videoTitle?: string;
  @IsOptional() @IsString() @MaxLength(5000) videoDescription?: string;
}

class GenerateDto {
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) day?: string;
}

class PublishDto {
  @IsOptional() @IsIn(CHANNELS) channel?: Channel;
}

/** Panel del piloto automático de contenidos (HU130–HU135): solo el superadmin. */
@Controller('admin/content')
@UseGuards(JwtAuthGuard)
export class AutopilotController {
  constructor(
    private svc: AutopilotService,
    private oauth: ContentOAuthService,
  ) {}

  private only(req: AuthReq) {
    if (req.user.role !== 'SUPERADMIN') throw new ForbiddenException();
  }

  @Get('config')
  config(@Request() req: AuthReq) {
    this.only(req);
    return this.svc.view();
  }

  @Put('config')
  updateConfig(@Request() req: AuthReq, @Body() dto: ConfigDto) {
    this.only(req);
    return this.svc.updateConfig(dto);
  }

  @Put('channels/:channel')
  updateChannel(
    @Request() req: AuthReq,
    @Param('channel') ch: Channel,
    @Body() dto: ChannelDto,
  ) {
    this.only(req);
    return this.svc.updateChannel(ch, dto);
  }

  /** Qué le falta a la red para publicar; solo lee (HU138). */
  @Post('channels/:channel/check')
  checkChannel(@Request() req: AuthReq, @Param('channel') ch: Channel) {
    this.only(req);
    return this.svc.checkChannel(ch);
  }

  @Post('ai-check')
  checkAi(@Request() req: AuthReq) {
    this.only(req);
    return this.svc.checkAi();
  }

  @Put('apps/:provider')
  setApp(
    @Request() req: AuthReq,
    @Param('provider') p: AppProvider,
    @Body() dto: AppDto,
  ) {
    this.only(req);
    if (!APP_PROVIDERS.includes(p)) throw new ForbiddenException();
    return this.svc.setAppCredentials(p, dto);
  }

  /** URL de autorización para «Conectar»; el panel redirige el navegador. */
  @Get('oauth/:provider/start')
  async oauthStart(
    @Request() req: AuthReq,
    @Param('provider') p: Provider,
    @Query('mode') mode?: string,
  ) {
    this.only(req);
    return { url: await this.oauth.start(p, mode) };
  }

  @Get('topics')
  topics(@Request() req: AuthReq) {
    this.only(req);
    return this.svc.listTopics();
  }

  @Put('topics/:day')
  setTopic(
    @Request() req: AuthReq,
    @Param('day') day: string,
    @Body() dto: TopicDto,
  ) {
    this.only(req);
    return this.svc.setTopic(day, dto);
  }

  @Post('plan')
  plan(@Request() req: AuthReq) {
    this.only(req);
    return this.svc.planNext(7);
  }

  @Get('ranking')
  ranking(@Request() req: AuthReq) {
    this.only(req);
    return this.svc.ranking();
  }

  @Get('pieces')
  list(@Request() req: AuthReq) {
    this.only(req);
    return this.svc.list();
  }

  @Post('pieces')
  generate(@Request() req: AuthReq, @Body() dto: GenerateDto) {
    this.only(req);
    return this.svc.generateManual(dto.day);
  }

  @Get('pieces/:id')
  get(@Request() req: AuthReq, @Param('id') id: string) {
    this.only(req);
    return this.svc.get(id);
  }

  @Put('pieces/:id')
  update(
    @Request() req: AuthReq,
    @Param('id') id: string,
    @Body() dto: DerivativesDto,
  ) {
    this.only(req);
    return this.svc.updateDerivatives(id, dto);
  }

  @Post('pieces/:id/approve')
  approve(@Request() req: AuthReq, @Param('id') id: string) {
    this.only(req);
    return this.svc.approve(id);
  }

  @Post('pieces/:id/reject')
  reject(@Request() req: AuthReq, @Param('id') id: string) {
    this.only(req);
    return this.svc.reject(id);
  }

  @Post('pieces/:id/regenerate')
  regenerate(@Request() req: AuthReq, @Param('id') id: string) {
    this.only(req);
    return this.svc.regenerate(id);
  }

  @Post('pieces/:id/publish')
  publish(
    @Request() req: AuthReq,
    @Param('id') id: string,
    @Body() dto: PublishDto,
  ) {
    this.only(req);
    return this.svc.publishNow(id, dto.channel);
  }

  /** Pregunta a cada red si la publicación salió de verdad (HU138). */
  @Post('pieces/:id/verify')
  verify(@Request() req: AuthReq, @Param('id') id: string) {
    this.only(req);
    return this.svc.verifyPiece(id);
  }

  @Post('metrics')
  metrics(@Request() req: AuthReq) {
    this.only(req);
    return this.svc.refreshMetrics().then(() => this.svc.ranking());
  }
}
