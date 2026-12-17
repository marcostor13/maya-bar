import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

/** Preguntas frecuentes de Instagram: hasta 4, de 80 caracteres (HU120). */
export class IceBreakersDto {
  @IsArray()
  @ArrayMaxSize(4)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  questions: string[];
}

export class MenuItemDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  title: string;

  @IsIn(['url', 'message'])
  type: 'url' | 'message';

  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  value: string;
}

/** Saludo, "Empezar" y menú de Messenger (HU120). */
export class MessengerProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  greeting?: string;

  @IsOptional()
  @IsBoolean()
  getStarted?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @ValidateNested({ each: true })
  @Type(() => MenuItemDto)
  menu?: MenuItemDto[];
}
