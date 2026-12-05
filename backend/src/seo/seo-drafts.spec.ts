import { normalizePage, publishProblems, slugify } from './seo-drafts.service';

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
