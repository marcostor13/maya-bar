import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';

/** Páginas elegidas tras Facebook Login (HU118). */
export class ConnectPendingPagesDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  pageIds: string[];

  /** Confirma mover las Páginas que están activas en otra empresa. */
  @IsOptional()
  @IsBoolean()
  move?: boolean;
}

export class CreateMessengerAccountDto {
  @IsString()
  @IsNotEmpty()
  label: string;

  @IsOptional()
  @IsString()
  username?: string;

  @IsOptional()
  @IsString()
  pageId?: string;

  @IsOptional()
  @IsString()
  pageName?: string;

  @IsOptional()
  @IsString()
  pageAccessToken?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdateMessengerAccountDto {
  @IsOptional()
  @IsString()
  label?: string;

  @IsOptional()
  @IsString()
  username?: string;

  @IsOptional()
  @IsString()
  pageId?: string;

  @IsOptional()
  @IsString()
  pageName?: string;

  @IsOptional()
  @IsString()
  pageAccessToken?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
