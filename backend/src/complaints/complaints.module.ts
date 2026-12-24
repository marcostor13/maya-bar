import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { TurnstileService } from '../auth/turnstile.service';
import { MailModule } from '../mail/mail.module';
import { ComplaintSheet, ComplaintSheetSchema } from './complaint.schema';
import {
  ComplaintsAdminController,
  PublicComplaintsController,
} from './complaints.controller';
import { ComplaintsService } from './complaints.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ComplaintSheet.name, schema: ComplaintSheetSchema },
    ]),
    MailModule,
  ],
  controllers: [PublicComplaintsController, ComplaintsAdminController],
  providers: [ComplaintsService, TurnstileService],
})
export class ComplaintsModule {}
