import {
  IsBoolean,
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { limaHour, nextLimaHour } from '../automations/automation-steps';

/**
 * Respuesta fuera de horario de una cuenta de Instagram o Messenger (HU122).
 * `from`–`to` es el horario de atención en hora de Lima; fuera de él, a quien
 * escribe le llega `text` una sola vez por periodo cerrado.
 */
export interface AwayMessage {
  enabled: boolean;
  text: string;
  from: number;
  to: number;
}

export class AwayMessageDto implements AwayMessage {
  @IsBoolean()
  enabled: boolean;

  @IsString()
  @MaxLength(640)
  text: string;

  @IsInt()
  @Min(0)
  @Max(23)
  from: number;

  @IsInt()
  @Min(1)
  @Max(24)
  to: number;
}

export const DEFAULT_AWAY: AwayMessage = {
  enabled: false,
  text: '',
  from: 9,
  to: 18,
};

/** ¿Está fuera del horario de atención y hay algo que responder? */
export function isAway(
  cfg: AwayMessage | null | undefined,
  now: Date,
): boolean {
  if (!cfg?.enabled || !cfg.text?.trim() || cfg.from === cfg.to % 24)
    return false;
  const h = limaHour(now);
  const to = cfg.to;
  const inside =
    cfg.from < to ? h >= cfg.from && h < to : h >= cfg.from || h < to;
  return !inside;
}

/** Cuándo empezó el periodo fuera de horario actual: la última vez que cerró. */
export function awayPeriodStart(cfg: AwayMessage, now: Date): Date {
  const closing = nextLimaHour(now, cfg.to % 24);
  return closing.getTime() > now.getTime()
    ? new Date(closing.getTime() - 86_400_000)
    : closing;
}

/** ¿Hay que mandarla? Una sola vez por conversación y por periodo cerrado. */
export function shouldSendAway(
  cfg: AwayMessage | null | undefined,
  lastSentAt: Date | null | undefined,
  now: Date,
): boolean {
  if (!isAway(cfg, now)) return false;
  if (!lastSentAt) return true;
  return lastSentAt.getTime() < awayPeriodStart(cfg!, now).getTime();
}
