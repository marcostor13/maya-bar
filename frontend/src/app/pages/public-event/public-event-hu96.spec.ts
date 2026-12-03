import { TestBed, ComponentFixture } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { PublicEventComponent } from './public-event';

/** HU96: la hoja "Detalles" se edita y se diseña desde el diseñador. */
describe('PublicEventComponent: hoja de detalles personalizada (HU96)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<PublicEventComponent>;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    localStorage.removeItem('maya.ticket.e1');
    await TestBed.configureTestingModule({
      imports: [PublicEventComponent],
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ slug: 'fiesta' }), queryParamMap: convertToParamMap({}) } } },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const load = (theme: Record<string, string>) => {
    fixture = TestBed.createComponent(PublicEventComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url.endsWith('/public/events/fiesta')).flush({
      event: {
        _id: 'e1', title: 'Fiesta 2030', description: 'Descripción original', date: '2030-01-01', startTime: '21:00',
        capacity: 0, price: 0, status: 'published',
        invitationDesign: {
          version: '1', background: { type: 'color', color: '#000', overlay: { color: '#000', opacity: 0 } },
          elements: [{ id: 'x', type: 'text', top: 10, left: 10, width: 80, content: 'Hola', imageUrl: '', imageHeight: 0, style: {} }],
          theme: { formBg: '#ffffff', textColor: '#0f172a', buttonBg: '#e11d48', buttonText: '#ffffff', accent: '#e11d48', ...theme },
        },
      },
      registrationsCount: 0,
      brand: null,
      venue: { name: 'Bar Centro', address: 'Av. Larco 123' },
    });
    fixture.detectChanges();
  };

  it('C3: muestra el título, el texto y el botón propios, con sus colores', () => {
    load({ detailsButton: 'Programa', detailsTitle: 'Lo que vas a vivir', detailsText: 'Párrafo uno\nPárrafo dos', detailsBg: '#111111', detailsTextColor: '#fafafa', detailsAccent: '#22c55e' });
    expect(el().querySelector('.pe-details-btn')!.textContent).toContain('Programa');
    const sheet = el().querySelector<HTMLElement>('.pe-details')!;
    expect(sheet.querySelector('#pe-details-title')!.textContent).toContain('Lo que vas a vivir');
    const ps = [...sheet.querySelectorAll('.pe-description p')].map((p) => p.textContent);
    expect(ps).toEqual(['Párrafo uno', 'Párrafo dos']);
    expect(sheet.style.getPropertyValue('--form-bg')).toBe('#111111');
    expect(sheet.style.getPropertyValue('--form-text')).toBe('#fafafa');
    expect(sheet.style.getPropertyValue('--form-accent')).toBe('#22c55e');
  });

  it('C4: sin personalizar usa los datos del evento y los colores del formulario', () => {
    load({});
    expect(el().querySelector('.pe-details-btn')!.textContent).toContain('Detalles');
    const sheet = el().querySelector<HTMLElement>('.pe-details')!;
    expect(sheet.querySelector('#pe-details-title')!.textContent).toContain('Fiesta 2030');
    expect(sheet.querySelector('.pe-description')!.textContent).toContain('Descripción original');
    expect(sheet.style.getPropertyValue('--form-bg')).toBe('#ffffff');
  });
});
