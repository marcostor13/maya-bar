import { TestBed, ComponentFixture } from '@angular/core/testing';
import { SaleDialogComponent, type SaleDialogResult } from './sale-dialog';

describe('SaleDialogComponent (HU110)', () => {
  let fixture: ComponentFixture<SaleDialogComponent>;
  const el = () => fixture.nativeElement as HTMLElement;
  const button = (label: string) =>
    Array.from(el().querySelectorAll<HTMLButtonElement>('button')).find(b => (b.textContent ?? '').trim() === label)!;

  async function mount(inputs: Record<string, unknown> = {}) {
    await TestBed.configureTestingModule({ imports: [SaleDialogComponent] }).compileComponents();
    fixture = TestBed.createComponent(SaleDialogComponent);
    for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function type(value: string) {
    const input = el().querySelector<HTMLInputElement>('#sd-value')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('C7: es un diálogo accesible que explica que la venta va a Meta Ads', async () => {
    await mount({ name: 'Ana' });
    const dialog = el().querySelector('[role="dialog"]')!;
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-labelledby')).toBe('sd-title');
    expect(el().textContent).toContain('La oportunidad de Ana queda ganada');
    expect(el().textContent).toContain('Meta recibe la compra');
  });

  it('C7: no deja registrar sin un monto mayor que 0', async () => {
    await mount();
    expect(button('Registrar venta').disabled).toBe(true);
    await type('0');
    expect(button('Registrar venta').disabled).toBe(true);
  });

  it('C7: devuelve el monto y la moneda', async () => {
    await mount();
    const result = vi.fn();
    fixture.componentInstance.confirmed.subscribe((r: SaleDialogResult) => result(r));
    await type('490');
    button('Registrar venta').click();
    expect(result).toHaveBeenCalledWith({ value: 490, currency: 'PEN' });
  });

  it('C7: mientras envía no registra dos veces', async () => {
    await mount({ busy: true });
    const result = vi.fn();
    fixture.componentInstance.confirmed.subscribe(result);
    await type('490');
    expect(button('Registrar venta').disabled).toBe(true);
    fixture.componentInstance.confirm();
    expect(result).not.toHaveBeenCalled();
  });

  it('Escape y Cancelar cierran', async () => {
    await mount();
    const cancelled = vi.fn();
    fixture.componentInstance.cancelled.subscribe(cancelled);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    button('Cancelar').click();
    expect(cancelled).toHaveBeenCalledTimes(2);
  });

  it('usa la moneda de la oportunidad y no cierra con Esc mientras envía', async () => {
    await mount({ initialCurrency: 'USD', busy: true });
    expect(fixture.componentInstance.currency).toBe('USD');
    const cancelled = vi.fn();
    fixture.componentInstance.cancelled.subscribe(cancelled);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(cancelled).not.toHaveBeenCalled();
  });
});
