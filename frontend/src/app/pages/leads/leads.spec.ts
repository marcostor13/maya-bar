import { TestBed, ComponentFixture } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { LeadsComponent } from './leads';
import { LeadAssignComponent } from './lead-assign';
import { LeadStagesConfigComponent } from './lead-stages-config';
import { AuthService } from '../../auth/auth.service';
import { ToastService } from '../../shared/toast';
import { ConfirmService } from '../../shared/confirm';
import { initialLeadsView, saveLeadsView } from './leads-view';

const ME = 'u-me';
const PEDRO = { _id: 'u-pedro', name: 'Pedro Ruiz', email: 'p@x.pe' };
const lead = (id: string, ownerId?: unknown) => ({
  _id: id, customerId: { _id: 'c', name: 'Ana' }, title: `Lead ${id}`, stage: 'new', status: 'open',
  value: 100, currency: 'PEN', priority: 'medium', ownerId, source: 'manual', tags: [], lastActivityAt: '2026-09-20',
});
const board = (leads: unknown[]) => [{ stage: 'new', label: 'Nuevo', color: '#000', count: leads.length, value: 0, leads }];

describe('LeadsComponent — reparto', () => {
  let fixture: ComponentFixture<LeadsComponent>;
  let http: HttpTestingController;
  let role = 'MARKETING';
  const toast = { success: vi.fn(), error: vi.fn() };
  const el = () => fixture.nativeElement as HTMLElement;

  async function setup(leads: unknown[]) {
    await TestBed.configureTestingModule({
      imports: [LeadsComponent],
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: AuthService, useValue: { currentUser: signal({ id: ME, email: 'me@x.pe', role }) } },
        { provide: ToastService, useValue: toast },
        { provide: ConfirmService, useValue: { confirm: vi.fn().mockResolvedValue(true) } },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(LeadsComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url.endsWith('/leads/stages')).flush([{ key: 'new', label: 'Nuevo', order: 1, color: '#000', probability: 10 }]);
    http.expectOne((r) => r.url.endsWith('/leads/owners')).flush([
      { _id: ME, name: 'Yo Mismo', email: 'me@x.pe', role, openLeads: 1 }, { ...PEDRO, role: 'MARKETING', openLeads: 4 },
    ]);
    http.expectOne((r) => r.url.includes('/leads/board')).flush(board(leads));
    http.expectOne((r) => r.url.endsWith('/leads/stats')).flush({ open: 3, unassigned: 1, mine: 1, overdueTasks: 0, dueTodayTasks: 0 });
    http.expectOne((r) => r.url.endsWith('/routing/availability')).flush({ available: true, availability: null });
    fixture.detectChanges();
  }

  beforeEach(() => { vi.clearAllMocks(); role = 'MARKETING'; localStorage.removeItem('maya.leads.view'); });
  // La ficha carga sus cotizaciones (HU68): no es lo que se prueba aquí.
  afterEach(() => { http.match((r) => r.url.endsWith('/quotes')).forEach((r) => r.flush([])); http.verify(); });

  it('HU70: muestra la insignia, filtra por temperatura y ordena por puntaje', async () => {
    await setup([
      { ...lead('a', { _id: ME, name: 'Yo' }), score: 30, scoreLabel: 'cold', scoreReason: 'Poca interacción' },
      { ...lead('b', { _id: ME, name: 'Yo' }), score: 88, scoreLabel: 'hot', scoreReason: 'Pide precio y lo necesita ya' },
    ]);
    const c = fixture.componentInstance;
    expect(el().textContent).toContain('Caliente 88');
    c.byScore.set(true);
    expect(c.allLeads().map((l) => l._id)).toEqual(['b', 'a']);
    expect(c.boardColumns()[0].leads.map((l) => l._id)).toEqual(['b', 'a']);
    c.setHeat('hot');
    const req = http.expectOne((r) => r.url.includes('/leads/board') && r.url.includes('heat=hot'));
    req.flush(board([]));
    http.expectOne((r) => r.url.endsWith('/leads/stats')).flush({ open: 0, unassigned: 0, mine: 0, overdueTasks: 0, dueTodayTasks: 0 });
  });

  it('las de la bolsa muestran "Tomar" y tomarla llama a claim', async () => {
    await setup([lead('a'), lead('b', { _id: ME, name: 'Yo Mismo', email: 'me@x.pe' })]);
    const take = el().querySelectorAll('.take-btn');
    expect(take).toHaveLength(1);
    expect(el().textContent).toContain('Sin asignar · 1 mías');
    (take[0] as HTMLButtonElement).click();
    const req = http.expectOne((r) => r.url.endsWith('/leads/a/claim'));
    expect(req.request.method).toBe('PATCH');
    req.flush(lead('a', { _id: ME, name: 'Yo Mismo', email: 'me@x.pe' }));
    expect(toast.success).toHaveBeenCalled();
    http.match(() => true).forEach((r) => r.flush([]));
  });

  it('una oportunidad ajena queda bloqueada: sin editar, sin mover, con aviso', async () => {
    await setup([lead('p', PEDRO)]);
    const c = fixture.componentInstance;
    const card = el().querySelector('.lead-card') as HTMLElement;
    expect(card.getAttribute('draggable')).toBe('false');
    c.openDetail(c.columns()[0].leads[0]);
    http.expectOne((r) => r.url.endsWith('/activities')).flush([]);
    fixture.detectChanges();
    expect(el().textContent).toContain('La lleva Pedro Ruiz');
    expect(el().textContent).not.toContain('Editar');
    expect(el().querySelector('.activity-form')).toBeNull();
    expect((el().querySelector('.stage-chip') as HTMLButtonElement).disabled).toBe(true);
  });

  it('quien supervisa puede trabajar y derivar una ajena', async () => {
    role = 'MANAGER';
    await setup([lead('p', PEDRO)]);
    const c = fixture.componentInstance;
    c.openDetail(c.columns()[0].leads[0]);
    http.expectOne((r) => r.url.endsWith('/activities')).flush([]);
    expect(c.canWork(c.detail()!)).toBe(true);
    c.assignMode.set('transfer');
    c.doAssign({ toUserId: ME, text: 'te la paso' });
    const req = http.expectOne((r) => r.url.endsWith('/leads/p/transfer'));
    expect(req.request.body).toEqual({ toUserId: ME, note: 'te la paso' });
    req.flush(lead('p', { _id: ME, name: 'Yo Mismo', email: 'me@x.pe' }));
    expect(c.assignMode()).toBeNull();
    http.match(() => true).forEach((r) => r.flush([]));
  });

  it('soltar manda el motivo y el alta puede ir a la bolsa', async () => {
    await setup([lead('m', { _id: ME, name: 'Yo Mismo', email: 'me@x.pe' })]);
    const c = fixture.componentInstance;
    c.openDetail(c.columns()[0].leads[0]);
    http.expectOne((r) => r.url.endsWith('/activities')).flush([]);
    c.assignMode.set('release');
    c.doAssign({ text: 'No es mi zona' });
    const rel = http.expectOne((r) => r.url.endsWith('/leads/m/release'));
    expect(rel.request.body).toEqual({ reason: 'No es mi zona' });
    rel.flush(lead('m'));
    http.match(() => true).forEach((r) => r.flush([]));

    c.openNew();
    expect(c.form.ownerId).toBe(ME);
    c.form.title = 'Nueva';
    c.form.newCustomerName = 'Luis';
    c.form.ownerId = '';
    c.save();
    const create = http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/leads'));
    expect(create.request.body.ownerId).toBe('');
    create.flush(lead('n'));
    http.match(() => true).forEach((r) => r.flush([]));
  });

  describe('ventas sin monto (HU112)', () => {
    const mine = { _id: ME, name: 'Yo Mismo', email: 'me@x.pe' };
    const withWon = () => fixture.componentInstance.stages.set([
      { key: 'new', label: 'Nuevo', order: 1, color: '#000', probability: 10 },
      { key: 'cerrado', label: 'Cerrado', order: 2, color: '#111', probability: 100, outcome: 'won' },
    ] as never);

    it('C4: ganar sin monto pide el monto, lo guarda y luego mueve', async () => {
      await setup([{ ...lead('a', mine), value: 0 }]);
      withWon();
      const c = fixture.componentInstance;
      await c.moveTo(c.columns()[0].leads[0], 'cerrado');
      fixture.detectChanges();
      expect(el().querySelector('app-sale-dialog')).not.toBeNull();
      http.expectNone((r) => r.url.endsWith('/move'));

      c.confirmWon({ value: 490, currency: 'PEN' });
      const patch = http.expectOne((r) => r.method === 'PATCH' && r.url.endsWith('/leads/a'));
      expect(patch.request.body).toEqual({ value: 490, currency: 'PEN' });
      patch.flush({ ...lead('a', mine), value: 490 });
      const move = http.expectOne((r) => r.url.endsWith('/leads/a/move'));
      expect(move.request.body.stage).toBe('cerrado');
      move.flush({ ...lead('a', mine), stage: 'cerrado', status: 'won', value: 490 });
      http.match(() => true).forEach((r) => r.flush([]));
      expect(c.wonPrompt()).toBeNull();
    });

    it('C4: cancelar el monto no mueve la oportunidad', async () => {
      await setup([{ ...lead('a', mine), value: 0 }]);
      withWon();
      const c = fixture.componentInstance;
      await c.moveTo(c.columns()[0].leads[0], 'cerrado');
      c.wonPrompt.set(null);
      fixture.detectChanges();
      expect(el().querySelector('app-sale-dialog')).toBeNull();
      http.expectNone((r) => r.url.includes('/leads/a'));
    });

    it('C4: con monto, ganar mueve directo', async () => {
      await setup([lead('a', mine)]);
      withWon();
      const c = fixture.componentInstance;
      await c.moveTo(c.columns()[0].leads[0], 'cerrado');
      http.expectOne((r) => r.url.endsWith('/leads/a/move')).flush({ ...lead('a', mine), stage: 'cerrado', status: 'won' });
      http.match(() => true).forEach((r) => r.flush([]));
      expect(c.wonPrompt()).toBeNull();
    });

    it('C5: una ganada sin monto muestra "Sin monto"', async () => {
      await setup([{ ...lead('a', mine), status: 'won', value: 0 }]);
      expect(el().querySelector('.lead-card .no-value')?.textContent).toContain('Sin monto');
    });
  });

  describe('móvil (HU36)', () => {
    it('C1: en el móvil abre en lista y recuerda la vista elegida', () => {
      localStorage.removeItem('maya.leads.view');
      expect(initialLeadsView(true)).toBe('list');
      expect(initialLeadsView(false)).toBe('board');
      saveLeadsView('board');
      expect(initialLeadsView(true)).toBe('board');
      localStorage.removeItem('maya.leads.view');
    });

    it('HU143 C2: en móvil marca una sola etapa y el selector la cambia', async () => {
      await setup([lead('a', { _id: ME, name: 'Yo Mismo', email: 'me@x.pe' })]);
      const c = fixture.componentInstance;
      const shown = () => [...el().querySelectorAll('.column.shown')].map((x) => x.getAttribute('aria-label'));
      expect(shown()).toHaveLength(1);
      const first = c.columns()[0];
      c.columns.set([first, { ...first, stage: 'propuesta', label: 'Propuesta', leads: [], count: 0 }] as never);
      fixture.detectChanges();
      expect(shown()).toEqual([first.label]);
      const picker = el().querySelector<HTMLSelectElement>('#leads-stage')!;
      picker.value = 'propuesta';
      picker.dispatchEvent(new Event('change'));
      fixture.detectChanges();
      expect(shown()).toEqual(['Propuesta']);
    });

    it('C2: "Mover" abre la hoja de etapas y mueve sin arrastrar', async () => {
      await setup([lead('a', { _id: ME, name: 'Yo Mismo', email: 'me@x.pe' })]);
      (el().querySelector('.move-btn') as HTMLButtonElement).click();
      fixture.detectChanges();
      const sheet = el().querySelector('.move-sheet') as HTMLElement;
      expect(sheet.getAttribute('role')).toBe('dialog');
      const current = sheet.querySelector('.move-option.current') as HTMLButtonElement;
      expect(current.disabled).toBe(true);
      fixture.componentInstance.stages.set([
        { key: 'new', label: 'Nuevo', order: 1, color: '#000', probability: 10 },
        { key: 'won2', label: 'Propuesta', order: 2, color: '#111', probability: 50 },
      ] as never);
      fixture.detectChanges();
      (el().querySelectorAll('.move-option')[1] as HTMLButtonElement).click();
      await fixture.whenStable();
      const req = http.expectOne((r) => r.url.endsWith('/leads/a/move'));
      expect(req.request.body.stage).toBe('won2');
      req.flush({ ...lead('a'), stage: 'won2' });
      http.match(() => true);
      expect(el().querySelector('.move-sheet')).toBeNull();
    });
  });
});

describe('LeadsComponent — pantallas completas (HU9)', () => {
  it('el alta se abre a pantalla completa, sin "Cancelar" y avisa de cambios sin guardar', async () => {
    await TestBed.configureTestingModule({
      imports: [LeadsComponent],
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: AuthService, useValue: { currentUser: signal({ id: ME, email: 'me@x.pe', role: 'MANAGER' }) } },
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } },
        { provide: ConfirmService, useValue: { confirm: vi.fn().mockResolvedValue(true) } },
      ],
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(LeadsComponent);
    fixture.detectChanges();
    http.match(() => true).forEach((r) => r.flush([]));
    const c = fixture.componentInstance;
    c.openNew();
    fixture.detectChanges();
    const page = fixture.nativeElement.querySelector('app-form-page') as HTMLElement;
    expect(page).not.toBeNull();
    expect(page.querySelector('[role="dialog"] h1')?.textContent).toContain('Nueva oportunidad');
    expect(page.querySelector('.bar-actions')?.textContent).toContain('Crear oportunidad');
    expect(page.textContent).not.toContain('Cancelar');
    expect(c.isDirty()).toBe(false);
    c.form.title = 'Algo';
    expect(c.isDirty()).toBe(true);
    http.match(() => true).forEach((r) => r.flush([]));
  });
});

