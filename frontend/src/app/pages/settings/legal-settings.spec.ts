import { TestBed, ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { LegalSettingsComponent } from './legal-settings';
import { DeletionRequest, LegalPagesApiService, LegalPagesState } from '../../core/api/legal-pages-api.service';
import { ToastService } from '../../shared/toast';
import { ConfirmService } from '../../shared/confirm';

const URLS = {
  privacy: 'https://mayacrm.site/l/sol/privacidad',
  terms: 'https://mayacrm.site/l/sol/terminos',
  deletion: 'https://mayacrm.site/l/sol/eliminacion-datos',
};
const published: LegalPagesState = {
  slug: 'sol',
  profile: { legalName: 'Sol SAC', address: 'Lima', privacyEmail: 'p@sol.pe', retentionMonths: 24, enabled: true },
  urls: URLS,
  suggested: {},
};
const empty: LegalPagesState = {
  slug: 'sol',
  profile: null,
  urls: URLS,
  suggested: { legalName: 'Sol SAC', privacyEmail: 'a@sol.pe', address: 'Av. 1' },
};
const pending: DeletionRequest = {
  _id: 'r1', code: 'ABCDEFGHJK', phone: '+51 999 888 777', status: 'pending', createdAt: '2026-12-01T10:00:00Z',
};

const api = { getMine: vi.fn(), save: vi.fn(), listRequests: vi.fn(), approve: vi.fn(), reject: vi.fn() };
const toast = { success: vi.fn(), error: vi.fn() };
const confirm = { confirm: vi.fn() };

describe('LegalSettingsComponent (HU105)', () => {
  let fixture: ComponentFixture<LegalSettingsComponent>;
  let c: LegalSettingsComponent;
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  async function setup(state: LegalPagesState, requests: DeletionRequest[] = []) {
    api.getMine.mockReturnValue(of(state));
    api.listRequests.mockReturnValue(of(requests));
    await TestBed.configureTestingModule({
      imports: [LegalSettingsComponent],
      providers: [
        provideRouter([]),
        { provide: LegalPagesApiService, useValue: api },
        { provide: ToastService, useValue: toast },
        { provide: ConfirmService, useValue: confirm },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(LegalSettingsComponent);
    c = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(() => vi.clearAllMocks());

  it('C1: con la ficha publicada muestra las 3 URLs', async () => {
    await setup(published);
    expect(text()).toContain(URLS.privacy);
    expect(text()).toContain(URLS.terms);
    expect(text()).toContain(URLS.deletion);
  });

  it('sin ficha explica qué falta y no muestra URLs', async () => {
    await setup(empty);
    expect(text()).toContain('Completa y publica tu ficha legal');
    expect(text()).not.toContain(URLS.privacy);
  });

  it('abre la ficha rellenada con los datos sugeridos', async () => {
    await setup(empty);
    c.openForm();
    expect(c.form()).toMatchObject({ legalName: 'Sol SAC', privacyEmail: 'a@sol.pe', address: 'Av. 1', enabled: true, accepted: false });
    expect(c.dirty()).toBe(false);
  });

  it('muestra la vista previa de los 3 textos con lo que se escribe, antes de aceptar', async () => {
    await setup(empty);
    c.openForm();
    fixture.detectChanges();
    const preview = () => (document.querySelector('[data-testid="legal-preview"]')?.textContent ?? '');
    expect(preview()).toContain('Política de privacidad');
    expect(preview()).toContain('Sol SAC');
    c.form()!.legalName = 'Nueva Razón SAC';
    c.previewTab.set('terms');
    fixture.detectChanges();
    expect(preview()).toContain('Términos del servicio');
    expect(preview()).toContain('Nueva Razón SAC');
  });

  it('al editar una ficha ya publicada exige volver a aceptar el texto', async () => {
    await setup(published);
    c.openForm();
    expect(c.form()!.accepted).toBe(false);
    c.save();
    expect(api.save).not.toHaveBeenCalled();
  });

  it('C8: no publica sin aceptar el texto', async () => {
    await setup(empty);
    c.openForm();
    c.save();
    expect(api.save).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalled();
    expect(c.formError()).toContain('confirma');
  });

  it('guarda, publica y avisa con toast', async () => {
    await setup(empty);
    c.openForm();
    c.form()!.accepted = true;
    api.save.mockReturnValue(of(published));
    c.save();
    expect(api.save).toHaveBeenCalledWith(expect.objectContaining({ legalName: 'Sol SAC', accepted: true, enabled: true }));
    expect(toast.success).toHaveBeenCalledWith('Páginas legales publicadas');
    expect(c.form()).toBeNull();
  });

  it('muestra el error del servidor en el formulario y en un toast', async () => {
    await setup(empty);
    c.openForm();
    c.form()!.accepted = true;
    api.save.mockReturnValue(throwError(() => ({ error: { message: ['El RUC debe tener 11 dígitos'] } })));
    c.save();
    expect(c.formError()).toBe('El RUC debe tener 11 dígitos');
    expect(toast.error).toHaveBeenCalledWith('El RUC debe tener 11 dígitos');
  });

  it('C5: lista las solicitudes y aprueba solo tras confirmar', async () => {
    await setup(published, [pending]);
    expect(text()).toContain('+51 999 888 777');
    expect(text()).toContain('Pendiente');

    confirm.confirm.mockResolvedValue(false);
    await c.approve(pending);
    expect(api.approve).not.toHaveBeenCalled();

    confirm.confirm.mockResolvedValue(true);
    const { phone: _phone, ...rest } = pending;
    api.approve.mockReturnValue(of({ ...rest, status: 'done', deleted: { contacts: 1, conversations: 2 } }));
    await c.approve(pending);
    expect(confirm.confirm).toHaveBeenCalledWith(expect.objectContaining({ danger: true }));
    expect(api.approve).toHaveBeenCalledWith('r1');
    expect(c.requests()[0].status).toBe('done');
    expect(c.requests()[0].phone).toBeUndefined();
    expect(toast.success).toHaveBeenCalled();
  });

  it('rechaza con motivo', async () => {
    await setup(published, [pending]);
    c.openReject(pending);
    c.rejectReason = 'No es cliente nuestro';
    api.reject.mockReturnValue(of({ ...pending, status: 'rejected', reason: 'No es cliente nuestro' }));
    c.reject(pending);
    expect(api.reject).toHaveBeenCalledWith('r1', 'No es cliente nuestro');
    expect(c.rejecting()).toBeNull();
    expect(c.requests()[0].status).toBe('rejected');
  });
});
