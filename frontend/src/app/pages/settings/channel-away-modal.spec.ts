import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ChannelAwayModalComponent } from './channel-away-modal';
import { AccountsApiService } from '../../core/api/accounts-api.service';
import { ToastService } from '../../shared/toast';

describe('ChannelAwayModalComponent (HU122)', () => {
  const api = { getAway: vi.fn(), setAway: vi.fn() };
  const toast = { success: vi.fn(), error: vi.fn() };

  const create = () => {
    const f = TestBed.createComponent(ChannelAwayModalComponent);
    f.componentRef.setInput('channel', 'messenger');
    f.componentRef.setInput('accountId', 'ms1');
    f.detectChanges();
    return f;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    api.getAway.mockReturnValue(of({ enabled: false, text: '', from: 9, to: 18 }));
    TestBed.configureTestingModule({
      providers: [
        { provide: AccountsApiService, useValue: api },
        { provide: ToastService, useValue: toast },
      ],
    });
  });

  it('C4: no activa sin texto y guarda con toast', () => {
    const f = create();
    const c = f.componentInstance;
    expect(api.getAway).toHaveBeenCalledWith('messenger', 'ms1');
    c.form.enabled = true;
    c.save();
    expect(toast.error).toHaveBeenCalledWith('Escribe el mensaje fuera de horario');
    expect(api.setAway).not.toHaveBeenCalled();

    c.form.text = 'Cerrado por hoy';
    api.setAway.mockReturnValue(of({ ...c.form }));
    const closed = vi.fn();
    c.closed.subscribe(closed);
    c.save();
    expect(api.setAway).toHaveBeenCalledWith('messenger', 'ms1', expect.objectContaining({ enabled: true, text: 'Cerrado por hoy' }));
    expect(toast.success).toHaveBeenCalledWith('Respuesta fuera de horario activada');
    expect(closed).toHaveBeenCalled();
  });

  it('muestra el error del servidor', () => {
    const c = create().componentInstance;
    c.form.from = 9;
    c.form.to = 9;
    c.save();
    expect(toast.error).toHaveBeenCalledWith('La hora de apertura y la de cierre no pueden ser iguales');
    c.form.to = 18;
    api.setAway.mockReturnValue(throwError(() => ({ error: { message: ['text must be shorter'] } })));
    c.save();
    expect(toast.error).toHaveBeenCalledWith('text must be shorter');
  });
});
