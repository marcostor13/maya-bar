import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { AdminSeoComponent, SeoConfigView, SeoRun } from './seo-admin';
import { SeoDraft, SeoDraftsComponent, toForm, toPage } from './seo-drafts';
import { ToastService } from '../../shared/toast';
import { ConfirmService } from '../../shared/confirm';
import { environment } from '../../../environments/environment';

const API = `${environment.apiUrl}/admin/seo`;
const CFG: SeoConfigView = {
  notifyEmail: '', defaultNotifyEmail: 'admin@ignia.site', questionsPerDay: 6, gscProperty: 'sc-domain:mayacrm.site',
  gscConfigured: false, geoProviders: ['claude', 'openai'], cronEnabled: true,
};
const geo = (provider: 'claude' | 'openai', mentioned: boolean) => ({
  questionId: 'q01', question: '¿Mejor CRM con WhatsApp?', provider, model: 'm', mentioned, cited: mentioned,
  competitors: ['Kommo'], sources: [], excerpt: 'Texto',
});
const RUN: SeoRun = {
  _id: 'r1', date: '2026-12-04', status: 'done', trigger: 'cron',
  technical: { checked: 40, issues: [{ url: 'https://mayacrm.site/x', code: 'noindex', detail: 'La página tiene noindex' }] },
  indexnow: { sent: ['https://mayacrm.site/x'] },
  geo: [geo('claude', true), geo('openai', false)],
  gsc: { configured: false },
  failures: {},
  alerts: ['Problema técnico nuevo en https://mayacrm.site/x: La página tiene noindex'],
};

