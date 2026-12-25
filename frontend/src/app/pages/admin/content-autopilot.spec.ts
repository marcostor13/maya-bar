import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminContentComponent, AutopilotConfig, ContentPiece } from './content-autopilot';
import { ToastService } from '../../shared/toast';
import { ConfirmService } from '../../shared/confirm';
import { environment } from '../../../environments/environment';

const API = `${environment.apiUrl}/admin/content`;
const ch = (connected: boolean, extra = {}) => ({ enabled: connected, time: '12:00', connected, ...extra });
const CFG: AutopilotConfig = {
  enabled: false, mode: 'review', days: [1, 2, 3, 4, 5, 6], saturdayChannels: ['blog', 'instagram'],
  pillars: ['funcion'], allPillars: { funcion: 'Una función', industria: 'Industria' }, notifyEmail: '',
  defaultNotifyEmail: 'ventas@test', maxAiCallsPerDay: 12, cronEnabled: true, aiConfigured: true,
  channels: {
    blog: ch(true, { time: '08:00' }), linkedin: ch(false), facebook: ch(true, { accountId: '9', authError: 'Facebook: token vencido' }),
    instagram: ch(false), tiktok: ch(false, { tiktokMode: 'inbox' }), youtube: ch(false),
  },
};
const PIECE: ContentPiece = {
  _id: 'p1', day: '2026-12-22', status: 'needs_review', pillar: 'funcion', topic: 'Tema', slug: 'guias/x', title: 'Guía X',
  derivatives: {
    linkedin: 'Texto LinkedIn', facebook: 'Texto Facebook', instagram: 'Texto IG', hashtags: ['ventas'],
    slides: [{ title: 'Uno', body: 'a' }], videoTitle: 'Video', videoDescription: 'Desc',
  },
  assets: { feed: ['https://s3/feed-1.jpg'], video: 'https://s3/video.mp4' },
  score: 6, scoreNotes: 'Falta gancho', problems: ['Puntaje de calidad 6/10 (mínimo 7)'],
  posts: [
    { channel: 'blog', status: 'pending', scheduledFor: '2026-12-22T13:00:00Z', attempts: 0 },
    { channel: 'facebook', status: 'skipped', scheduledFor: '2026-12-22T17:00:00Z', attempts: 0, error: 'Sin conectar: copia el texto desde el panel' },
  ],
  error: '',
};

