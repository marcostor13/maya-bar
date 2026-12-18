import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { WhatsAppAccountsController } from './whatsapp-accounts.controller';
import { WhatsAppAccountsService } from './whatsapp-accounts.service';
import {
  WhatsAppAccount,
  WhatsAppAccountSchema,
} from './whatsapp-account.schema';
import { WhatsAppModule } from '../whatsapp/whatsapp.module';
import { WaOnboardingService } from './wa-onboarding.service';
import { WaSignupEvent, WaSignupEventSchema } from './wa-signup-event.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: WhatsAppAccount.name, schema: WhatsAppAccountSchema },
      { name: WaSignupEvent.name, schema: WaSignupEventSchema },
    ]),
    WhatsAppModule,
  ],
  controllers: [WhatsAppAccountsController],
  providers: [WhatsAppAccountsService, WaOnboardingService],
  exports: [WhatsAppAccountsService, WaOnboardingService, MongooseModule],
})
export class WhatsAppAccountsModule {}
