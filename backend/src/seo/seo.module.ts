import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MailModule } from '../mail/mail.module';
import { GeoClient } from './geo.client';
import { GscClient } from './gsc.client';
import { SeoController } from './seo.controller';
import { GuideWriter } from './guide-writer';
import {
  PublicGuidesController,
  SeoDraftsController,
} from './seo-drafts.controller';
import { SeoDraftsService } from './seo-drafts.service';
import {
  SeoConfig,
  SeoConfigSchema,
  SeoDraft,
  SeoDraftSchema,
  SeoRun,
  SeoRunSchema,
} from './seo.schemas';
import { SeoService } from './seo.service';

/** Monitoreo diario de SEO y GEO (HU103). */
@Module({
  imports: [
    MailModule,
    MongooseModule.forFeature([
      { name: SeoRun.name, schema: SeoRunSchema },
      { name: SeoConfig.name, schema: SeoConfigSchema },
      { name: SeoDraft.name, schema: SeoDraftSchema },
    ]),
  ],
  controllers: [SeoController, SeoDraftsController, PublicGuidesController],
  providers: [SeoService, SeoDraftsService, GeoClient, GscClient, GuideWriter],
  exports: [SeoService, SeoDraftsService],
})
export class SeoModule {}
