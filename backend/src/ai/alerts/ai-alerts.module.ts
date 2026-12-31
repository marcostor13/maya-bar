import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MailModule } from '../../mail/mail.module';
import { Tenant, TenantSchema } from '../../tenants/tenant.schema';
import { User, UserSchema } from '../../users/user.schema';
import { AiAlertsService } from './ai-alerts.service';
import { AiIncident, AiIncidentSchema } from './ai-incident.schema';

/** Global: cualquier servicio que llame a una IA puede avisar de su caída. */
@Global()
@Module({
  imports: [
    MailModule,
    MongooseModule.forFeature([
      { name: AiIncident.name, schema: AiIncidentSchema },
      { name: Tenant.name, schema: TenantSchema },
      { name: User.name, schema: UserSchema },
    ]),
  ],
  providers: [AiAlertsService],
  exports: [AiAlertsService],
})
export class AiAlertsModule {}
