import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { WA_SIGNUP_EVENTS } from '../wa-signup-event.schema';

const META_ID = /^\d{1,30}$/;
const PIN = /^\d{6}$/;

/** Evento del popup de Embedded Signup que manda el navegador (HU125). */
export class WaSignupEventDto {
  @IsIn(WA_SIGNUP_EVENTS)
  event: (typeof WA_SIGNUP_EVENTS)[number];

  @IsOptional() @IsString() @MaxLength(80) step?: string;
  @IsOptional() @IsString() @MaxLength(300) errorMessage?: string;
  @IsOptional() @IsString() @MaxLength(40) errorCode?: string;
  @IsOptional() @Matches(META_ID) wabaId?: string;
  @IsOptional() @Matches(META_ID) phoneNumberId?: string;
  @IsOptional() @Matches(META_ID) businessId?: string;
  @IsOptional() @IsBoolean() coexistence?: boolean;
}

export class WaOAuthConnectDto {
  @IsString() @IsNotEmpty() @MaxLength(2000) code: string;
  @Matches(META_ID) wabaId: string;
  @IsOptional() @Matches(META_ID) phoneNumberId?: string;
  @IsOptional() @IsBoolean() coexistence?: boolean;
  @IsOptional()
  @Matches(PIN, { message: 'El PIN son 6 dígitos' })
  pin?: string;
}

export class WaSetupRetryDto {
  @IsOptional()
  @Matches(PIN, { message: 'El PIN son 6 dígitos' })
  pin?: string;
}
