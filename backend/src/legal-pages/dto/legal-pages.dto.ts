import {
  IsBoolean,
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateLegalProfileDto {
  @IsString()
  @IsNotEmpty({ message: 'La razón social es obligatoria' })
  @MaxLength(160)
  legalName: string;

  @IsOptional()
  @Matches(/^(\d{11})?$/, { message: 'El RUC debe tener 11 dígitos' })
  ruc?: string;

  @IsString()
  @IsNotEmpty({ message: 'La dirección es obligatoria' })
  @MaxLength(240)
  address: string;

  @IsEmail({}, { message: 'El correo de privacidad no es válido' })
  @MaxLength(160)
  privacyEmail: string;

  @IsOptional()
  @IsUrl(
    { protocols: ['http', 'https'], require_protocol: true },
    { message: 'El sitio web debe empezar por https://' },
  )
  @MaxLength(240)
  website?: string;

  @IsInt()
  @Min(1)
  @Max(120)
  retentionMonths: number;

  /** Publicar las páginas. */
  @IsBoolean()
  enabled: boolean;

  /** "Revisé el texto y lo adopto como mío": obligatorio para publicar. */
  @IsOptional()
  @IsBoolean()
  accepted?: boolean;
}

export class CreateDeletionRequestDto {
  @IsOptional()
  @IsString()
  @MaxLength(32)
  phone?: string;

  @IsOptional()
  @IsEmail({}, { message: 'El correo no es válido' })
  @MaxLength(160)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4096)
  captchaToken?: string;
}

export class RejectDeletionRequestDto {
  @IsString()
  @IsNotEmpty({ message: 'Indica el motivo' })
  @MaxLength(500)
  reason: string;
}
