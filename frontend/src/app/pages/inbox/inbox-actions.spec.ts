import { TestBed, ComponentFixture } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { InboxActionsComponent } from './inbox-actions';
import { ConversationsRealtimeService } from '../../shared/conversations-realtime';
import { ToastService } from '../../shared/toast';
import { environment } from '../../../environments/environment';

const API = environment.apiUrl;
const tick = () => new Promise(r => setTimeout(r));

describe('InboxActionsComponent · agendar llamada con enlace', () => {
  let f: ComponentFixture<InboxActionsComponent>;
  let http: HttpTestingController;
  const toast = { success: vi.fn(), error: vi.fn(), info: vi.fn() };

  async function submit(canWrite: boolean) {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      imports: [InboxActionsComponent],
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: ToastService, useValue: toast },
        { provide: ConversationsRealtimeService, useValue: { scheduledChanged$: new Subject() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    f = TestBed.createComponent(InboxActionsComponent);
    f.componentRef.setInput('conv', { _id: 'c1', channel: 'whatsapp', contact: '51999' });
    f.componentRef.setInput('canWrite', canWrite);
    f.detectChanges();
    f.componentInstance.open('call');
    http.expectOne(`${API}/calendar/connections`).flush({ connections: [{ _id: 'g1', provider: 'google', email: 'a@b.c', isDefault: true }] });
    const done = f.componentInstance.submit('call');
    http.expectOne(`${API}/calendar/events`).flush({ provider: 'google', joinUrl: 'https://meet.example/x' });
    await tick();
    http.expectOne(r => r.method === 'POST' && r.url.endsWith('/c1/tasks')).flush({});
    await tick();
    return done;
  }

  it('si no se puede escribir, agenda sin intentar el mensaje', async () => {
    const done = submit(false);
    await done;
    http.expectNone(`${API}/conversations/c1/messages`);
    expect(toast.success).toHaveBeenCalled();
    expect(f.componentInstance.modal()).toBeNull();
  });

  it('si falla el mensaje, la cita queda y el diálogo se cierra para no duplicarla', async () => {
    const done = submit(true);
    await tick(); await tick(); await tick();
    http.expectOne(`${API}/conversations/c1/messages`).flush({ message: 'x' }, { status: 409, statusText: 'x' });
    await done;
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Llamada agendada, pero'));
    expect(f.componentInstance.modal()).toBeNull();
  });
});
