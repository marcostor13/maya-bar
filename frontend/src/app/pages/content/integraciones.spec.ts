import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONTENT_PAGES, pageBySlug } from './content.data';
import { FUNCTION_LINKS } from './content.links';
import { buildLlms } from './seo-files';
import { META_PERMISSIONS, META_PILLAR } from './data/integraciones';

const SITE = 'https://mayacrm.site';
/** Frases que las reglas de marca de Meta no permiten (docs/plan-permisos-meta-web.md). */
const BANNED = /meta\s+business\s+partner|socio\s+oficial|partner\s+oficial|certificad[oa]\s+por\s+meta|avalad[oa]\s+por\s+meta|recomendad[oa]\s+por\s+meta/i;
const text = (slug: string) => JSON.stringify(pageBySlug(slug));

describe('HU126: conexión oficial con Meta en la web', () => {
  it('la página pilar lista los 7 permisos aprobados, qué hace y qué no, y los límites reales', () => {
    const p = pageBySlug(META_PILLAR)!;
    expect(p).toBeTruthy();
    expect(META_PERMISSIONS.map((x) => x.name)).toEqual([
      'whatsapp_business_management',
      'whatsapp_business_messaging',
      'instagram_business_basic',
      'instagram_business_manage_messages',
      'pages_show_list',
      'pages_manage_metadata',
      'pages_messaging',
    ]);
    const table = p.sections.find((s) => s.table?.head[0] === 'Permiso')!.table!;
    expect(table.rows).toHaveLength(7);
    expect(table.note).toContain('Meta Platforms, Inc.');
    const all = text(META_PILLAR);
    expect(all).toMatch(/no lee ni responde comentarios/i);
    expect(all).toMatch(/Lead Ads/);
    expect(all).toMatch(/24 horas/);
    expect(p.faqs.length).toBeGreaterThanOrEqual(6);
  });

  it('las páginas de Instagram y Messenger dicen sus límites y enlazan a la pilar', () => {
    for (const slug of ['crm-instagram', 'crm-messenger']) {
      const p = pageBySlug(slug)!;
      expect(p.kind, slug).toBe('funcion');
      expect(p.related, slug).toContain(META_PILLAR);
      expect(text(slug), slug).toMatch(/24 horas/);
      expect(text(slug), slug).toMatch(/comentarios/);
    }
    expect(pageBySlug('crm-whatsapp')!.related).toContain(META_PILLAR);
    expect(pageBySlug('bandeja-unificada')!.related).toContain(META_PILLAR);
    expect(FUNCTION_LINKS.map((l) => l.slug)).toContain(META_PILLAR);
  });

  it('ninguna página ni llms.txt usa frases prohibidas por la marca de Meta', () => {
    for (const p of CONTENT_PAGES) expect(JSON.stringify(p), p.slug).not.toMatch(BANNED);
    const base = readFileSync(join(process.cwd(), 'public', 'llms.txt'), 'utf8');
    expect(base).not.toMatch(BANNED);
  });

  it('llms.txt nombra Messenger, los permisos y enlaza la página pilar', () => {
    const base = readFileSync(join(process.cwd(), 'public', 'llms.txt'), 'utf8');
    expect(base).toContain('## Conexión oficial con Meta');
    expect(base).toContain('WhatsApp, Instagram y Messenger');
    expect(base).toContain('instagram_business_manage_messages');
    expect(base).toContain(`${SITE}/${META_PILLAR}`);
    const txt = buildLlms(base, SITE, CONTENT_PAGES);
    expect(txt).toContain(`(${SITE}/crm-instagram)`);
  });
});
