import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { ConversionsService } from './conversions.service';
import { PlatformSalesService } from './platform-sales.service';
import { MetaAudienceService } from './meta-audience.service';
import { MetaAudienceController } from './meta-audience.controller';
import { Lead, LeadSchema } from '../leads/lead.schema';
import { ConversionsController } from './conversions.controller';
import {
  ConversionEvent,
  ConversionEventSchema,
} from './conversion-event.schema';
import {
  Conversation,
  ConversationSchema,
} from '../conversations/conversation.schema';
import { Customer, CustomerSchema } from '../customers/customer.schema';
import {
  WhatsAppAccount,
  WhatsAppAccountSchema,
} from '../whatsapp-accounts/whatsapp-account.schema';

/**
 * Se importan los esquemas de conversaciones, contactos y cuentas de WhatsApp
 * (para el envío a Meta), no sus módulos: aquí
 * solo se leen para resolver de qué anuncio salió el cliente, y traer los
 * módulos enteros crearía un ciclo (oportunidades → conversiones → …).
 */
import {
  MessengerAccount,
  MessengerAccountSchema,
} from '../messenger-accounts/messenger-account.schema';
@Module({
  imports: [
    ConfigModule,
    MongooseModule.forFeature([
      { name: ConversionEvent.name, schema: ConversionEventSchema },
      { name: Conversation.name, schema: ConversationSchema },
      { name: Customer.name, schema: CustomerSchema },
      { name: WhatsAppAccount.name, schema: WhatsAppAccountSchema },
      { name: MessengerAccount.name, schema: MessengerAccountSchema },
      // Compradores del público de Meta Ads (HU113).
      { name: Lead.name, schema: LeadSchema },
    ]),
  ],
  controllers: [ConversionsController, MetaAudienceController],
  providers: [ConversionsService, PlatformSalesService, MetaAudienceService],
  exports: [ConversionsService],
})
export class ConversionsModule {}
