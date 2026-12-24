import { samePhone } from './woo-connection.service';

describe('mismo teléfono (HU134)', () => {
  it.each([
    ['+51 999 888 777', '999888777'],
    ['51999888777', '+51999888777'],
    ['+1 (212) 555-0123', '212 555 0123'],
    ['5215512345678', '5512345678'],
    ['+591 71234567', '71234567'],
    ['+51 999 888 777', '0999888777'],
  ])('%s y %s son el mismo', (a, b) => {
    expect(samePhone(a, b)).toBe(true);
    expect(samePhone(b, a)).toBe(true);
  });

  it.each([
    // Coinciden en los últimos 9 dígitos, pero son dos personas.
    ['+1 212 555 0123', '(312) 555-0123'],
    ['5215512345678', '6512345678'],
    // Un número incompleto no identifica a nadie.
    ['51971234567', '71234567'],
    ['51999888777', '888777'],
    ['51999888777', ''],
    ['', ''],
  ])('%s y %s no', (a, b) => expect(samePhone(a, b)).toBe(false));
});
