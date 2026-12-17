import { awayPeriodStart, isAway, shouldSendAway } from './away-message';
import { matchesDmTrigger } from '../automations/automation-steps';

/** Instante en Lima (UTC−5) a una hora dada del 17-dic-2026. */
const lima = (hour: number, min = 0) =>
  new Date(Date.UTC(2026, 11, 17, hour + 5, min));

describe('Respuesta fuera de horario (HU122)', () => {
  const cfg = { enabled: true, text: 'Cerrado', from: 9, to: 18 };

  it('está fuera de horario antes de abrir y después de cerrar', () => {
    expect(isAway(cfg, lima(8, 59))).toBe(true);
    expect(isAway(cfg, lima(9))).toBe(false);
    expect(isAway(cfg, lima(17, 59))).toBe(false);
    expect(isAway(cfg, lima(18))).toBe(true);
    expect(isAway({ ...cfg, enabled: false }, lima(22))).toBe(false);
    expect(isAway({ ...cfg, text: ' ' }, lima(22))).toBe(false);
  });

  it('horario que cruza la medianoche (18 a 2)', () => {
    const night = { ...cfg, from: 18, to: 2 };
    expect(isAway(night, lima(23))).toBe(false);
    expect(isAway(night, lima(1))).toBe(false);
    expect(isAway(night, lima(3))).toBe(true);
  });

  it('una sola vez por periodo cerrado', () => {
    const start = awayPeriodStart(cfg, lima(23));
    expect(start.toISOString()).toBe(lima(18).toISOString());
    // A las 3 a. m. el periodo empezó la víspera a las 18.
    expect(awayPeriodStart(cfg, lima(3)).getTime()).toBe(
      lima(18).getTime() - 86_400_000,
    );
    expect(shouldSendAway(cfg, undefined, lima(23))).toBe(true);
    expect(shouldSendAway(cfg, lima(19), lima(23))).toBe(false);
    // Lo enviado la noche anterior no cuenta para esta.
    expect(
      shouldSendAway(cfg, new Date(lima(20).getTime() - 86_400_000), lima(23)),
    ).toBe(true);
    expect(shouldSendAway(cfg, undefined, lima(12))).toBe(false);
  });
});

describe('Disparador de mensaje directo (HU122)', () => {
  const facts = {
    channel: 'instagram',
    text: '¿Cuál es el PRÉCIO?',
    firstMessage: false,
    fromAd: false,
  };

  it('palabras clave sin tildes ni mayúsculas', () => {
    expect(
      matchesDmTrigger(
        { type: 'dm_received', keywords: 'precio, costo' },
        facts,
      ),
    ).toBe(true);
    expect(
      matchesDmTrigger({ type: 'dm_received', keywords: 'horario' }, facts),
    ).toBe(false);
    expect(matchesDmTrigger({ type: 'dm_received' }, facts)).toBe(true);
  });

  it('canal, primera vez y anuncio', () => {
    expect(
      matchesDmTrigger({ type: 'dm_received', channel: 'messenger' }, facts),
    ).toBe(false);
    expect(
      matchesDmTrigger({ type: 'dm_received', firstMessage: true }, facts),
    ).toBe(false);
    expect(
      matchesDmTrigger(
        { type: 'dm_received', fromAd: true },
        { ...facts, fromAd: true },
      ),
    ).toBe(true);
  });
});
