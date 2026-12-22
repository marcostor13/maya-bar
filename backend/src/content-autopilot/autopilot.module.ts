import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MailModule } from '../mail/mail.module';
import { SeoModule } from '../seo/seo.module';
import { Tenant, TenantSchema } from '../tenants/tenant.schema';
import { UploadModule } from '../upload/upload.module';
import { ContentOAuthCallbackController } from './oauth.controller';
import { ContentOAuthService } from './oauth';
import { AutopilotController } from './autopilot.controller';
import {
  ContentConfig,
  ContentConfigSchema,
  ContentPiece,
  ContentPieceSchema,
  ContentTopic,
  ContentTopicSchema,
} from './autopilot.schemas';
import { AutopilotService } from './autopilot.service';
import { ContentWriter } from './content-writer';

/** Piloto automático de contenidos para el blog y las redes (HU130–HU135). */
@Module({
  imports: [
    MailModule,
    SeoModule,
    UploadModule,
    MongooseModule.forFeature([
      { name: ContentConfig.name, schema: ContentConfigSchema },
      { name: ContentTopic.name, schema: ContentTopicSchema },
      { name: ContentPiece.name, schema: ContentPieceSchema },
      { name: Tenant.name, schema: TenantSchema },
    ]),
  ],
  controllers: [AutopilotController, ContentOAuthCallbackController],
  providers: [AutopilotService, ContentWriter, ContentOAuthService],
})
export class ContentAutopilotModule {}
