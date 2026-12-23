import { TestBed } from '@angular/core/testing';
import { MadeWithComponent, madeWithUrl } from './made-with';

describe('Sello «Hecho con Maya CRM» (HU131)', () => {
  it('solo lleva UTMs fijas, sin identificadores', () => {
    const url = madeWithUrl('https://mayacrm.site/', 'evento');
    expect(url).toBe('https://mayacrm.site/?utm_source=sello&utm_medium=referral&utm_campaign=evento');
    const params = [...new URL(url).searchParams.keys()];
    expect(params.every((k) => k.startsWith('utm_'))).toBe(true);
  });

  it('pinta la variante oscura y abre en otra pestaña', async () => {
    await TestBed.configureTestingModule({ imports: [MadeWithComponent] }).compileComponents();
    const f = TestBed.createComponent(MadeWithComponent);
    f.componentRef.setInput('source', 'evento');
    f.componentRef.setInput('dark', true);
    f.detectChanges();
    const a = (f.nativeElement as HTMLElement).querySelector('a')!;
    expect(a.classList).toContain('mw-dark');
    expect(a.href).toContain('utm_campaign=evento');
    expect(a.target).toBe('_blank');
    expect(a.rel).toContain('noopener');
    expect(a.getAttribute('aria-label')).toContain('Maya CRM');
  });
});
