import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { CommandPaletteComponent } from './command-palette';
import { buildNav } from './nav-model';

describe('CommandPaletteComponent', () => {
  let http: HttpTestingController;
  const router = { navigate: vi.fn() };

  const setup = async (contacts = true) => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: Router, useValue: router }],
    });
    http = TestBed.inject(HttpTestingController);
    const f = TestBed.createComponent(CommandPaletteComponent);
    f.componentRef.setInput('groups', buildNav('TENANT_ADMIN', () => true));
    f.componentRef.setInput('contacts', contacts);
    await f.whenStable();
    return f;
  };
  const wait = () => new Promise(r => setTimeout(r, 300));
  const type = async (f: Awaited<ReturnType<typeof setup>>, text: string) => {
    f.componentInstance.onQuery(text);
    await f.whenStable();
    await wait();
  };
  const key = (f: Awaited<ReturnType<typeof setup>>, k: string) =>
    f.nativeElement.querySelector('input').dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));

  beforeEach(() => router.navigate.mockReset());

  it('abre la página marcada con las flechas y Enter', async () => {
    const f = await setup(false);
    await type(f, 'marketing');
    key(f, 'ArrowDown');
    await f.whenStable();
    const input = f.nativeElement.querySelector('input');
    const active = f.nativeElement.querySelector(`#${input.getAttribute('aria-activedescendant')}`);
    expect(active.getAttribute('aria-selected')).toBe('true');
    expect(active.textContent).toContain('Automatizaciones');
    key(f, 'Enter');
    expect(router.navigate).toHaveBeenCalledWith(['/automatizaciones'], {});
  });

  it('busca clientes desde 2 letras y abre su ficha', async () => {
    const f = await setup();
    await type(f, 'x');
    http.expectNone(() => true);
    await type(f, 'xiomara');
    http.expectOne(r => r.url.endsWith('/customers') && r.params.get('search') === 'xiomara')
      .flush([{ _id: 'c1', name: 'Xiomara Paz', phone: '51999' }]);
    await f.whenStable();
    // Un espacio al final no pierde lo encontrado.
    await type(f, 'xiomara ');
    expect(f.componentInstance.results().some(r => r.view === 'c1')).toBe(true);
    http.match(r => r.url.endsWith('/customers')).forEach(r => r.flush([{ _id: 'c1', name: 'Xiomara Paz', phone: '51999' }]));
    await f.whenStable();
    key(f, 'Enter');
    expect(router.navigate).toHaveBeenCalledWith(['/customers'], { queryParams: { view: 'c1' } });
  });

  it('si falla la búsqueda de clientes lo dice y conserva las páginas', async () => {
    const f = await setup();
    await type(f, 'campañas');
    http.expectOne(r => r.url.endsWith('/customers')).flush('', { status: 500, statusText: 'x' });
    await f.whenStable();
    expect(f.nativeElement.querySelector('[role=status]').textContent).toContain('No se pudieron buscar clientes');
    expect(f.componentInstance.results()[0].label).toBe('Campañas');
  });

  it('sin permiso de Clientes no los busca', async () => {
    const f = await setup(false);
    await type(f, 'carla');
    http.expectNone(() => true);
    expect(f.nativeElement.querySelector('[role=status]').textContent).toContain('Sin resultados');
  });
});
