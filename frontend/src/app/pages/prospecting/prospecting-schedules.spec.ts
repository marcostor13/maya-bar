import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ProspectingSchedulesComponent } from './prospecting-schedules';
import { ProspectingApiService } from '../../core/api/prospecting-api.service';
import { ToastService } from '../../shared/toast';
import { ConfirmService } from '../../shared/confirm';
import { ProspectSchedule } from '../../shared/models/prospecting.model';

const schedule = (extra: Partial<ProspectSchedule> = {}): ProspectSchedule => ({
  _id: 's1', name: 'Clínicas de Lima', services: 'CRM', idealCustomer: '', location: 'Lima', industries: [],
  channels: ['email', 'whatsapp'], instructions: '', source: 'auto', maxResults: 20, everyValue: 2, everyUnit: 'days',
  active: true, nextRunAt: '2026-12-11T15:00:00.000Z', runs: 3, totalFound: 41, totalCostUsd: 0.3456, maxCostUsd: 5,
  createdAt: '2026-12-09T15:00:00.000Z', ...extra,
});

describe('ProspectingSchedulesComponent (HU108)', () => {
  const api = {
    schedules: vi.fn(), runSchedule: vi.fn(), updateSchedule: vi.fn(), removeSchedule: vi.fn(),
  };
  const toast = { success: vi.fn(), error: vi.fn() };
  const confirm = { confirm: vi.fn() };

  function render(list: ProspectSchedule[]) {
    api.schedules.mockReturnValue(of(list));
    TestBed.configureTestingModule({
      imports: [ProspectingSchedulesComponent],
      providers: [
        { provide: ProspectingApiService, useValue: api },
        { provide: ToastService, useValue: toast },
        { provide: ConfirmService, useValue: confirm },
      ],
    });
    const fixture = TestBed.createComponent(ProspectingSchedulesComponent);
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(() => vi.clearAllMocks());

  it('sin programaciones invita a crear la primera', () => {
    const fixture = render([]);
    const created = vi.fn();
    fixture.componentInstance.create.subscribe(created);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Deja la prospección corriendo sola');
    el.querySelector<HTMLButtonElement>('.empty .btn')!.click();
    expect(created).toHaveBeenCalled();
  });

  it('muestra cada cuánto corre, canales, encontrados y costo acumulado con su tope', () => {
    const text = (render([schedule()]).nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Clínicas de Lima');
    expect(text).toContain('Cada 2 días');
    expect(text).toContain('Correo');
    expect(text).toContain('WhatsApp');
    expect(text).toContain('3 ejecuciones');
    expect(text).toContain('41 empresas');
    expect(text).toContain('US$ 0.35 de US$ 5.00');
    expect(text).toContain('Activa');
  });

  it('quien no es de gestión las ve sin botones de ejecutar, pausar, editar ni eliminar', () => {
    api.schedules.mockReturnValue(of([schedule()]));
    const fixture = render([schedule()]);
    fixture.componentInstance.canManage = false;
    fixture.componentRef.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Clínicas de Lima');
    expect(text).not.toContain('Ejecutar ahora');
    expect(text).not.toContain('Pausar');
    expect((fixture.nativeElement as HTMLElement).querySelector('.del')).toBeNull();
  });

  it('una programación pausada muestra el motivo', () => {
    const text = (render([schedule({ active: false, lastError: 'Se alcanzó el tope de gasto (US$ 5)' })])
      .nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Pausada');
    expect(text).toContain('Se alcanzó el tope de gasto');
    expect(text).toContain('Reanudar');
  });

  it('pausar llama a la API y actualiza la tarjeta', () => {
    const fixture = render([schedule()]);
    api.updateSchedule.mockReturnValue(of(schedule({ active: false })));
    fixture.componentInstance.toggle(fixture.componentInstance.schedules()[0]);
    expect(api.updateSchedule).toHaveBeenCalledWith('s1', { active: false });
    expect(fixture.componentInstance.schedules()[0].active).toBe(false);
    expect(toast.success).toHaveBeenCalledWith('Programación en pausa');
  });

  it('ejecutar ahora abre la búsqueda creada; si falla avisa', () => {
    const fixture = render([schedule()]);
    const opened = vi.fn();
    fixture.componentInstance.opened.subscribe(opened);
    api.runSchedule.mockReturnValue(of({ _id: 'b9' }));
    fixture.componentInstance.run(fixture.componentInstance.schedules()[0]);
    expect(opened).toHaveBeenCalledWith('b9');

    api.runSchedule.mockReturnValue(throwError(() => ({ error: { message: 'La ejecución anterior todavía está buscando' } })));
    fixture.componentInstance.run(fixture.componentInstance.schedules()[0]);
    expect(toast.error).toHaveBeenCalledWith('La ejecución anterior todavía está buscando');
    expect(fixture.componentInstance.busy()).toBeNull();
  });

  it('eliminar pide confirmación y solo borra si se acepta', async () => {
    const fixture = render([schedule()]);
    confirm.confirm.mockResolvedValueOnce(false);
    await fixture.componentInstance.remove(fixture.componentInstance.schedules()[0]);
    expect(api.removeSchedule).not.toHaveBeenCalled();

    confirm.confirm.mockResolvedValueOnce(true);
    api.removeSchedule.mockReturnValue(of(undefined));
    await fixture.componentInstance.remove(fixture.componentInstance.schedules()[0]);
    expect(api.removeSchedule).toHaveBeenCalledWith('s1');
    expect(fixture.componentInstance.schedules()).toHaveLength(0);
  });
});