describe('LeadStagesConfigComponent — ESC', () => {
  it('con el diálogo de borrado abierto, ESC cierra solo el diálogo', async () => {
    await TestBed.configureTestingModule({
      imports: [LeadStagesConfigComponent],
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } },
        { provide: ConfirmService, useValue: { confirm: vi.fn().mockResolvedValue(true) } },
      ],
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const f = TestBed.createComponent(LeadStagesConfigComponent);
    f.detectChanges();
    http.expectOne((r) => r.url.endsWith('/leads/stages')).flush([{ key: 'new', label: 'Nuevo', order: 1, color: '#000', probability: 10 }]);
    const c = f.componentInstance;
    const closed = vi.fn();
    c.closed.subscribe(closed);
    c.deleting.set({ ...c.rows()[0] });
    f.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await f.whenStable();
    expect(c.deleting()).toBeNull();
    expect(closed).not.toHaveBeenCalled();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await f.whenStable();
    expect(closed).toHaveBeenCalled();
  });
});

describe('LeadAssignComponent', () => {
  it('no ofrece al responsable actual y exige destino para derivar', () => {
    const f = TestBed.createComponent(LeadAssignComponent);
    f.componentRef.setInput('owners', [
      { _id: 'a', name: 'Ana', email: 'a@x', role: 'X', openLeads: 2 },
      { _id: 'b', name: 'Beto', email: 'b@x', role: 'X' },
    ]);
    f.componentRef.setInput('currentOwnerId', 'a');
    f.detectChanges();
    const c = f.componentInstance;
    expect(c.candidates().map((o) => o._id)).toEqual(['b']);
    const out = vi.fn();
    c.confirm.subscribe(out);
    c.submit();
    expect(out).not.toHaveBeenCalled();
    c.to.set('b');
    c.text = ' ojo ';
    c.submit();
    expect(out).toHaveBeenCalledWith({ toUserId: 'b', text: 'ojo' });
  });
});
