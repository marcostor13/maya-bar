import { ContentWriter } from './content-writer';

const writer = (key?: string) => new ContentWriter({ get: () => key } as never);
const reply = (status: number, body: unknown = {}) => {
  global.fetch = jest.fn(() =>
    Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  );
};

describe('comprobar la clave de Claude (HU138)', () => {
  it('distingue clave ausente, válida, rechazada y sin acceso al modelo', async () => {
    reply(200, { id: 'm', type: 'model' });
    expect((await writer().check()).detail).toContain('Falta');
    expect(global.fetch).not.toHaveBeenCalled();
    expect((await writer('sk-prueba').check()).ok).toBe(true);
    // Solo lee la ficha del modelo: no genera nada.
    expect(String((global.fetch as jest.Mock).mock.calls[0][0])).toContain(
      '/v1/models/',
    );
    reply(401, { error: { message: 'invalid x-api-key' } });
    const bad = await writer('sk-prueba').check();
    expect(bad).toMatchObject({
      ok: false,
      detail: expect.stringContaining('rechazó la clave'),
    });
    expect(JSON.stringify(bad)).not.toContain('sk-prueba');
    reply(404);
    expect((await writer('sk-prueba').check()).detail).toContain('acceso');
  });
});
