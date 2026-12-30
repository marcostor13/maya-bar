import { TestBed } from '@angular/core/testing';
import { DOCUMENT } from '@angular/common';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { LegalComponent } from './legal';
import { LEGAL_DOCS } from './legal.data';

describe('LegalComponent (páginas legales de la plataforma)', () => {
  it('publica JSON-LD de WebPage y migas con la URL canónica', () => {
    TestBed.configureTestingModule({
      imports: [LegalComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { data: { doc: 'terms' } } } },
      ],
    });
    TestBed.createComponent(LegalComponent).detectChanges();
    const head = TestBed.inject(DOCUMENT).head;
    const page = JSON.parse(head.querySelector("script[data-jsonld='webpage']")!.textContent!);
    const crumbs = JSON.parse(head.querySelector("script[data-jsonld='breadcrumb']")!.textContent!);

    expect(page['@type']).toBe('WebPage');
    expect(page.url).toMatch(/\/terminos$/);
    expect(head.querySelector("link[rel='canonical']")!.getAttribute('href')).toBe(page.url);
    expect(crumbs.itemListElement[1].item).toBe(page.url);
  });

  it('HU136 C9: términos y devoluciones dicen lo obligatorio y enlazan a los demás documentos', () => {
    expect(LEGAL_DOCS.terms.title).toBe('Términos y Condiciones');
    const terms = JSON.stringify(LEGAL_DOCS.terms);
    for (const t of ['IGV', 'Política de cambios y devoluciones', 'Libro de Reclamaciones', '15 días hábiles']) expect(terms).toContain(t);
    TestBed.configureTestingModule({
      imports: [LegalComponent],
      providers: [provideRouter([]), { provide: ActivatedRoute, useValue: { snapshot: { data: { doc: 'returns' } } } }],
    });
    const f = TestBed.createComponent(LegalComponent);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('h1')!.textContent).toBe('Política de cambios y devoluciones');
    for (const t of ['Cambios de plan', 'Cancelación', 'Cuándo te devolvemos el dinero', 'Cómo pedir una devolución', '29571']) expect(el.textContent).toContain(t);
    for (const href of ['/terminos', '/privacidad', '/libro-de-reclamaciones']) expect(el.querySelector(`.lg-nav a[href="${href}"]`), href).not.toBeNull();
  });

  it('la privacidad explica los permisos de Google Calendar y el Uso Limitado que exige Google', () => {
    const privacy = JSON.stringify(LEGAL_DOCS.privacy);
    for (const x of ['calendar.freebusy', 'calendar.events', 'Uso Limitado', 'myaccount.google.com/permissions']) expect(privacy).toContain(x);
  });
});
