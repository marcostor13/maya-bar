import { parseTriage, triageMessages } from './triage';

describe('clasificador de mensajes (HU137)', () => {
  it('lee el JSON aunque venga rodeado de texto y quita repetidos', () => {
    expect(
      parseTriage(
        '```json\n{"nivel":"sencillo","productos":["losartan 50"," losartan 50 ","",3]}\n```',
      ),
    ).toEqual({ simple: true, products: ['losartan 50'] });
  });

  it('limita las búsquedas a cuatro', () => {
    const productos = ['a1', 'b2', 'c3', 'd4', 'e5'];
    expect(
      parseTriage(JSON.stringify({ nivel: 'delicado', productos })),
    ).toEqual({ simple: false, products: productos.slice(0, 4) });
  });

  it.each(['', 'no sé', '{"nivel":"facil"}', '{"nivel":"sencillo"'])(
    'devuelve null si no se entiende: %s',
    (raw) => expect(parseTriage(raw)).toBeNull(),
  );

  it('manda la conversación reciente y recorta lo largo', () => {
    const [, user] = triageMessages(
      [
        { role: 'user', content: 'losartan de 50' },
        { role: 'assistant', content: 'x'.repeat(5000) },
      ],
      '¿y el de 100?',
    );
    expect(user.content).toContain('Cliente: losartan de 50');
    expect(user.content).toContain('¿y el de 100?');
    expect(user.content.length).toBeLessThan(1000);
  });
});
