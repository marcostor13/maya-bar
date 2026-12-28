import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PermissionsService } from '../../auth/permissions.service';
import { TemplateChannelsComponent } from './template-channels';

describe('TemplateChannelsComponent (HU145 C1)', () => {
  const links = (mods: string[]) => {
    TestBed.configureTestingModule({
      imports: [TemplateChannelsComponent],
      providers: [provideRouter([]), { provide: PermissionsService, useValue: { can: (m: string) => mods.includes(m) } }],
    });
    const f = TestBed.createComponent(TemplateChannelsComponent);
    f.detectChanges();
    return [...(f.nativeElement as HTMLElement).querySelectorAll('a')].map(a => a.getAttribute('href'));
  };

  it('ofrece los tres canales con sus rutas de siempre', () =>
    expect(links(['templates', 'campaigns'])).toEqual(['/plantillas', '/plantillas-email', '/plantillas-texto']));
  it('sin permiso de WhatsApp quedan los otros dos', () =>
    expect(links(['campaigns'])).toEqual(['/plantillas-email', '/plantillas-texto']));
  it('con un solo canal no hay filtro', () => expect(links(['templates'])).toEqual([]));
});
