import {
  detectChannels,
  instagramUrl,
  matchesChannels,
  whatsappFromLink,
  whatsappFromPhone,
  inPeru,
} from './prospecting-channels';

describe('canales de contacto (HU106)', () => {
  it('reconoce móviles peruanos como WhatsApp probable', () => {
    expect(whatsappFromPhone('+51 987 654 321')).toBe('+51987654321');
    // Sin prefijo solo si se sabe que está en Perú: 912 345 678 es un fijo en España.
    expect(whatsappFromPhone('987654321', true)).toBe('+51987654321');
    expect(whatsappFromPhone('912345678')).toBeUndefined();
    expect(inPeru('Miraflores, Lima, Perú')).toBe(true);
    expect(inPeru('Lima', { lat: -12.05, lng: -77.04 })).toBe(true);
    expect(inPeru('Madrid', { lat: 40.4, lng: -3.7 })).toBe(false);
    expect(whatsappFromPhone('(01) 444-5566')).toBeUndefined();
    expect(whatsappFromPhone('+1 415 555 0100')).toBeUndefined();
    expect(whatsappFromPhone(undefined)).toBeUndefined();
  });

  it('saca el número de un enlace de WhatsApp', () => {
    expect(whatsappFromLink('https://wa.me/51987654321?text=hola')).toBe(
      '+51987654321',
    );
    expect(
      whatsappFromLink('https://api.whatsapp.com/send?phone=51987654321'),
    ).toBe('+51987654321');
    expect(whatsappFromLink('https://example.com')).toBeUndefined();
  });

  it('normaliza el perfil de Instagram y descarta enlaces que no son perfil', () => {
    expect(instagramUrl('@clinica.sonrie')).toBe(
      'https://www.instagram.com/clinica.sonrie',
    );
    expect(instagramUrl('https://instagram.com/clinica_sonrie/?hl=es')).toBe(
      'https://www.instagram.com/clinica_sonrie',
    );
    expect(
      instagramUrl('https://www.instagram.com/p/Cabc123/'),
    ).toBeUndefined();
    expect(instagramUrl('no es un usuario')).toBeUndefined();
    expect(instagramUrl('')).toBeUndefined();
  });

  it('detecta todos los canales con datos', () => {
    expect(
      detectChannels({
        email: 'a@b.pe',
        phone: '+51987654321',
        whatsapp: '+51987654321',
        instagram: 'https://www.instagram.com/x',
      }),
    ).toEqual(['email', 'whatsapp', 'instagram', 'phone']);
    expect(detectChannels({})).toEqual([]);
  });

  it('sin canales pedidos cualquiera sirve; con pedidos, al menos uno', () => {
    expect(matchesChannels([], [])).toBe(true);
    expect(matchesChannels(['phone'], ['email', 'instagram'])).toBe(false);
    expect(matchesChannels(['phone', 'email'], ['email'])).toBe(true);
  });
});
