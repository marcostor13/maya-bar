import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthReq } from '../auth/permissions';
import { SeoDraftsService } from './seo-drafts.service';
import type { GuidePage } from './seo.schemas';

class GuidePageDto implements Partial<GuidePage> {
  @IsOptional() @IsString() @MaxLength(200) title?: string;
  @IsOptional() @IsString() @MaxLength(400) description?: string;
  @IsOptional() @IsString() @MaxLength(300) h1?: string;
  @IsOptional() @IsString() @MaxLength(2000) answer?: string;
  @IsOptional()
  @IsArray()
  @IsObject({ each: true })
  sections?: GuidePage['sections'];
  @IsOptional()
  @IsArray()
  @IsObject({ each: true })
  faqs?: GuidePage['faqs'];
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  related?: string[];
}

class UpdateDraftDto {
  @IsOptional() @IsString() @MaxLength(120) slug?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => GuidePageDto)
  page?: GuidePageDto;
}

/** Guías en borrador (HU104): solo el superadmin. */
@Controller('admin/seo/drafts')
@UseGuards(JwtAuthGuard)
export class SeoDraftsController {
  constructor(private drafts: SeoDraftsService) {}

  private only(req: AuthReq) {
    if (req.user.role !== 'SUPERADMIN') throw new ForbiddenException();
  }

  @Get()
  list(@Request() req: AuthReq) {
    this.only(req);
    return this.drafts.list();
  }

  @Post()
  generate(@Request() req: AuthReq) {
    this.only(req);
    return this.drafts.generateManual();
  }

  @Patch(':id')
  update(
    @Request() req: AuthReq,
    @Param('id') id: string,
    @Body() body: UpdateDraftDto,
  ) {
    this.only(req);
    return this.drafts.update(id, body);
  }

  @Post(':id/publish')
  publish(@Request() req: AuthReq, @Param('id') id: string) {
    this.only(req);
    return this.drafts.publish(id);
  }

  @Post(':id/reject')
  reject(@Request() req: AuthReq, @Param('id') id: string) {
    this.only(req);
    return this.drafts.setStatus(id, 'rejected');
  }

  @Post(':id/restore')
  restore(@Request() req: AuthReq, @Param('id') id: string) {
    this.only(req);
    return this.drafts.setStatus(id, 'draft');
  }
}

/** Guías publicadas, para el SSR del sitio (HU104). Públicas. */
@Controller('public/seo/guides')
export class PublicGuidesController {
  constructor(private drafts: SeoDraftsService) {}

  @Get()
  list() {
    return this.drafts.published();
  }

  @Get(':slug')
  one(@Param('slug') slug: string) {
    return this.drafts.publishedBySlug(slug);
  }
}