describe('AdminContentComponent (HU130–HU135)', () => {
  let http: HttpTestingController;
  const toast = { success: vi.fn(), error: vi.fn(), warning: vi.fn() };
  const confirm = { confirm: vi.fn(() => Promise.resolve(true)) };

  async function render(pieces: ContentPiece[] = [PIECE], cfg = CFG) {
    await TestBed.configureTestingModule({
      imports: [AdminContentComponent],
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: ToastService, useValue: toast }, { provide: ConfirmService, useValue: confirm },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const f = TestBed.createComponent(AdminContentComponent);
    f.detectChanges();
    http.expectOne(`${API}/config`).flush(cfg);
    http.expectOne(`${API}/pieces`).flush(pieces);
    http.expectOne(`${API}/topics`).flush([]);
    http.expectOne(`${API}/ranking`).flush([{ pillar: 'funcion', pieces: 2, score: 30, signups: 1 }]);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    return { f, c: f.componentInstance, el: f.nativeElement as HTMLElement };
  }
  const q = (el: HTMLElement, t: string) => el.querySelector(`[data-test="${t}"]`) as HTMLElement;

  afterEach(() => { http?.verify(); vi.clearAllMocks(); TestBed.resetTestingModule(); });

  it('avisa que está apagado y lista las piezas; al abrir muestra problemas, redes y textos', async () => {
    const { f, el } = await render();
    expect(q(el, 'off').textContent).toContain('apagado');
    const head = q(el, 'piece-2026-12-22').querySelector('.piece-head') as HTMLButtonElement;
    expect(head.textContent).toContain('Necesita revisión');
    head.click();
    f.detectChanges();
    expect(q(el, 'problems').textContent).toContain('6/10');
    expect(q(el, 'post-facebook').textContent).toContain('Sin conectar');
    // Con problemas no se puede aprobar.
    expect((q(el, 'approve') as HTMLButtonElement).disabled).toBe(true);
    await f.whenStable();
    f.detectChanges();
    expect(el.querySelector('textarea')?.value ?? '').toContain('Texto LinkedIn');
  });

  it('guardar los textos manda los hashtags sin # y reemplaza la pieza', async () => {
    const { f, c, el } = await render();
    c.toggle(PIECE);
    f.detectChanges();
    c.edit.update((e) => (e ? { ...e, tags: '#ventas #crm', facebook: 'Nuevo' } : e));
    q(el, 'save-texts').click();
    const req = http.expectOne(`${API}/pieces/p1`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toMatchObject({ facebook: 'Nuevo', hashtags: ['ventas', 'crm'] });
    req.flush({ ...PIECE, problems: [], status: 'needs_review', derivatives: { ...PIECE.derivatives!, facebook: 'Nuevo' } });
    f.detectChanges();
    expect(toast.success).toHaveBeenCalledWith('Cambios guardados');
    expect(c.pieces()[0].problems).toEqual([]);
  });

  it('rechazar pide confirmación y los errores van al toast', async () => {
    const { c } = await render();
    await c.reject(PIECE);
    expect(confirm.confirm).toHaveBeenCalledWith(expect.objectContaining({ danger: true }));
    http.expectOne(`${API}/pieces/p1/reject`).flush({ message: 'La pieza ya se publicó' }, { status: 400, statusText: 'Bad' });
    expect(toast.error).toHaveBeenCalledWith('La pieza ya se publicó');
  });

  it('redes: muestra el error de credenciales y guarda el secreto solo si se escribió', async () => {
    const { f, c, el } = await render();
    c.tab.set('redes');
    f.detectChanges();
    expect(q(el, 'channel-facebook').textContent).toContain('token vencido');
    q(el, 'save-linkedin').click();
    const r1 = http.expectOne(`${API}/channels/linkedin`);
    expect(r1.request.body.secret).toBeUndefined();
    r1.flush(CFG);
    c.chForm.linkedin!.secret = '{"token":"x"}';
    q(el, 'save-linkedin').click();
    const r2 = http.expectOne(`${API}/channels/linkedin`);
    expect(r2.request.body.secret).toBe('{"token":"x"}');
    r2.flush(CFG);
  });

  it('configuración: enciende el piloto en modo automático', async () => {
    const { f, c, el } = await render([]);
    expect(q(el, 'empty')).toBeTruthy();
    c.tab.set('config');
    f.detectChanges();
    c.form.enabled = true;
    c.form.mode = 'auto';
    q(el, 'save-config').click();
    const req = http.expectOne(`${API}/config`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toMatchObject({ enabled: true, mode: 'auto', maxAiCallsPerDay: 12 });
    req.flush({ ...CFG, enabled: true, mode: 'auto' });
    expect(c.cfg()?.mode).toBe('auto');
  });

  it('resultados: muestra el ranking de pilares', async () => {
    const { f, c, el } = await render();
    c.tab.set('resultados');
    f.detectChanges();
    expect(q(el, 'ranking').textContent).toContain('funcion');
    expect(q(el, 'ranking').textContent).toContain('30');
  });
  it('Conectar: pide la URL a la API (con el modo) y lleva el navegador a la red', async () => {
    const { f, c, el } = await render(undefined, {
      ...CFG,
      channels: { ...CFG.channels, youtube: ch(true, { accountName: 'Maya CRM' }) },
      apps: { linkedin: { clientId: '', configured: false }, tiktok: { clientId: 'tk', configured: true }, youtube: { clientId: 'g', configured: true } },
    });
    const go = vi.spyOn(c, 'go').mockImplementation(() => undefined);
    c.tab.set('redes');
    f.detectChanges();
    expect(q(el, 'channel-youtube').textContent).toContain('Maya CRM');
    expect(q(el, 'connect-youtube').textContent).toContain('Reconectar');
    expect(q(el, 'connect-facebook').textContent).toContain('con Meta');
    expect((q(el, 'app-linkedin') as HTMLDetailsElement).open).toBe(true);
    expect((q(el, 'app-tiktok') as HTMLDetailsElement).open).toBe(false);

    q(el, 'connect-instagram').click();
    http.expectOne(`${API}/oauth/meta/start`).flush({ url: 'https://facebook.test/auth' });
    expect(go).toHaveBeenCalledWith('https://facebook.test/auth');

    c.linkedinMode = 'member';
    q(el, 'connect-linkedin').click();
    const li = http.expectOne((r) => r.url === `${API}/oauth/linkedin/start`);
    expect(li.request.params.get('mode')).toBe('member');
    li.flush({ message: 'Primero guarda el client id' }, { status: 400, statusText: 'Bad' });
    expect(toast.error).toHaveBeenCalledWith('Primero guarda el client id');
    expect(c.busy()).toBe(false);
  });

  it('guardar la app manda el secreto solo si se escribió', async () => {
    const { f, c, el } = await render();
    c.tab.set('redes');
    f.detectChanges();
    c.appForm.tiktok = { clientId: ' key ', clientSecret: '' };
    q(el, 'save-app-tiktok').click();
    const r = http.expectOne(`${API}/apps/tiktok`);
    expect(r.request.body).toEqual({ clientId: 'key' });
    r.flush(CFG);
    expect(toast.success).toHaveBeenCalledWith('App guardada');
  });

  it('confirmación: muestra el estado de cada red, advierte y reintenta aunque la pieza esté cerrada (HU138)', async () => {
    const base = { scheduledFor: '2026-12-22T17:00:00Z', attempts: 0 };
    const done: ContentPiece = {
      ...PIECE, status: 'done', problems: [],
      posts: [
        { ...base, channel: 'instagram', status: 'published', warning: 'El reel no salió', verification: { state: 'verified', detail: 'ok' } },
        { ...base, channel: 'youtube', status: 'published', verification: { state: 'limited', detail: 'El video quedó privado' } },
        { ...base, channel: 'tiktok', status: 'failed', error: 'TikTok rechazó el video' },
      ],
    };
    const { f, c, el } = await render([done]);
    c.toggle(done);
    f.detectChanges();
    expect(q(el, 'verify-instagram').textContent).toContain('Confirmada');
    expect(q(el, 'post-instagram').textContent).toContain('El reel no salió');
    expect(q(el, 'post-youtube').textContent).toContain('El video quedó privado');
    expect(q(el, 'retry-instagram')).toBeNull();

    q(el, 'retry-tiktok').click();
    await Promise.resolve();
    expect(confirm.confirm).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('duplicada') }));
    const r = http.expectOne(`${API}/pieces/p1/publish`);
    expect(r.request.body).toEqual({ channel: 'tiktok' });
    r.flush(done);
    f.detectChanges();

    q(el, 'verify').click();
    http.expectOne(`${API}/pieces/p1/verify`).flush({
      ...done, posts: [{ ...done.posts[1], verification: { state: 'verified', detail: 'ok' } }],
    });
    f.detectChanges();
    expect(q(el, 'verify-youtube').textContent).toContain('Confirmada');
  });

  it('comprobar conexión: dice qué falta sin borrar lo que se está editando (HU138)', async () => {
    const { f, c, el } = await render();
    c.tab.set('redes');
    f.detectChanges();
    expect(q(el, 'check-linkedin')).toBeNull();
    // Una red sin conectar dice qué aprobación necesita.
    expect(q(el, 'requirements-linkedin').textContent).toContain('Community Management API');
    expect(q(el, 'requirements-facebook')).toBeNull();
    c.chForm.facebook!.accountId = 'editando';
    q(el, 'check-facebook').click();
    http.expectOne(`${API}/channels/facebook/check`).flush({
      ...CFG,
      channels: { ...CFG.channels, facebook: ch(true, { check: { state: 'missing', missing: ['Permiso de Meta pages_manage_posts'], notes: [], at: '2026-12-25T18:00:00Z' } }) },
    });
    f.detectChanges();
    expect(q(el, 'check-result-facebook').textContent).toContain('pages_manage_posts');
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('todavía no puede publicar'));
    expect(c.chForm.facebook!.accountId).toBe('editando');
  });

  it('comprobar la clave de Claude muestra el motivo si falla (HU138)', async () => {
    const { f, c, el } = await render();
    c.tab.set('config');
    f.detectChanges();
    q(el, 'check-ai').click();
    http.expectOne(`${API}/ai-check`).flush({ ok: false, detail: 'Claude rechazó la clave' });
    f.detectChanges();
    expect(q(el, 'ai-result').textContent).toContain('rechazó la clave');
    expect(toast.error).toHaveBeenCalledWith('Claude rechazó la clave');
  });
});
