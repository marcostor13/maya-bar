import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ConversationPanelComponent } from './conversation-panel';
import { Conv, listTime } from './inbox-model';
import { ToastService } from '../../shared/toast';
import { ConfirmService } from '../../shared/confirm';
import { environment } from '../../../environments/environment';

const API = environment.apiUrl;
const conv = (over: Partial<Conv> = {}): Conv => ({
  _id: 'c1', channel: 'whatsapp', accountId: 'a1', contact: '51999', lastMessageAt: '2026-12-28T10:00:00Z',
  lastMessagePreview: 'Hola', lastMessageDirection: 'in', unreadCount: 0, autoReply: true, status: 'open',
  customerId: 'cu1', tags: ['VIP'], ...over,
});

describe('ConversationPanelComponent', () => {
  let f: ComponentFixture<ConversationPanelComponent>;
  let http: HttpTestingController;
  const toast = { success: vi.fn(), error: vi.fn(), info: vi.fn() };
  const confirm = { confirm: vi.fn() };
  const el = () => f.nativeElement as HTMLElement;
  const button = (text: string) =>
    [...el().querySelectorAll('button')].find(b => b.textContent!.includes(text)) as HTMLButtonElement;
  const card = (leads: unknown[] = []) => ({ customer: { name: 'Carla', phone: '51999', email: 'c@x.com' }, leads });

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      imports: [ConversationPanelComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), { provide: ToastService, useValue: toast }, { provide: ConfirmService, useValue: confirm }],
    });
    http = TestBed.inject(HttpTestingController);
    f = TestBed.createComponent(ConversationPanelComponent);
    f.componentRef.setInput('conv', conv());
    f.detectChanges();
    http.expectOne(`${API}/leads/stages`).flush([{ key: 'new', label: 'Nuevo' }, { key: 'won', label: 'Ganado', outcome: 'won' }]);
    http.expectOne(`${API}/conversations/tags`).flush(['VIP', 'Frecuente']);
  });
  afterEach(() => http.verify());

  const flushCard = (leads: unknown[] = []) => {
    http.expectOne(`${API}/conversations/c1/contact`).flush(card(leads));
    f.detectChanges();
  };

  it('marcar una etiqueta no la guarda hasta pulsar «Guardar etiquetas»', () => {
    flushCard();
    expect(button('Guardar etiquetas')).toBeUndefined();
    button('Frecuente').click();
    f.detectChanges();
    http.expectNone(`${API}/conversations/c1/tags`);
    const changed = vi.fn();
    f.componentInstance.changed.subscribe(changed);

    button('Guardar etiquetas').click();
    const req = http.expectOne(`${API}/conversations/c1/tags`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ tags: ['VIP', 'Frecuente'] });
    req.flush({ conversation: conv() });
    http.expectOne(`${API}/conversations/tags`).flush([]);
    expect(changed).toHaveBeenCalledWith(expect.objectContaining({ _id: 'c1', tags: ['VIP', 'Frecuente'] }));
  });

  it('reiniciar contexto pide confirmación y muestra desde cuándo lee el agente (HU147)', async () => {
    flushCard();
    const changed = vi.fn();
    f.componentInstance.changed.subscribe(changed);
    confirm.confirm.mockResolvedValueOnce(false);
    button('Reiniciar contexto').click();
    await f.whenStable();
    http.expectNone(`${API}/conversations/c1/reset-context`);

    confirm.confirm.mockResolvedValueOnce(true);
    button('Reiniciar contexto').click();
    await f.whenStable();
    const req = http.expectOne(`${API}/conversations/c1/reset-context`);
    expect(req.request.method).toBe('PATCH');
    const updated = conv({ agentContextFrom: '2026-12-30T15:00:00Z' });
    req.flush(updated);
    expect(changed).toHaveBeenCalledWith(updated);
    expect(toast.success).toHaveBeenCalled();
    f.componentRef.setInput('conv', updated);
    f.detectChanges();
    expect(button('Reiniciar contexto').textContent).toContain('Reiniciado el 30');
  });

  it('forzar la respuesta avisa del resultado y, si falla, del motivo (HU148)', async () => {
    flushCard();
    confirm.confirm.mockResolvedValueOnce(false);
    button('Responder ahora').click();
    await f.whenStable();
    http.expectNone(`${API}/conversations/c1/agent-reply`);

    confirm.confirm.mockResolvedValue(true);
    button('Responder ahora').click();
    await f.whenStable();
    f.detectChanges();
    expect(button('está respondiendo').disabled).toBe(true);
    http.expectOne(`${API}/conversations/c1/agent-reply`).flush({ message: 'La clave de IA no es válida' }, { status: 400, statusText: 'Bad Request' });
    f.detectChanges();
    expect(toast.error).toHaveBeenCalledWith('La clave de IA no es válida');

    button('Responder ahora').click();
    await f.whenStable();
    http.expectOne(`${API}/conversations/c1/agent-reply`).flush(conv());
    expect(toast.success).toHaveBeenCalledWith('El agente respondió al cliente');
  });

  it('si falla el reinicio avisa y el botón vuelve a estar disponible', async () => {
    flushCard();
    confirm.confirm.mockResolvedValueOnce(true);
    button('Reiniciar contexto').click();
    await f.whenStable();
    http.expectOne(`${API}/conversations/c1/reset-context`).flush({ message: 'Lo atiende Ana' }, { status: 409, statusText: 'Conflict' });
    f.detectChanges();
    expect(toast.error).toHaveBeenCalledWith('Lo atiende Ana');
    expect(button('Reiniciar contexto').disabled).toBe(false);
  });

  it('las etiquetas sin guardar no pasan al chat siguiente', () => {
    flushCard();
    button('Frecuente').click();
    f.componentRef.setInput('conv', conv({ _id: 'c2', customerId: undefined, tags: [] }));
    f.detectChanges();
    expect(f.componentInstance.tags()).toEqual([]);
    expect(button('Guardar etiquetas')).toBeUndefined();
  });

  it('descarta la ficha que llega tarde, de un chat que ya no está abierto', () => {
    const late = http.expectOne(`${API}/conversations/c1/contact`);
    f.componentRef.setInput('conv', conv({ _id: 'c2', customerId: undefined }));
    f.detectChanges();
    late.flush(card([{ _id: 'l1', title: 'Brackets', stage: 'new' }]));
    expect(f.componentInstance.customer()).toBeNull();
    expect(f.componentInstance.lead()).toBeNull();
  });

  it('con una oportunidad abierta no ofrece crear otra; las cerradas no cuentan', () => {
    flushCard([{ _id: 'l0', title: 'Vieja', stage: 'won', status: 'won' }]);
    expect(button('Crear')).toBeDefined();
    f.componentInstance.reload();
    flushCard([{ _id: 'l1', title: 'Brackets', stage: 'new' }]);
    expect(button('Crear')).toBeUndefined();
    expect(el().textContent).toContain('Brackets');
  });

  it('si falla «No contactar», el interruptor vuelve a su estado', () => {
    flushCard();
    const box = el().querySelectorAll<HTMLInputElement>('.p-switch')[1];
    box.click();
    expect(box.checked).toBe(true);
    http.expectOne(`${API}/conversations/c1/do-not-contact`).flush({ message: 'No se pudo' }, { status: 500, statusText: 'x' });
    expect(box.checked).toBe(false);
    expect(toast.error).toHaveBeenCalledWith('No se pudo');
  });

  it('«No contactar» a medias no se queda marcado en el chat siguiente', () => {
    flushCard();
    const box = el().querySelectorAll<HTMLInputElement>('.p-switch')[1];
    box.click();
    f.componentRef.setInput('conv', conv({ _id: 'c2', customerId: undefined }));
    f.detectChanges();
    expect(box.checked).toBe(false);
    http.expectOne(`${API}/conversations/c1/do-not-contact`).flush({ conversation: conv(), doNotContact: true });
    expect(box.checked).toBe(false);
  });

  it('las etiquetas cambiadas en la ficha llegan al chat', () => {
    const changed = vi.fn();
    f.componentInstance.changed.subscribe(changed);
    http.expectOne(`${API}/conversations/c1/contact`).flush({ customer: { name: 'Carla', tags: ['VIP', 'Nueva'] }, leads: [] });
    expect(changed).toHaveBeenCalledWith(expect.objectContaining({ _id: 'c1', tags: ['VIP', 'Nueva'] }));
  });

  it('eliminar solo aparece con permiso', () => {
    flushCard();
    expect(button('Eliminar conversación')).toBeUndefined();
    f.componentRef.setInput('canDelete', true);
    f.detectChanges();
    expect(button('Eliminar conversación')).toBeDefined();
  });
});

describe('listTime', () => {
  const now = new Date(2026, 11, 28, 9, 0);
  it('hora hoy, «Ayer», día de la semana y fecha', () => {
    expect(listTime(new Date(2026, 11, 28, 8, 2).toISOString(), now)).toContain('08:02');
    expect(listTime(new Date(2026, 11, 27, 23, 59).toISOString(), now)).toBe('Ayer');
    expect(listTime(new Date(2026, 11, 25, 8, 0).toISOString(), now)).toBe('viernes');
    expect(listTime(new Date(2026, 11, 1, 8, 0).toISOString(), now)).toBe('01/12/26');
    expect(listTime('', now)).toBe('');
  });
});
