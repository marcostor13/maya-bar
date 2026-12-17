import mongoose from 'mongoose';
import {
  keepStoredToken,
  openToken,
  resetTokenCrypt,
  sealToken,
} from './token-crypt';
import { InstagramAccountSchema } from '../instagram-accounts/instagram-account.schema';
import { MessengerAccountSchema } from '../messenger-accounts/messenger-account.schema';
import { WhatsAppAccountSchema } from '../whatsapp-accounts/whatsapp-account.schema';

describe('Tokens de Meta cifrados (HU116)', () => {
  const prevKey = process.env.EMAIL_ENCRYPTION_KEY;
  beforeAll(() => {
    process.env.EMAIL_ENCRYPTION_KEY = 'clave-de-prueba-hu116';
    resetTokenCrypt();
  });
  afterAll(() => {
    process.env.EMAIL_ENCRYPTION_KEY = prevKey;
    resetTokenCrypt();
  });

  const conn = mongoose.createConnection();
  const Ig = conn.model('IgT', InstagramAccountSchema);
  const Ms = conn.model('MsT', MessengerAccountSchema);
  const Wa = conn.model('WaT', WhatsAppAccountSchema);
  const tid = new mongoose.Types.ObjectId();

  it('C2: cifra al guardar, descifra al leer y tolera el texto plano antiguo', () => {
    const sealed = sealToken('EAAG-secreto')!;
    expect(sealed.startsWith('v1:')).toBe(true);
    expect(sealed).not.toContain('EAAG');
    expect(openToken(sealed)).toBe('EAAG-secreto');
    expect(sealToken(sealed)).toBe(sealed); // no cifra dos veces
    expect(openToken('EAAG-antiguo')).toBe('EAAG-antiguo');
    expect(sealToken('')).toBeUndefined();

    const doc = new Ig({
      tenantId: tid,
      label: 'x',
      pageAccessToken: 'IGAA-1',
    });
    expect(doc.pageAccessToken).toBe('IGAA-1');
    const raw = doc.get('pageAccessToken', null, { getters: false }) as string;
    expect(raw.startsWith('v1:')).toBe(true);
  });

  it('C2: con la clave cambiada el token se lee como vacío (hay que reconectar)', () => {
    const sealed = sealToken('EAAG-x')!;
    process.env.EMAIL_ENCRYPTION_KEY = 'otra-clave';
    resetTokenCrypt();
    expect(openToken(sealed)).toBeUndefined();
    process.env.EMAIL_ENCRYPTION_KEY = 'clave-de-prueba-hu116';
    resetTokenCrypt();
  });

  it('C1: las respuestas JSON no llevan tokens ni secretos, solo hasToken', () => {
    const ig = new Ig({
      tenantId: tid,
      label: 'x',
      pageAccessToken: 'IGAA-1',
    }).toJSON() as unknown as Record<string, unknown>;
    const ms = new Ms({
      tenantId: tid,
      label: 'x',
    }).toJSON() as unknown as Record<string, unknown>;
    const wa = new Wa({
      tenantId: tid,
      label: 'x',
      waAccessToken: 'EAAG-2',
      waAppSecret: 'shh',
    }).toJSON() as unknown as Record<string, unknown>;
    expect(ig).not.toHaveProperty('pageAccessToken');
    expect(ig.hasToken).toBe(true);
    expect(ig.health).toBe('ok');
    expect(ms.hasToken).toBe(false);
    expect(wa).not.toHaveProperty('waAccessToken');
    expect(wa).not.toHaveProperty('waAppSecret');
    expect(wa.hasToken).toBe(true);
    expect(JSON.stringify([ig, ms, wa])).not.toMatch(/IGAA|EAAG|v1:|shh/);
  });

  it('C7: una edición con token vacío no lo toca', () => {
    expect(keepStoredToken({ label: 'a', pageAccessToken: '  ' })).toEqual({
      label: 'a',
    });
    expect(keepStoredToken({ pageAccessToken: 'nuevo' })).toEqual({
      pageAccessToken: 'nuevo',
    });
  });
});
