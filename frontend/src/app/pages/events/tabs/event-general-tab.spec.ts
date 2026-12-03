import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { EventGeneralTabComponent } from './event-general-tab';
import { EventDetailStore } from '../event-detail.store';
import { EventsApiService } from '../../../core/api/events-api.service';
import { ToastService } from '../../../shared/toast';

/** HU96: logo del evento para la miniatura al compartir. */
describe('EventGeneralTabComponent: logo del evento (HU96)', () => {
  const upload = vi.fn();
  const toast = { success: vi.fn(), error: vi.fn() };

  function setup() {
    upload.mockReset().mockReturnValue(of({ url: 'https://cdn.test/logo.png', key: 'k', contentType: 'image/png' }));
    toast.success.mockReset();
    toast.error.mockReset();
    TestBed.configureTestingModule({
      imports: [EventGeneralTabComponent],
      providers: [
        provideRouter([]),
        EventDetailStore,
        { provide: EventsApiService, useValue: { upload } },
        { provide: ToastService, useValue: toast },
      ],
    });
    const f = TestBed.createComponent(EventGeneralTabComponent);
    f.detectChanges();
    return { f, c: f.componentInstance, store: TestBed.inject(EventDetailStore) };
  }

  const pick = (file: File) => ({ target: { files: [file], value: 'x' } }) as unknown as Event;

  it('C1: sube el logo, lo deja en el evento (pendiente de guardar) y se puede quitar', async () => {
    const { f, c, store } = setup();
    await c.onLogoChange(pick(new File(['x'], 'logo.png', { type: 'image/png' })));
    expect(upload).toHaveBeenCalled();
    expect(store.logoUrl()).toBe('https://cdn.test/logo.png');
    expect(store.dirty()).toBe(true);
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).querySelector('.logo-thumb img')?.getAttribute('src')).toBe('https://cdn.test/logo.png');
    c.removeLogo();
    expect(store.logoUrl()).toBe('');
  });

  it('C2: rechaza archivos que no son imagen sin subirlos', async () => {
    const { c, store } = setup();
    await c.onLogoChange(pick(new File(['x'], 'doc.pdf', { type: 'application/pdf' })));
    expect(upload).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalled();
    expect(store.logoUrl()).toBe('');
  });
});
