import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

/** Páginas de hostelería sin ruta y la landing pública, que trae su propia gestión del foco. */
const SKIP = /pages[\\/](menu|orders|reservations|kds|public-)|shared[\\/]form-page\.ts/;

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith('.ts') && !e.name.endsWith('.spec.ts') ? [join(dir, e.name)] : []);

describe('diálogos', () => {
  const tags = files(join(process.cwd(), 'src/app')).filter(f => !SKIP.test(f)).flatMap(f =>
    [...readFileSync(f, 'utf8').matchAll(/<[a-z-]+\b(?:"[^"]*"|'[^']*'|[^>"'])*>/g)]
      .map(m => m[0]).filter(t => /aria-modal="true"/.test(t)).map(tag => ({ file: f, tag })));

  it('todos tienen nombre y retienen el foco con appDialogFocus', () => {
    expect(tags.length).toBeGreaterThan(50);
    const bad = tags.filter(({ tag }) => !/appDialogFocus/.test(tag) || !/aria-label/.test(tag) || !/role="(alert)?dialog"/.test(tag));
    expect(bad.map(b => `${b.file}: ${b.tag}`)).toEqual([]);
  });
});
