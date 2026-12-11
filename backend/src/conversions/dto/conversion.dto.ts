import {
  IsEmail,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import type { ConversionEventType } from '../conversion-event.schema';

/** El chat iniciado lo reporta solo el webhook: a mano no tiene sentido. */
const MANUAL_EVENTS = ['lead', 'schedule', 'purchase'] as const;

/** Conversión reportada a mano desde la plataforma (cobros fuera del CRM). */
export class ReportConversionDto {
  @IsIn(MANUAL_EVENTS)
  event: Exclude<ConversionEventType, 'conversation'>;

  /** Contacto del CRM; si no se manda, se busca por teléfono. */
  @IsOptional()
  @IsString()
  customerId?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  value?: number;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
