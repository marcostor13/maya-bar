import { TestBed, ComponentFixture } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { WaTemplatePickerComponent, type ChatTemplate } from './wa-template-picker';
import { windowState, formatLeft, renderTemplate, WINDOW_MS } from './wa-window';
import { ToastService } from '../../shared/toast';
import { environment } from '../../../environments/environment';

const API = environment.apiUrl;
const HOUR = 3_600_000;
const toast = { success: vi.fn(), error: vi.fn() };

const tpl = (data: Partial<ChatTemplate> = {}): ChatTemplate => ({
  _id: 't1',
  name: 'seguimiento',
  language: 'es',
  category: 'UTILITY',
  body: 'Hola {{1}}, ¿seguimos con {{2}}?',
  variables: 2,
  headerVariable: false,
  ...data,
});

describe('windowState (HU27)', () => {
  const now = Date.parse('2026-11-21T12:00:00Z');

  it('sin ventana (QR, Instagram, correo) siempre se puede escribir', () => {
    expect(windowState(null, undefined, now)).toEqual({ applies: false, open: true, msLeft: 0 });
    expect(windowState({ applies: false, open: true, expiresAt: null }, undefined, now).open).toBe(true);
  });

  it('cuenta atrás desde lo que dijo el servidor y se cierra al vencer', () => {
    const server = { applies: true, open: true, expiresAt: new Date(now + 3 * HOUR).toISOString() };
    expect(windowState(server, undefined, now)).toEqual({ applies: true, open: true, msLeft: 3 * HOUR });
    expect(windowState(server, undefined, now + 3 * HOUR).open).toBe(false);
  });

  it('C2: un entrante nuevo reabre la ventana sin volver a preguntar', () => {
    const closed = { applies: true, open: false, expiresAt: new Date(now - HOUR).toISOString() };
    expect(windowState(closed, undefined, now).open).toBe(false);
    const justNow = new Date(now - 60_000).toISOString();
    const w = windowState(closed, justNow, now);
    expect(w.open).toBe(true);
    expect(w.msLeft).toBe(WINDOW_MS - 60_000);
  });

  it('formatea el tiempo y rellena la vista previa', () => {
    expect(formatLeft(3 * HOUR + 20 * 60_000)).toBe('3 h 20 min');
    expect(formatLeft(2 * HOUR)).toBe('2 h');
    expect(formatLeft(45 * 60_000)).toBe('45 min');
    expect(formatLeft(10_000)).toBe('menos de 1 min');
    expect(renderTemplate('Hola {{1}} y {{2}}', ['Ana', ' '])).toBe('Hola Ana y {{2}}');
  });
});

