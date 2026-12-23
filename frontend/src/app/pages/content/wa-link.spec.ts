import { GENERIC_DEMO_TEXT, waDemoUrl } from './wa-link';
import { pageBySlug } from './content.data';

const textOf = (url: string) => new URL(url).searchParams.get('text')!;

describe('Botón de WhatsApp por página (HU131)', () => {
  it('incluye el título de la página en el mensaje', () => {
    const p = pageBySlug('comparar/wati')!;
    const url = waDemoUrl('51999999999', p.h1);
    expect(url.startsWith('https://wa.me/51999999999?text=')).toBe(true);
    expect(textOf(url)).toContain(p.h1);
  });

  it('nombra la calculadora y sin contexto usa el mensaje genérico', () => {
    expect(textOf(waDemoUrl('51', 'la calculadora de costo de WhatsApp'))).toContain('calculadora');
    expect(textOf(waDemoUrl('51'))).toBe(GENERIC_DEMO_TEXT);
  });
});
