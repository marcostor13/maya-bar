import { addBusinessDays, limaYear } from './business-days';

describe('Plazo del Libro de Reclamaciones (HU136)', () => {
  it('cuenta 15 días hábiles sin sábados ni domingos', () => {
    // Miércoles 2 dic 2026, 10:00 en Lima → miércoles 23 dic, fin del día.
    const due = addBusinessDays(new Date('2026-12-02T15:00:00Z'), 15);
    expect(due.toISOString()).toBe('2026-12-24T04:59:59.000Z');
  });

  it('usa el día de Lima, no el de UTC', () => {
    // Viernes 4 dic 22:00 en Lima ya es sábado en UTC: el día 1 es el lunes 7.
    const due = addBusinessDays(new Date('2026-12-05T03:00:00Z'), 1);
    expect(due.toISOString()).toBe('2026-12-08T04:59:59.000Z');
  });

  it('el año del correlativo cambia a medianoche de Lima', () => {
    expect(limaYear(new Date('2027-01-01T03:00:00Z'))).toBe(2026);
    expect(limaYear(new Date('2027-01-01T06:00:00Z'))).toBe(2027);
  });
});
