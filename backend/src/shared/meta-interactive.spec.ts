import {
  iceBreakersPayload,
  messengerProfilePayload,
  messengerProfileToDelete,
  productCardMessage,
  quickRepliesMessage,
} from './meta-interactive';

describe('Mensajes interactivos de Meta (HU120)', () => {
  it('C1: respuestas rápidas con hasta 13 botones de 20 caracteres y la opción completa en el payload', () => {
    const many = Array.from(
      { length: 15 },
      (_, i) => `Opción número ${i + 1} larga`,
    );
    const msg = quickRepliesMessage('Elige', many);
    expect(msg.text).toBe('Elige');
    expect(msg.quick_replies).toHaveLength(13);
    expect(msg.quick_replies[0]).toEqual({
      content_type: 'text',
      title: 'Opción número 1 lar…',
      payload: 'Opción número 1 larga',
    });
    expect(msg.quick_replies.every((q) => q.title.length <= 20)).toBe(true);
  });

  it('C5: tarjeta de producto con imagen, precio y botón', () => {
    const msg = productCardMessage(
      { title: 'Polo', subtitle: 'S/ 50', url: 'https://tienda.pe/polo' },
      'https://cdn/polo.jpg',
    );
    const el = msg.attachment.payload.elements[0];
    expect(msg.attachment.payload.template_type).toBe('generic');
    expect(el).toMatchObject({
      title: 'Polo',
      subtitle: 'S/ 50',
      image_url: 'https://cdn/polo.jpg',
      buttons: [
        {
          type: 'web_url',
          url: 'https://tienda.pe/polo',
          title: 'Ver producto',
        },
      ],
    });
  });

  it('C3: preguntas frecuentes de Instagram', () => {
    expect(iceBreakersPayload(['¿Horario?'])).toEqual({
      platform: 'instagram',
      ice_breakers: [
        {
          locale: 'default',
          call_to_actions: [{ question: '¿Horario?', payload: '¿Horario?' }],
        },
      ],
    });
  });

  it('C4: el menú exige "Empezar" y lo vacío se borra', () => {
    const cfg = {
      greeting: 'Hola',
      menu: [
        { title: 'Web', type: 'url' as const, value: 'https://x.pe' },
        { title: 'Precios', type: 'message' as const, value: 'Precios' },
      ],
    };
    const p = messengerProfilePayload(cfg);
    expect(p.get_started).toEqual({ payload: 'Empezar' });
    expect(p.greeting).toEqual([{ locale: 'default', text: 'Hola' }]);
    expect(p.persistent_menu?.[0].call_to_actions).toEqual([
      { type: 'web_url', title: 'Web', url: 'https://x.pe' },
      { type: 'postback', title: 'Precios', payload: 'Precios' },
    ]);
    expect(messengerProfileToDelete(cfg)).toEqual([]);
    expect(messengerProfileToDelete({})).toEqual([
      'greeting',
      'persistent_menu',
      'get_started',
    ]);
  });
});
