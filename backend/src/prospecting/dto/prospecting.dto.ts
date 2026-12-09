import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PartialType } from '@nestjs/mapped-types';
import { PROSPECT_STATUSES } from '../prospect.schema';
import { SEARCH_SOURCES, type SearchSource } from '../prospect-search.schema';
import { EVERY_UNITS, type EveryUnit } from '../prospect-schedule.schema';
import { CHANNELS } from '../prospecting-channels';

/** Zona elegida en el mapa (HU106). */
export class GeoAreaDto {
  @IsNumber() @Min(-90) @Max(90) lat: number;
  @IsNumber() @Min(-180) @Max(180) lng: number;
  @IsNumber() @Min(0.5) @Max(50) radiusKm: number;
  @IsOptional() @IsString() @MaxLength(300) label?: string;
}

export class CreateSearchDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(6000)
  services: string;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  idealCustomer?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ArrayMaxSize(15)
  industries?: string[];

  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(60)
  maxResults?: number;

  /** Canales a conseguir; vacío = todos (HU106). */
  @IsOptional()
  @IsArray()
  @IsIn(CHANNELS, { each: true })
  @ArrayMaxSize(4)
  channels?: string[];

  /** Indicaciones para el agente de IA. */
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  instructions?: string;

  @IsOptional()
  @IsIn(SEARCH_SOURCES)
  source?: SearchSource;

  @IsOptional()
  @ValidateNested()
  @Type(() => GeoAreaDto)
  geo?: GeoAreaDto | null;
}

export class CreateProspectDto {
  @IsOptional()
  @IsString()
  searchId?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name: string;

  @IsOptional() @IsString() website?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() email?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() industry?: string;
  @IsOptional() @IsString() description?: string;
}

export class UpdateProspectDto {
  @IsOptional() @IsString() @MaxLength(200) name?: string;
  @IsOptional() @IsString() website?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() email?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() industry?: string;
  @IsOptional() @IsString() @MaxLength(10000) notes?: string;

  @IsOptional()
  @IsIn(PROSPECT_STATUSES)
  status?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}

export class ResearchProspectsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsString({ each: true })
  ids: string[];
}

export class GenerateMaterialDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  instructions?: string;
}

export class ConvertToCustomerDto {
  /** Persona de `research.people` a usar como contacto; sin ella, la empresa. */
  @IsOptional()
  @IsInt()
  @Min(0)
  personIndex?: number;
}

export class ConvertToLeadDto extends ConvertToCustomerDto {
  @IsOptional() @IsString() @MaxLength(200) title?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  value?: number;

  /** Clave de una etapa del tenant; la valida `LeadsService.create`. */
  @IsOptional()
  @IsString()
  stage?: string;
}

export class CreateScheduleDto extends CreateSearchDto {
  @IsInt()
  @Min(1)
  @Max(1000)
  everyValue: number;

  @IsIn(EVERY_UNITS)
  everyUnit: EveryUnit;

  /** Tope de gasto acumulado en US$; sin él no hay tope. */
  @IsOptional()
  @IsNumber()
  @Min(0.01)
  @Max(100000)
  maxCostUsd?: number | null;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdateScheduleDto extends PartialType(CreateScheduleDto) {}