describe('AdminSeoComponent (HU103)', () => {
  let http: HttpTestingController;
  const toast = { success: vi.fn(), error: vi.fn(), warning: vi.fn() };

  async function render(runs: SeoRun[] = [RUN]) {
    await TestBed.configureTestingModule({
      imports: [AdminSeoComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: ToastService, useValue: toast }],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const f = TestBed.createComponent(AdminSeoComponent);
    f.detectChanges();
    http.expectOne((r) => r.url === `${API}/runs`).flush(runs);
    http.expectOne(`${API}/config`).flush(CFG);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    return { f, c: f.componentInstance, el: f.nativeElement as HTMLElement };
  }
  const q = (el: HTMLElement, test: string) => el.querySelector(`[data-test="${test}"]`) as HTMLElement;

  afterEach(() => { http?.verify(); vi.clearAllMocks(); });

  it('C8: muestra la última corrida: técnico, GEO por asistente, alertas y Search Console sin configurar', async () => {
    const { el } = await render();
    expect(q(el, 'stat-tech').textContent).toContain('1');
    expect(q(el, 'stat-geo').textContent).toContain('1 / 2');
    expect(q(el, 'stat-gsc').textContent).toContain('Sin configurar');
    expect(q(el, 'alerts').textContent).toContain('Problema técnico nuevo');
    const geoTable = q(el, 'geo').textContent ?? '';
    expect(geoTable).toContain('ChatGPT');
    expect(geoTable).toContain('Claude');
    expect(geoTable).toContain('Menciona a Maya');
    expect(geoTable).toContain('No menciona');
    expect(q(el, 'issues').textContent).toContain('noindex');
  });

  it('sin corridas muestra el estado vacío', async () => {
    const { el } = await render([]);
    expect(q(el, 'empty')).toBeTruthy();
  });

  it('C7: correr ahora pone la corrida nueva arriba y avisa con toast; un 429 avisa el error', async () => {
    const { f, c, el } = await render();
    (q(el, 'run') as HTMLButtonElement).click();
    http.expectOne({ method: 'POST', url: `${API}/run` }).flush({ ...RUN, alerts: [] });
    f.detectChanges();
    expect(c.runs()).toHaveLength(1);
    expect(toast.success).toHaveBeenCalledWith('Listo: sin cambios');
    c.runNow();
    http.expectOne(`${API}/run`).flush({ message: 'Espera unos minutos' }, { status: 429, statusText: 'Too Many' });
    expect(toast.error).toHaveBeenCalledWith('Espera unos minutos');
  });

  it('C5/C7: guardar la configuración manda la cuenta de servicio solo si se pegó y la limpia', async () => {
    const { f, c, el } = await render();
    c.tab.set('config');
    f.detectChanges();
    c.form.questionsPerDay = 10;
    (q(el, 'save') as HTMLButtonElement).click();
    let req = http.expectOne({ method: 'PUT', url: `${API}/config` });
    expect(req.request.body).toEqual({ notifyEmail: '', questionsPerDay: 10, gscProperty: 'sc-domain:mayacrm.site' });
    req.flush(CFG);
    c.form.gscCredentials = '{"client_email":"a@b.iam.gserviceaccount.com"}';
    c.save();
    req = http.expectOne(`${API}/config`);
    expect(req.request.body.gscCredentials).toContain('client_email');
    req.flush({ ...CFG, gscConfigured: true });
    expect(c.form.gscCredentials).toBe('');
    expect(c.cfg()?.gscConfigured).toBe(true);
    expect(toast.success).toHaveBeenCalledWith('Configuración guardada');
  });

  it('verificación por DNS: pide el TXT, lo muestra y verifica; los errores van al toast', async () => {
    const { f, c, el } = await render();
    c.cfg.set({ ...CFG, gscConfigured: true });
    c.tab.set('config');
    f.detectChanges();
    expect((q(el, 'gsc-check') as HTMLButtonElement).disabled).toBe(true);

    (q(el, 'gsc-token') as HTMLButtonElement).click();
    http
      .expectOne({ method: 'POST', url: `${API}/gsc/verification-token` })
      .flush({ domain: 'mayacrm.site', type: 'TXT', host: '@', value: 'google-site-verification=abc' });
    f.detectChanges();
    expect(q(el, 'gsc-txt').textContent).toContain('google-site-verification=abc');

    (q(el, 'gsc-check') as HTMLButtonElement).click();
    http
      .expectOne({ method: 'POST', url: `${API}/gsc/verify` })
      .flush({ message: 'Google no encontró el registro TXT' }, { status: 400, statusText: 'Bad Request' });
    expect(toast.error).toHaveBeenCalledWith('Google no encontró el registro TXT');

    c.verifyGsc();
    http.expectOne(`${API}/gsc/verify`).flush({ verified: true, domain: 'mayacrm.site' });
    expect(toast.success).toHaveBeenCalledWith('Listo: la cuenta de servicio ya es propietaria de mayacrm.site');
    expect(c.txt()).toBeNull();
  });
});

const DRAFT: SeoDraft = {
  _id: 'd1', slug: 'guias/elegir-crm', status: 'draft', keyword: 'crm whatsapp', reason: 'Consulta sin página',
  createdAt: '2026-12-04T13:00:00Z',
  page: {
    title: 'Cómo elegir un CRM', description: 'Descripción', h1: 'Cómo elegir', answer: 'Respuesta',
    sections: [{ h2: '¿Qué es?', paragraphs: ['Uno.', 'Dos [VERIFICAR].'], items: ['a', 'b'], steps: [] }],
    faqs: [{ q: '¿Hay prueba?', a: 'No.' }], related: ['crm-whatsapp'],
  },
};

describe('SeoDraftsComponent (HU104)', () => {
  let http: HttpTestingController;
  const toast = { success: vi.fn(), error: vi.fn(), warning: vi.fn() };
  const confirm = { confirm: vi.fn().mockResolvedValue(true) };
  const D = `${API}/drafts`;

  async function render() {
    await TestBed.configureTestingModule({
      imports: [SeoDraftsComponent],
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: ToastService, useValue: toast }, { provide: ConfirmService, useValue: confirm },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const f = TestBed.createComponent(SeoDraftsComponent);
    f.detectChanges();
    http.expectOne(D).flush([DRAFT]);
    f.detectChanges();
    return { f, c: f.componentInstance, el: f.nativeElement as HTMLElement };
  }

  afterEach(() => { http?.verify(); vi.clearAllMocks(); });

  it('el formulario ida y vuelta conserva la guía (párrafos por línea en blanco, listas por línea)', () => {
    const f = toForm(DRAFT);
    expect(f.slug).toBe('elegir-crm');
    expect(f.sections[0].paragraphs).toBe('Uno.\n\nDos [VERIFICAR].');
    expect(toPage(f)).toEqual(DRAFT.page);
  });

  it('avisa los [VERIFICAR] y publicar guarda, confirma y publica', async () => {
    const { f, c, el } = await render();
    (el.querySelector('[data-test="edit"]') as HTMLButtonElement).click();
    f.detectChanges();
    expect(el.querySelector('[data-test="verify"]')?.textContent).toContain('1 dato');
    await c.publish();
    expect(confirm.confirm).toHaveBeenCalled();
    const patch = http.expectOne({ method: 'PATCH', url: `${D}/d1` });
    expect(patch.request.body.slug).toBe('elegir-crm');
    patch.flush(DRAFT);
    http.expectOne({ method: 'POST', url: `${D}/d1/publish` }).flush({ ...DRAFT, status: 'published' });
    expect(toast.success).toHaveBeenCalledWith('Guía publicada');
    expect(c.form()).toBeNull();
    expect(c.drafts()[0].status).toBe('published');
  });

  it('un error al publicar (por ejemplo [VERIFICAR]) se avisa con toast', async () => {
    const { c } = await render();
    c.open(DRAFT);
    await c.publish();
    http.expectOne(`${D}/d1`).flush(DRAFT);
    http.expectOne(`${D}/d1/publish`).flush({ message: 'Quedan datos marcados con [VERIFICAR]' }, { status: 400, statusText: 'Bad' });
    expect(toast.error).toHaveBeenCalledWith('Quedan datos marcados con [VERIFICAR]');
    expect(c.form()).not.toBeNull();
  });

  it('descartar pide confirmación de peligro', async () => {
    const { c } = await render();
    c.open(DRAFT);
    await c.reject();
    expect(confirm.confirm).toHaveBeenCalledWith(expect.objectContaining({ danger: true }));
    http.expectOne({ method: 'POST', url: `${D}/d1/reject` }).flush({ ...DRAFT, status: 'rejected' });
    expect(toast.success).toHaveBeenCalledWith('Guía descartada');
  });
});
