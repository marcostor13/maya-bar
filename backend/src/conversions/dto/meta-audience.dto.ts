import { IsBoolean, IsOptional, Matches } from 'class-validator';

/** Activar o apagar el público de compradores en Meta Ads (HU113). */
export class MetaAudienceDto {
  @IsBoolean()
  enabled: boolean;

  /** Cuenta publicitaria: dígitos, con o sin el prefijo `act_`. */
  @IsOptional()
  @Matches(/^(act_)?\d{5,25}$/, {
    message: 'La cuenta publicitaria no es válida',
  })
  adAccountId?: string;
}
