import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { ScheduleModule } from '@nestjs/schedule';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { MessageTemplatesModule } from './message-templates/message-templates.module';
import { EmailTemplatesModule } from './email-templates/email-templates.module';
import { SmsModule } from './sms/sms.module';
import { LinksModule } from './links/links.module';
import { ResendModule } from './resend/resend.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { TenantsModule } from './tenants/tenants.module';
import { LocalsModule } from './locals/locals.module';
import { MenuModule } from './menu/menu.module';
import { OrdersModule } from './orders/orders.module';
import { ReservationsModule } from './reservations/reservations.module';
import { MailModule } from './mail/mail.module';
import { EventsModule } from './events/events.module';
import { UploadModule } from './upload/upload.module';
import { CustomersModule } from './customers/customers.module';
import { CampaignsModule } from './campaigns/campaigns.module';
import { WhatsAppModule } from './whatsapp/whatsapp.module';
import { ApiAccessModule } from './api-access/api-access.module';
import { SettingsModule } from './settings/settings.module';
import { ListsModule } from './lists/lists.module';
import { DemoModule } from './demo/demo.module';
import { VisitsModule } from './visits/visits.module';
import { ImpulsadorModule } from './impulsador/impulsador.module';
import { WhatsAppAccountsModule } from './whatsapp-accounts/whatsapp-accounts.module';
import { InstagramAccountsModule } from './instagram-accounts/instagram-accounts.module';
import { ChannelHealthModule } from './channel-health/channel-health.module';
import { MessengerAccountsModule } from './messenger-accounts/messenger-accounts.module';
import { AiAlertsModule } from './ai/alerts/ai-alerts.module';
import { AiAgentsModule } from './ai-agents/ai-agents.module';
import { ConversationsModule } from './conversations/conversations.module';
import { LeadsModule } from './leads/leads.module';
import { SharedModule } from './shared/shared.module';
import { WhatsAppTemplatesModule } from './whatsapp-templates/whatsapp-templates.module';
import { ContactImportModule } from './contact-import/contact-import.module';
import { FormsModule } from './forms/forms.module';
import { RolesModule } from './roles/roles.module';
import { PushModule } from './push/push.module';
import { SuppressionModule } from './suppression/suppression.module';
import { NotificationsModule } from './notifications/notifications.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { RecoveryModule } from './recovery/recovery.module';
import { ConversionsModule } from './conversions/conversions.module';
import { ProspectingModule } from './prospecting/prospecting.module';
import { EmailAccountsModule } from './email-accounts/email-accounts.module';
import { CalendarModule } from './calendar/calendar.module';
import { BillingModule } from './billing/billing.module';
import { BillingAdminModule } from './billing-admin/billing-admin.module';
import { SeoModule } from './seo/seo.module';
import { ContentAutopilotModule } from './content-autopilot/autopilot.module';
import { LegalPagesModule } from './legal-pages/legal-pages.module';
import { ComplaintsModule } from './complaints/complaints.module';
import { AutomationsModule } from './automations/automations.module';
import { RoutingModule } from './routing/routing.module';
import { AuditModule } from './audit/audit.module';
import { ReportsModule } from './reports/reports.module';
import { EventTicketsModule } from './event-tickets/event-tickets.module';
import { QuotesModule } from './quotes/quotes.module';
import { WebchatModule } from './webchat/webchat.module';
import { ScoringModule } from './scoring/scoring.module';
import { AgencyModule } from './agency/agency.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // Tareas periódicas: hoy solo los recordatorios de seguimiento.
    ScheduleModule.forRoot(),
    SharedModule,
    WhatsAppTemplatesModule,
    ContactImportModule,
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        uri: configService.get<string>('MONGODB_URI'),
      }),
      inject: [ConfigService],
    }),
    AuthModule,
    UsersModule,
    TenantsModule,
    LocalsModule,
    MenuModule,
    OrdersModule,
    ReservationsModule,
    MailModule,
    EventsModule,
    UploadModule,
    CustomersModule,
    CampaignsModule,
    WhatsAppModule,
    SettingsModule,
    DemoModule,
    ListsModule,
    VisitsModule,
    ImpulsadorModule,
    WhatsAppAccountsModule,
    InstagramAccountsModule,
    ChannelHealthModule,
    MessengerAccountsModule,
    AiAlertsModule,
    AiAgentsModule,
    ConversationsModule,
    LeadsModule,
    ConversionsModule,
    FormsModule,
    RolesModule,
    PushModule,
    SuppressionModule,
    NotificationsModule,
    DashboardModule,
    RecoveryModule,
    ProspectingModule,
    EmailAccountsModule,
    CalendarModule,
    MessageTemplatesModule,
    EmailTemplatesModule,
    SmsModule,
    LinksModule,
    ResendModule,
    ApiAccessModule,
    BillingModule,
    BillingAdminModule,
    SeoModule,
    ContentAutopilotModule,
    LegalPagesModule,
    ComplaintsModule,
    AutomationsModule,
    RoutingModule,
    AuditModule,
    ReportsModule,
    EventTicketsModule,
    QuotesModule,
    WebchatModule,
    ScoringModule,
    AgencyModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
