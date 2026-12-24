import { Transform, Type } from 'class-transformer';
import {
  Equals,
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  COMPLAINT_TYPES,
  DOC_TYPES,
  GOOD_TYPES,
  type ComplaintType,
  type DocType,
  type GoodType,
} from '../complaint.schema';

const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );

/** Datos del Anexo I. Solo es obligatorio lo que la norma exige para no darla por no presentada. */
export class CreateComplaintDto {
  @IsIn(COMPLAINT_TYPES, { message: 'Elige si es un reclamo o una queja' })
  type: ComplaintType;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Escribe tu nombre completo' })
  @MaxLength(160)
  name: string;

  @IsIn(DOC_TYPES, { message: 'Elige el tipo de documento' })
  docType: DocType;

  /** El formato de cada tipo se revisa en el servicio. */
  @Trim()
  @IsString()
  @Matches(/^[A-Za-z0-9-]{6,15}$/, {
    message: 'El número de documento no es válido',
  })
  docNumber: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Escribe tu domicilio' })
  @MaxLength(240)
  address: string;

  @Trim()
  @IsEmail({}, { message: 'El correo no es válido' })
  @MaxLength(160)
  email: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(32)
  phone?: string;

  @IsOptional()
  @IsBoolean()
  isMinor?: boolean;

  @Trim()
  @ValidateIf((o: CreateComplaintDto) => o.isMinor === true)
  @IsString()
  @IsNotEmpty({ message: 'Escribe el nombre del padre, madre o representante' })
  @MaxLength(160)
  guardianName?: string;

  @Trim()
  @ValidateIf((o: CreateComplaintDto) => o.isMinor === true)
  @IsString()
  @IsNotEmpty({ message: 'Escribe el domicilio del representante' })
  @MaxLength(240)
  guardianAddress?: string;

  @Trim()
  @ValidateIf((o: CreateComplaintDto) => o.isMinor === true)
  @IsString()
  @IsNotEmpty({ message: 'Escribe el teléfono del representante' })
  @MaxLength(32)
  guardianPhone?: string;

  @Trim()
  @ValidateIf((o: CreateComplaintDto) => o.isMinor === true)
  @IsEmail({}, { message: 'El correo del representante no es válido' })
  @MaxLength(160)
  guardianEmail?: string;

  @IsIn(GOOD_TYPES, { message: 'Elige si es un producto o un servicio' })
  goodType: GoodType;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Describe el producto o servicio' })
  @MaxLength(500)
  goodDescription: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'El monto reclamado no es válido' },
  )
  @Min(0, { message: 'El monto reclamado no es válido' })
  @Max(10_000_000, { message: 'El monto reclamado no es válido' })
  amount?: number;

  @IsOptional()
  @IsIn(['PEN', 'USD'])
  currency?: 'PEN' | 'USD';

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Cuéntanos qué pasó' })
  @MaxLength(4000)
  detail: string;

  /** Pedido concreto: obligatorio en un reclamo, no en una queja. */
  @Trim()
  @ValidateIf((o: CreateComplaintDto) => o.type !== 'queja' || !!o.request)
  @IsString()
  @IsNotEmpty({ message: 'Escribe qué solución pides' })
  @MaxLength(2000)
  request?: string;

  @Equals(true, { message: 'Confirma que los datos de tu hoja son correctos' })
  accepted: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(4096)
  captchaToken?: string;
}

export class RespondComplaintDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Escribe la respuesta' })
  @MaxLength(6000)
  response: string;
}