describe('WaTemplatePickerComponent (HU27)', () => {
  let fixture: ComponentFixture<WaTemplatePickerComponent>;
  let component: WaTemplatePickerComponent;
  let http: HttpTestingController;
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  function create(list: ChatTemplate[]) {
    fixture = TestBed.createComponent(WaTemplatePickerComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('conversationId', 'c1');
    fixture.componentRef.setInput('contactName', 'Ana Pérez');
    fixture.detectChanges();
    http.expectOne(`${API}/conversations/c1/templates`).flush(list);
    fixture.detectChanges();
  }

  beforeEach(async () => {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({
      imports: [WaTemplatePickerComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: ToastService, useValue: toast }],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const SYNC = `${API}/conversations/c1/templates/sync`;

  it('sin ninguna guardada pregunta a Meta sola y deja elegir la recién aprobada', () => {
    create([]);
    expect(text()).toContain('Buscando tus plantillas en Meta');
    http.expectOne(SYNC).flush({ templates: [tpl(), tpl({ _id: 't2', name: 'otra' })], hidden: [] });
    fixture.detectChanges();
    const options = [...(fixture.nativeElement as HTMLElement).querySelectorAll('option')].map(o => o.textContent);
    expect(options.filter(o => /seguimiento|otra/.test(o ?? '')).length).toBe(2);
  });

  it('si en Meta tampoco hay, explica dónde crearlas; si hay pero no sirven, dice por qué', () => {
    create([]);
    http.expectOne(SYNC).flush({ templates: [], hidden: [] });
    fixture.detectChanges();
    expect(text()).toContain('no tiene plantillas en Meta');
    expect(component.canSend()).toBe(false);

    component.sync();
    http.expectOne(SYNC).flush({ templates: [], hidden: [{ name: 'promo', language: 'es', reason: 'en revisión de Meta' }] });
    fixture.detectChanges();
    expect(text()).toContain('promo · es: en revisión de Meta');
    expect(text()).not.toContain('no tiene plantillas en Meta');
  });

  it('si Meta falla muestra el motivo, no que falten plantillas', () => {
    create([]);
    http.expectOne(SYNC).flush({ message: 'La cuenta no tiene WABA ID' }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(text()).toContain('La cuenta no tiene WABA ID');
    expect(text()).not.toContain('no tiene plantillas en Meta');
    expect(toast.error).toHaveBeenCalled();
  });

  it('actualizar no borra lo que ya se estaba rellenando', () => {
    create([tpl()]);
    component.setVar(1, 'tu pedido');
    component.sync();
    http.expectOne(SYNC).flush({ templates: [tpl(), tpl({ _id: 't2' })], hidden: [] });
    expect(component.selectedId()).toBe('t1');
    expect(component.vars()).toEqual(['Ana', 'tu pedido']);
  });

  it('con imagen que falta: pide el archivo, rechaza otro tipo y lo envía', () => {
    create([tpl({ variables: 0, body: 'Hola', headerType: 'IMAGE', needsMedia: true })]);
    expect(component.canSend()).toBe(false);
    const pick = (file: File) => component.upload({ target: { files: [file], value: '' } } as unknown as Event);
    pick(new File(['x'], 'a.pdf', { type: 'application/pdf' }));
    expect(toast.error).toHaveBeenCalledWith('Esta plantilla necesita una imagen JPG o PNG');
    http.expectNone(`${API}/upload?folder=wa-templates`);

    pick(new File(['x'], 'promo.png', { type: 'image/png' }));
    http.expectOne(`${API}/upload?folder=wa-templates`).flush({ url: 'https://s3/promo.png' });
    expect(component.canSend()).toBe(true);
    component.send();
    const req = http.expectOne(`${API}/conversations/c1/messages/template`);
    expect(req.request.body.headerMediaUrl).toBe('https://s3/promo.png');
    req.flush({});
  });

  it('C3: propone el nombre en {{1}}, pide el resto y envía con un id de dispositivo', () => {
    create([tpl()]);
    expect(component.selectedId()).toBe('t1');
    expect(component.vars()).toEqual(['Ana', '']);
    expect(component.canSend()).toBe(false);

    component.setVar(1, 'tu pedido');
    fixture.detectChanges();
    expect(component.preview()).toBe('Hola Ana, ¿seguimos con tu pedido?');
    expect(text()).toContain('Hola Ana, ¿seguimos con tu pedido?');
    expect(component.canSend()).toBe(true);

    const sent = vi.fn();
    component.sent.subscribe(sent);
    component.send();
    const req = http.expectOne(`${API}/conversations/c1/messages/template`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toMatchObject({ templateId: 't1', variables: ['Ana', 'tu pedido'] });
    expect(req.request.body.clientId).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
    req.flush({ _id: 'm1', template: { name: 'seguimiento' } });
    expect(sent).toHaveBeenCalledWith({ _id: 'm1', template: { name: 'seguimiento' } });
    expect(toast.success).toHaveBeenCalled();
  });

  it('cabecera con variable: no envía sin su texto', () => {
    create([tpl({ variables: 0, body: 'Hola', headerType: 'TEXT', headerText: 'Hola {{1}}', headerVariable: true })]);
    component.send();
    expect(toast.error).toHaveBeenCalledWith('Escribe el texto de la cabecera');
    http.expectNone(`${API}/conversations/c1/messages/template`);
    component.headerText = 'Ana';
    component.send();
    const req = http.expectOne(`${API}/conversations/c1/messages/template`);
    expect(req.request.body.headerText).toBe('Ana');
    req.flush({});
  });

  it('si el servidor la rechaza, muestra su motivo y no cierra', () => {
    create([tpl({ variables: 0, body: 'Hola' })]);
    const sent = vi.fn();
    component.sent.subscribe(sent);
    component.send();
    http.expectOne(`${API}/conversations/c1/messages/template`)
      .flush({ message: 'Esa plantilla no existe' }, { status: 422, statusText: 'Unprocessable' });
    expect(toast.error).toHaveBeenCalledWith('Esa plantilla no existe');
    expect(sent).not.toHaveBeenCalled();
    expect(component.sending()).toBe(false);
  });
});
