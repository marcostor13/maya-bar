import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  InstagramAccount,
  InstagramAccountSchema,
} from '../instagram-accounts/instagram-account.schema';
import {
  MessengerAccount,
  MessengerAccountSchema,
} from '../messenger-accounts/messenger-account.schema';
import {
  WhatsAppAccount,
  WhatsAppAccountSchema,
} from '../whatsapp-accounts/whatsapp-account.schema';
import { User, UserSchema } from '../users/user.schema';
import { InstagramModule } from '../instagram/instagram.module';
import { MailModule } from '../mail/mail.module';
import { MetaTokenHealthService } from './meta-token-health.service';
import { MetaComplianceService } from './meta-compliance.service';
import { MetaComplianceController } from './meta-compliance.controller';
import { ChannelsController } from './channels.controller';
import { AdminChannelsHealthController } from './admin-channels-health.controller';
import { ChannelsHealthService } from './channels-health.service';
import { Tenant, TenantSchema } from '../tenants/tenant.schema';
import {
  ChannelOAuthPending,
  ChannelOAuthPendingSchema,
  ChannelOAuthPendingService,
} from './channel-oauth-pending';
import {
  Conversation,
  ConversationSchema,
} from '../conversations/conversation.schema';
import { Message, MessageSchema } from '../conversations/message.schema';
import {
  MetaDataDeletion,
  MetaDataDeletionSchema,
} from './meta-data-deletion.schema';

/** Salud de los accesos a Meta (HU116). Global: la usan la Bandeja y las cuentas. */
@Global()
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: InstagramAccount.name, schema: InstagramAccountSchema },
      { name: MessengerAccount.name, schema: MessengerAccountSchema },
      { name: WhatsAppAccount.name, schema: WhatsAppAccountSchema },
      { name: User.name, schema: UserSchema },
      { name: MetaDataDeletion.name, schema: MetaDataDeletionSchema },
      { name: ChannelOAuthPending.name, schema: ChannelOAuthPendingSchema },
      { name: Conversation.name, schema: ConversationSchema },
      { name: Message.name, schema: MessageSchema },
      { name: Tenant.name, schema: TenantSchema },
    ]),
    InstagramModule,
    MailModule,
  ],
  controllers: [
    MetaComplianceController,
    ChannelsController,
    AdminChannelsHealthController,
  ],
  providers: [
    MetaTokenHealthService,
    MetaComplianceService,
    ChannelOAuthPendingService,
    ChannelsHealthService,
  ],
  exports: [MetaTokenHealthService, ChannelOAuthPendingService],
})
export class ChannelHealthModule {}
