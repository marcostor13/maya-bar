import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Tenant, TenantSchema } from '../tenants/tenant.schema';
import { Customer, CustomerSchema } from '../customers/customer.schema';
import {
  ContactActivity,
  ContactActivitySchema,
} from '../customers/contact-activity.schema';
import { Lead, LeadSchema } from '../leads/lead.schema';
import { ConversationsModule } from '../conversations/conversations.module';
import { PushModule } from '../push/push.module';
import { MailModule } from '../mail/mail.module';
import { TurnstileService } from '../auth/turnstile.service';
import {
  DataDeletionRequest,
  DataDeletionRequestSchema,
} from './data-deletion-request.schema';
import { LegalPagesService } from './legal-pages.service';
import {
  LegalPagesController,
  PublicLegalController,
} from './legal-pages.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Tenant.name, schema: TenantSchema },
      { name: DataDeletionRequest.name, schema: DataDeletionRequestSchema },
      { name: Customer.name, schema: CustomerSchema },
      { name: ContactActivity.name, schema: ContactActivitySchema },
      { name: Lead.name, schema: LeadSchema },
    ]),
    ConversationsModule,
    PushModule,
    MailModule,
  ],
  providers: [LegalPagesService, TurnstileService],
  controllers: [LegalPagesController, PublicLegalController],
})
export class LegalPagesModule {}
