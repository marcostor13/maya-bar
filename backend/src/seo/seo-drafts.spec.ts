import { GUIDE_FIXES } from './guide-fixes';
import {
  fixPage,
  normalizePage,
  publishProblems,
  slugify,
} from './seo-drafts.service';

const ok = normalizePage({
  title: 'Cómo elegir un CRM con WhatsApp',
  description:
    'Qué revisar antes de contratar un CRM con WhatsApp para tu pyme: API oficial, IA y precios.',
  h1: 'Cómo elegir',
  answer: 'Respuesta.',
  sections: [
    { h2: 'A', paragraphs: ['x'], items: [], steps: [] },
    { h2: 'B', paragraphs: ['y'], items: [], steps: [] },
  ],
  faqs: [],
  related: ['/crm-whatsapp'],
});

describe('guías con precios retirados (HU153)', () => {
  it('no se publica con una nota interna larga ni con un plan retirado', () => {
    for (const [answer, why] of [
      ['Tarifa [VERIFICAR tarifa vigente para Perú].', 'VERIFICAR'],
      ['El plan Inicia alcanza.', 'plan Inicia'],
      ['Crece cuesta S/ 249.', 'Crece'],
      ['Desde S/ 99 + IGV al mes.', 'S/ 99'],
    ])
      expect(publishProblems('guias/ok', { ...ok, answer })[0]).toContain(why);
    expect(
      publishProblems('guias/ok', {
        ...ok,
        answer: 'Tu negocio crece. Recepción IA: S/ 449 + IGV.',
      }),
    ).toEqual([]);
  });

  it('cada corrección deja el texto publicable y quita lo vacío; lo editado a mano no cambia', () => {
    for (const [slug, pairs] of Object.entries(GUIDE_FIXES)) {
      const page = {
        ...ok,
        sections: [
          { h2: 'A', paragraphs: ['a mano'], items: [], steps: [] },
          { h2: 'B', paragraphs: [], items: pairs.map((p) => p[0]), steps: [] },
        ],
      };
      const next = fixPage(page, pairs);
      expect(publishProblems(slug, next)).toEqual([]);
      expect(next.sections[0].paragraphs).toEqual(['a mano']);
      expect(next.sections[1].items).toHaveLength(
        pairs.filter((p) => p[1]).length,
      );
      expect(fixPage(next, pairs)).toEqual(next);
    }
  });
});

describe('guías en borrador (HU104)', () => {
  it('slugify quita tildes, signos y el prefijo', () => {
    expect(slugify('guias/¿Cómo elegir un CRM?')).toBe('como-elegir-un-crm');
  });

  it('normalizePage limpia espacios, descarta vacíos y quita la barra de los relacionados', () => {
    const p = normalizePage({
      title: '  a  b ',
      sections: [{ h2: '', paragraphs: [], items: [], steps: [] }],
      faqs: [{ q: 'q', a: '' }],
      related: ['/x'],
    });
    expect(p).toMatchObject({
      title: 'a b',
      sections: [],
      faqs: [],
      related: ['x'],
    });
  });

  it('R4: reglas de publicación', () => {
    expect(publishProblems('guias/ok', ok)).toEqual([]);
    expect(publishProblems('otra/ok', ok)[0]).toContain('ruta');
    expect(
      publishProblems('guias/ok', { ...ok, title: 'x'.repeat(71) })[0],
    ).toContain('título');
    expect(
      publishProblems('guias/ok', { ...ok, description: 'corta' })[0],
    ).toContain('descripción');
    expect(
      publishProblems('guias/ok', {
        ...ok,
        sections: ok.sections.slice(0, 1),
      })[0],
    ).toContain('2 secciones');
    expect(
      publishProblems('guias/ok', { ...ok, answer: 'Cuesta [VERIFICAR].' })[0],
    ).toContain('[VERIFICAR]');
  });
});
