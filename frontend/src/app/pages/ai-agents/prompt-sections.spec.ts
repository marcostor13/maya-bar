import { fileAliases, joinPrompt, matches, newSection, splitPrompt } from './prompt-sections';

const SAMPLE = '# Quién eres\n\nEres Ana.\n\n# Precios\n- Un mes: S/ 250\n\n## Taller\nS/ 50\n\n# Límites\n\nNo inventes.';

describe('secciones del prompt', () => {
  it.each([
    ['con títulos', SAMPLE],
    ['texto antes del primer título', 'Hola\n\n# A\nuno\n# B\ndos\n'],
    ['sin títulos', 'Eres un asistente amable.'],
    ['vacío', ''],
    ['solo espacios', '\n\n'],
    ['blancos antes del primer título', '\n\n# A\nuno\n\n# B'],
    ['varios espacios tras la almohadilla', '#  A\nuno\n#\tB\ndos'],
    ['título sin texto', '# A\n# B\n\n\n# C'],
    ['un solo título de documento', '# Agente\n\n## Tono\nx\n\n## Precios\ny'],
    ['almohadilla dentro de un bloque de código', '# A\n```\n# no es título\n```\n# B\nx'],
  ])('separar y unir no cambia nada: %s', (_name, text) => {
    expect(joinPrompt(splitPrompt(text))).toBe(text);
  });

  it('los saltos de Windows también separan secciones', () => {
    const list = splitPrompt('# A\r\n\r\nuno\r\n# B\r\ndos');
    expect(list.map(s => [s.title, s.body])).toEqual([['A', 'uno'], ['B', 'dos']]);
    expect(joinPrompt(list)).toBe('# A\n\nuno\n# B\ndos');
  });

  it('corta por el nivel que se repite y deja los subtítulos dentro', () => {
    expect(splitPrompt(SAMPLE).map(s => s.title)).toEqual(['Quién eres', 'Precios', 'Límites']);
    expect(splitPrompt('# Agente\n\n## Tono\nx\n\n## Precios\ny').map(s => s.title)).toEqual(['', 'Tono', 'Precios']);
    expect(splitPrompt('# A\n```\n# no\n```\n# B').map(s => s.title)).toEqual(['A', 'B']);
  });

  it('al mover o añadir, cada título queda en su propia línea', () => {
    const list = splitPrompt(SAMPLE);
    const moved = joinPrompt([list[2], list[0], list[1]]);
    expect(splitPrompt(moved).map(s => s.title)).toEqual(['Límites', 'Quién eres', 'Precios']);
    const added = joinPrompt([...list, newSection(list, 'Horarios', 'Lunes a viernes')]);
    expect(splitPrompt(added).at(-1)).toMatchObject({ title: 'Horarios', body: 'Lunes a viernes' });
  });

  it('una sección sin título sigue siendo una sección', () => {
    const list = splitPrompt(SAMPLE);
    list[1].title = '  ';
    expect(splitPrompt(joinPrompt(list))).toHaveLength(3);
  });

  it('encuentra archivos y busca sin tildes', () => {
    expect(fileAliases('{{SEND_FILE:a-1}} y {{SEND_FILE:a-1}} {{SEND_FILE:b}}')).toEqual(['a-1', 'b']);
    expect(matches(splitPrompt(SAMPLE)[2], 'LIMITES')).toBe(true);
    expect(matches(splitPrompt(SAMPLE)[0], 'precio')).toBe(false);
  });
});
