import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthService } from '../../auth/auth.service';
import { ConfirmService } from '../../shared/confirm';
import { SettingsComponent } from './settings';
import { SETTINGS_GROUPS, SETTINGS_ROUTES, legacySection, settingsGroupsFor } from './settings-sections';

const paths = (role: string, q = '') => settingsGroupsFor(role, q).flatMap(g => g.sections).map(s => s.path);

describe('Secciones de Configuración (HU142)', () => {
  it('C1: cada ancla y cada vuelta de un proveedor lleva a su sección', () => {
    for (const s of SETTINGS_GROUPS.flatMap(g => g.sections)) if (s.anchor) expect(legacySection([], s.anchor)).toBe(s.path);
    expect(legacySection(['ig_oauth', 'pending'], null)).toBe('instagram');
    expect(legacySection(['ms_oauth'], null)).toBe('messenger');
    expect(legacySection(['email_oauth', 'email'], null)).toBe('correo');
    expect(legacySection(['calendar'], null)).toBe('calendario');
    expect(legacySection(['mp'], 'cfg-event-payments')).toBe('cobros');
    expect(legacySection(['woo', 'success'], null)).toBe('tienda');
    expect(legacySection(['utm_source'], null)).toBeNull();
  });

  it('C2: cinco grupos, buscador sin tildes y cada rol ve lo suyo', () => {
    expect(settingsGroupsFor('TENANT_ADMIN').map(g => g.label)).toEqual(['Empresa', 'Canales', 'Ventas y cobros', 'IA', 'Seguridad']);
    expect(paths('TENANT_ADMIN', 'facturas')).toEqual(['plan']);
    expect(paths('TENANT_ADMIN', 'suscripcion')).toEqual(['plan']);
    expect(paths('TENANT_ADMIN', 'zzz')).toEqual([]);
    expect(paths('MANAGER')).not.toContain('plan');
    expect(paths('MANAGER')).toContain('reparto');
    expect(paths('MARKETING')).not.toContain('reparto');
  });

  describe('página', () => {
    let harness: RouterTestingHarness;
    let http: HttpTestingController;
    const confirm = { confirm: vi.fn() };
    const el = () => harness.routeNativeElement as HTMLElement;
    const tick = async () => { await harness.fixture.whenStable(); harness.detectChanges(); };

    let session = true;
    beforeEach(async () => {
      session = true;
      vi.clearAllMocks();
      TestBed.configureTestingModule({
        providers: [
          provideRouter([{ path: 'settings', component: SettingsComponent, children: SETTINGS_ROUTES }]),
          provideHttpClient(), provideHttpClientTesting(),
          { provide: AuthService, useValue: { currentUser: () => ({ id: 'u1', role: 'TENANT_ADMIN' }), isAuthenticated: () => session } },
          { provide: ConfirmService, useValue: confirm },
        ],
      });
      http = TestBed.inject(HttpTestingController);
      harness = await RouterTestingHarness.create();
    });

    it('C1: el enlace antiguo entra en la sección y conserva la respuesta', async () => {
      await harness.navigateByUrl('/settings?calendar=error&reason=no');
      expect(TestBed.inject(Router).url).toBe('/settings/calendario?calendar=error&reason=no');
      // La primera navegación compila la sección: con la máquina ocupada pasa de 5 s.
    }, 20_000);

    it('C1 y C3: la portada muestra los canales sin pedir los datos de las demás secciones', async () => {
      await harness.navigateByUrl('/settings');
      const urls = http.match(() => true).map(r => {
        const path = new URL(r.request.url, 'http://x').pathname;
        if (path.endsWith('/channels/overview'))
          r.flush([{ channel: 'whatsapp', lastActivityAt: null, accounts: [{ active: true, health: 'ok' }] }, { channel: 'instagram', lastActivityAt: null, accounts: [{ active: true, health: 'needs_reconnect' }] }, { channel: 'messenger', lastActivityAt: null, accounts: [] }]);
        return path;
      });
      expect(urls.some(u => /tenants\/me|2fa|quotes|routing/.test(u))).toBe(false);
      await tick();
      const text = (path: string) => el().querySelector(`.menu a[href="/settings/${path}"]`)!.textContent;
      expect(text('whatsapp')).toContain('Conectado');
      expect(text('instagram')).toContain('Reconectar');
      expect(text('messenger')).toContain('Sin conectar');
    });

    it('C5: con cambios sin guardar pregunta antes de salir de la sección', async () => {
      await harness.navigateByUrl('/settings/ia');
      http.match(r => r.url.endsWith('/settings')).forEach(r => r.flush({ claudeApiKey: '' }));
      await tick();
      await tick();
      const input = el().querySelector<HTMLInputElement>('#key-claudeApiKey')!;
      input.value = 'nueva';
      input.dispatchEvent(new Event('input'));
      const router = TestBed.inject(Router);

      // Recargar o cerrar sesión preguntan lo mismo.
      expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(false);

      confirm.confirm.mockResolvedValue(false);
      await router.navigateByUrl('/settings/marca');
      expect(router.url).toBe('/settings/ia');

      // Con la sesión caducada no se pregunta: ya no se podría guardar.
      confirm.confirm.mockClear();
      session = false;
      await router.navigateByUrl('/settings/marca');
      expect(router.url).toBe('/settings/marca');
      expect(confirm.confirm).not.toHaveBeenCalled();
    });
  });
});
