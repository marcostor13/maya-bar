import { TestBed } from '@angular/core/testing';
import { DOCUMENT } from '@angular/common';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { LegalComponent } from './legal';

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
});
