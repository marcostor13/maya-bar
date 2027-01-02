import { PLANS } from '../billing/plans.catalog';
import type { Derivatives } from './autopilot.schemas';
import {
  allowedAmounts,
  brandProblems,
  factProblems,
  limitProblems,
  similarity,
} from './quality';

const good: Derivatives = {
  linkedin: 'Texto de LinkedIn',
  facebook: 'Texto de Facebook',
  instagram: 'Texto de Instagram',
  hashtags: ['ventas', 'whatsapp'],
  slides: [
    { title: 'Gancho', body: 'Una frase.' },
    { title: 'Idea', body: 'Otra frase.' },
    { title: 'Cierre', body: 'mayacrm.site' },
  ],
  videoTitle: 'Título',
  videoDescription: 'Descripción',
};

describe('controles de calidad del piloto automático (HU130 R5)', () => {
  it('los precios del catálogo pasan y los inventados no', () => {
    const pen = PLANS.recepcion.monthly!.PEN;
    expect(allowedAmounts().has(String(pen))).toBe(true);
    expect(factProblems([`Desde S/ ${pen} al mes`])).toEqual([]);
    expect(factProblems(['Cuesta S/ 37 al mes'])[0]).toContain('S/ 37');
    // Plan retirado (HU153): su precio ya no se publica.
    expect(factProblems(['Desde S/ 99 al mes'])[0]).toContain('S/ 99');
    expect(factProblems(['Ahorra US$ 1.234,50'])[0]).toContain('catálogo');
  });

  it('los porcentajes sin fuente se marcan, salvo el 5 % del trimestral', () => {
    expect(factProblems(['Trimestral con 5 % menos'])).toEqual([]);
    expect(factProblems(['El 80% de los clientes compra'])[0]).toContain('80%');
  });

  it('las frases prohibidas por la marca de Meta bloquean', () => {
    expect(brandProblems(['Somos socio oficial de Meta'])[0]).toContain(
      'socio oficial',
    );
    expect(brandProblems(['Meta Business Partner'])).toHaveLength(1);
    expect(brandProblems(['Usamos la API oficial de WhatsApp'])).toEqual([]);
  });

  it('respeta los límites de cada red', () => {
    expect(limitProblems(good)).toEqual([]);
    const bad = limitProblems({
      ...good,
      linkedin: 'x'.repeat(3001),
      hashtags: Array.from({ length: 31 }, (_, i) => `h${i}`),
      slides: good.slides.slice(0, 2),
      videoTitle: '',
    });
    expect(bad.join(' | ')).toMatch(/LinkedIn: 3001/);
    expect(bad.join(' | ')).toMatch(/31 hashtags/);
    expect(bad.join(' | ')).toMatch(/2 láminas/);
    expect(bad.join(' | ')).toMatch(/Título del video: vacío/);
  });

  it('detecta piezas parecidas', () => {
    expect(
      similarity(
        'Cómo vender más por WhatsApp en tu clínica',
        'Cómo vender más por WhatsApp en tu academia',
      ),
    ).toBeGreaterThan(0.35);
    expect(
      similarity(
        'Cómo vender más por WhatsApp',
        'Cuánto cuesta un CRM en Perú',
      ),
    ).toBeLessThan(0.1);
  });
});
