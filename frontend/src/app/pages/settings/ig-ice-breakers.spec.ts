import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { IgIceBreakersComponent } from './ig-ice-breakers';
import { MsProfileFormComponent } from './ms-profile-form';
import { AccountsApiService } from '../../core/api/accounts-api.service';
import { ToastService } from '../../shared/toast';
import { ConfirmService } from '../../shared/confirm';
import { provideRouter } from '@angular/router';

describe('Preguntas frecuentes y menú (HU120)', () => {
  const api = {
    getIgIceBreakers: vi.fn(),
    setIgIceBreakers: vi.fn(),
    getMsProfile: vi.fn(),
    setMsProfile: vi.fn(),
  };
  const toast = { success: vi.fn(), error: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AccountsApiService, useValue: api },
        { provide: ToastService, useValue: toast },
        { provide: ConfirmService, useValue: { confirm: vi.fn().mockResolvedValue(true) } },
      ],
    });
  });

  it('C3: publica solo las preguntas escritas y muestra el error de Meta', () => {
    api.getIgIceBreakers.mockReturnValue(of({ questions: ['¿Horario?'] }));
    const f = TestBed.createComponent(IgIceBreakersComponent);
    f.componentRef.setInput('accountId', 'ig1');
    f.detectChanges();
    const c = f.componentInstance;
    expect(c.questions()).toEqual(['¿Horario?']);
    c.add();
    c.setAt(1, '  ');
    api.setIgIceBreakers.mockReturnValue(of({ questions: ['¿Horario?'] }));
    c.save();
    expect(api.setIgIceBreakers).toHaveBeenCalledWith('ig1', ['¿Horario?']);
    expect(toast.success).toHaveBeenCalled();

    api.setIgIceBreakers.mockReturnValue(throwError(() => ({ error: { message: 'Falta un permiso' } })));
    c.save();
    expect(toast.error).toHaveBeenCalledWith('Falta un permiso');
  });

  it('C4: el menú exige título y https, y activa «Empezar»', () => {
    api.getMsProfile.mockReturnValue(of({ greeting: '', getStarted: false, menu: [] }));
    const f = TestBed.createComponent(MsProfileFormComponent);
    f.componentRef.setInput('accountId', 'ms1');
    f.detectChanges();
    const c = f.componentInstance;
    c.addItem();
    expect(c.form.getStarted).toBe(true);
    expect(c.dirty()).toBe(true);
    c.save();
    expect(toast.error).toHaveBeenCalledWith('Completa el título y el destino de cada opción del menú');
    c.form.menu[0] = { title: 'Web', type: 'url', value: 'http://x.pe' };
    c.save();
    expect(api.setMsProfile).not.toHaveBeenCalled();
    c.form.menu[0].value = 'https://x.pe';
    api.setMsProfile.mockReturnValue(of({ greeting: '', getStarted: true, menu: c.form.menu }));
    c.save();
    expect(api.setMsProfile).toHaveBeenCalledWith('ms1', expect.objectContaining({ getStarted: true }));
    expect(toast.success).toHaveBeenCalledWith('Saludo y menú publicados en Messenger');
  });
});
