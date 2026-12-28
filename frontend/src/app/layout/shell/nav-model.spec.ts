import { activeItem, buildNav, closeNavNotice, navNoticeVisible, searchPages } from './nav-model';

const all = () => true;
const only = (...mods: string[]) => (m: string) => mods.includes(m);

describe('menú', () => {
  it('siete grupos con Conversaciones en segundo lugar', () => {
    expect(buildNav('TENANT_ADMIN', all).map(g => g.label)).toEqual(
      ['Inicio', 'Conversaciones', 'Clientes', 'Ventas', 'Marketing', 'Agentes IA', 'Ajustes']);
  });

  it('conserva todas las rutas que ya existían', () => {
    const routes = buildNav('TENANT_ADMIN', all, true).flatMap(g => g.items.map(i => i.route));
    expect(routes.sort()).toEqual([
      '/agencia', '/ai-agents', '/automatizaciones', '/campaigns', '/customers', '/dashboard', '/events', '/forms', '/inbox',
      '/integraciones', '/leads', '/links', '/lists', '/llamadas', '/locals', '/no-contactar', '/plantillas',
      '/prospeccion', '/recuperacion', '/reportes', '/settings', '/users', '/visitas']);
  });

  it('oculta los grupos sin permiso y deja directa la opción única', () => {
    const nav = buildNav('MANAGER', only('calls', 'campaigns'));
    expect(nav.map(g => g.label)).toEqual(['Llamadas', 'Marketing']);
    expect(nav[1].items.map(i => i.key)).toEqual(['campaigns', 'automations', 'recovery', 'email-templates', 'links']);
  });

  it('impulsador y superadmin conservan su menú propio', () => {
    expect(buildNav('IMPULSADOR', only('visits', 'inbox')).map(g => g.key)).toEqual(['visits', 'inbox']);
    expect(buildNav('SUPERADMIN', () => false)).toHaveLength(9);
  });

  it('la página activa es la de la ruta más específica', () => {
    const nav = buildNav('TENANT_ADMIN', all);
    expect(activeItem(nav, '/plantillas-email?x=1')?.key).toBe('templates');
    expect(activeItem(nav, '/plantillas-texto')?.key).toBe('templates');
    expect(activeItem(nav, '/events/123')?.key).toBe('events');
    expect(activeItem(nav, '/otra')).toBeUndefined();
  });

  it('busca sin tildes, por sinónimos y primero por nombre', () => {
    const nav = buildNav('TENANT_ADMIN', all);
    expect(searchPages(nav, 'campanas')[0].key).toBe('campaigns');
    expect(searchPages(nav, 'embudo').map(i => i.key)).toEqual(['leads']);
    expect(searchPages(nav, 'plantillas what').map(i => i.key)).toEqual(['templates']);
    expect(searchPages(nav, 'zzz')).toEqual([]);
  });
});

describe('aviso del menú nuevo', () => {
  const store = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  };
  const day = 86_400_000;
  const start = Date.parse('2027-01-02T00:00:00Z');

  it('dura una semana desde la primera vez', () => {
    const s = store();
    expect(navNoticeVisible(s, start)).toBe(true);
    expect(navNoticeVisible(s, start + 6 * day)).toBe(true);
    expect(navNoticeVisible(s, start + 8 * day)).toBe(false);
  });

  it('no vuelve tras cerrarlo ni aparece cuando el menú ya no es nuevo', () => {
    const s = store();
    navNoticeVisible(s, start);
    closeNavNotice(s);
    expect(navNoticeVisible(s, start)).toBe(false);
    expect(navNoticeVisible(store(), Date.parse('2027-03-01T00:00:00Z'))).toBe(false);
  });
});
