import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ProspectingController } from './prospecting.controller';
import { ProspectingService } from './prospecting.service';
import { ProspectingResearchService } from './prospecting-research.service';
import { ProspectingWorker } from './prospecting-worker.service';
import { ProspectSearch, ProspectSearchSchema } from './prospect-search.schema';
import { Prospect, ProspectSchema } from './prospect.schema';
import {
  ProspectSchedule,
  ProspectScheduleSchema,
} from './prospect-schedule.schema';
import { ProspectingSchedulesService } from './prospecting-schedules.service';
import { Customer, CustomerSchema } from '../customers/customer.schema';
import { Tenant, TenantSchema } from '../tenants/tenant.schema';
import { AiModule } from '../ai/ai.module';
import { SettingsModule } from '../settings/settings.module';
import { LeadsModule } from '../leads/leads.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ProspectSearch.name, schema: ProspectSearchSchema },
      { name: Prospect.name, schema: ProspectSchema },
      { name: ProspectSchedule.name, schema: ProspectScheduleSchema },
      { name: Customer.name, schema: CustomerSchema },
      { name: Tenant.name, schema: TenantSchema },
    ]),
    AiModule,
    SettingsModule,
    LeadsModule,
  ],
  controllers: [ProspectingController],
  providers: [
    ProspectingService,
    ProspectingResearchService,
    ProspectingWorker,
    ProspectingSchedulesService,
  ],
})
export class ProspectingModule {}
