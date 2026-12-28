import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FilterBarComponent, type FilterChip } from './filter-bar';
import { EmptyStateComponent, FieldComponent, PageHeaderComponent } from './ui';

@Component({
  imports: [FieldComponent, PageHeaderComponent, EmptyStateComponent, FilterBarComponent],
  template: `
    <app-page-header title="Clientes" subtitle="Tu base"><button actions>Nuevo</button></app-page-header>
    <app-field label="Nombre" hint="Como en su DNI" [error]="error()" [required]="true"><input /></app-field>
    <app-field label="Correo"><input id="propio" /></app-field>
    <app-empty-state title="Sin clientes" text="Crea el primero"><button>Crear</button></app-empty-state>
    <app-filter-bar [(query)]="query" placeholder="Buscar cliente" [chips]="chips()" [total]="3" (removed)="log($event)" (cleared)="log('todo')">
      <select filters aria-label="Origen"></select>
    </app-filter-bar>`,
})
class HostComponent {
  error = signal('');
  query = signal('');
  chips = signal<FilterChip[]>([{ key: 'src', label: 'Origen: Web' }]);
  events: string[] = [];
  log(e: string) { this.events.push(e); }
}

describe('piezas compartidas', () => {
  const setup = async () => {
    const f = TestBed.createComponent(HostComponent);
    await f.whenStable();
    return { f, el: f.nativeElement as HTMLElement };
  };

  it('el campo une etiqueta, ayuda y error al control', async () => {
    const { f, el } = await setup();
    const input = el.querySelector<HTMLInputElement>('app-field input')!;
    expect(input.labels?.[0].textContent).toContain('Nombre');
    expect(el.querySelector(`#${input.getAttribute('aria-describedby')}`)?.textContent).toBe('Como en su DNI');
    f.componentInstance.error.set('Escribe el nombre');
    await f.whenStable();
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(el.querySelector(`#${input.getAttribute('aria-describedby')}`)?.textContent).toBe('Escribe el nombre');
    expect(el.querySelector<HTMLInputElement>('#propio')?.labels?.[0].textContent).toContain('Correo');
  });

  it('cabecera y estado vacío muestran título, texto y acción', async () => {
    const { el } = await setup();
    expect(el.querySelector('h1')?.textContent).toBe('Clientes');
    expect(el.querySelector('app-page-header button')?.textContent).toBe('Nuevo');
    expect(el.querySelector('app-empty-state')?.textContent).toContain('Crea el primero');
  });

  it('la barra busca, quita un filtro y abre el panel con sus controles', async () => {
    const { f, el } = await setup();
    const search = el.querySelector<HTMLInputElement>('input[type=search]')!;
    search.value = 'ana';
    search.dispatchEvent(new Event('input'));
    expect(f.componentInstance.query()).toBe('ana');
    el.querySelector<HTMLButtonElement>('[aria-label="Quitar filtro Origen: Web"]')!.click();
    expect(f.componentInstance.events).toEqual(['src']);

    el.querySelector<HTMLButtonElement>('[aria-haspopup=dialog]')!.click();
    await f.whenStable();
    const dialog = el.querySelector('[role=dialog]')!;
    expect(dialog.querySelector('select')).not.toBeNull();
    expect(dialog.textContent).toContain('Ver 3');
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await f.whenStable();
    expect(el.querySelector('[role=dialog]')).toBeNull();
  });
});
