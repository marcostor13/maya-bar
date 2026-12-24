import { COMPANY } from '../../shared/company';
import { LEGAL_CONTACT, LEGAL_DOCS } from './legal.data';
import { PublicLegalProfile, buildTenantLegalDocs } from './tenant-legal.data';

const profile: PublicLegalProfile = {
  slug: 'sol',
  name: 'Bodega Sol',
  legalName: 'Bodega Sol SAC',
  ruc: '20123456789',
  address: 'Av. Lima 123, Lima',
  privacyEmail: 'privacidad@sol.pe',
  website: 'https://sol.pe',
  retentionMonths: 18,
  updatedAt: '2026-12-01T15:00:00.000Z',
};

const allText = (d: ReturnType<typeof buildTenantLegalDocs>[keyof ReturnType<typeof buildTenantLegalDocs>]) =>
  [d.intro, ...d.sections.flatMap((s) => [s.title, ...(s.paragraphs ?? []), ...(s.items ?? [])])].join(' ');

describe('buildTenantLegalDocs (HU105)', () => {
  const docs = buildTenantLegalDocs(profile);

  it('C2: la privacidad nombra a la empresa como responsable y a Maya CRM como encargado', () => {
    const t = allText(docs.privacy);
    expect(t).toContain('Bodega Sol SAC (RUC 20123456789)');
    expect(t).toContain('Av. Lima 123, Lima');
    expect(t).toContain('privacidad@sol.pe');
    expect(t).toContain('Maya CRM');
    expect(t).toMatch(/encargados del tratamiento/);
    expect(t).toContain('18 meses');
    expect(t).toContain('Ley N.° 29733');
    expect(docs.privacy.updated).toBe('1 de diciembre de 2026');
  });

  it('no usa los datos de contacto de Maya', () => {
    for (const d of Object.values(docs)) {
      const t = allText(d);
      expect(t).not.toContain(LEGAL_CONTACT.email);
      expect(t).not.toContain(LEGAL_CONTACT.address);
    }
  });

  it('términos y eliminación usan los datos de la empresa', () => {
    expect(allText(docs.terms)).toContain('Bodega Sol SAC');
    expect(allText(docs.deletion)).toContain('privacidad@sol.pe');
    expect(docs.deletion.title).toBe('Eliminación de datos');
  });

  it('sin RUC ni web no deja huecos en el texto', () => {
    const t = allText(buildTenantLegalDocs({ ...profile, ruc: undefined, website: undefined, retentionMonths: 1 }).privacy);
    expect(t).not.toContain('RUC');
    expect(t).not.toContain('undefined');
    expect(t).toContain('1 mes');
  });

  it('C4: las páginas de Maya no cambian', () => {
    expect(LEGAL_DOCS.privacy.title).toBe('Política de privacidad');
    expect(allText(LEGAL_DOCS.privacy)).toContain(`El responsable del tratamiento es ${COMPANY.legalName}.`);
  });
});
