import {
  BanIcon, BarChart3, BookOpenText, Bot, Building2, ClipboardCheck, ContactRound, FileText, Gauge, HeartHandshake,
  LayoutDashboard, LayoutTemplate, Link2, List, MapPin, Megaphone, MessagesSquare, Phone,
  Plug, Radar, Radio, Settings, Store, Target, Users, Wallet, Workflow, Zap, type LucideIconData,
} from 'lucide-angular';
import { settingsGroupsFor } from '../../pages/settings/settings-sections';
import { plain } from '../../shared/plain';

/** Una página del menú. */
export interface NavItem {
  key: string;
  label: string;
  /** Etiqueta corta para la barra inferior, donde no caben dos palabras. */
  short?: string;
  icon: LucideIconData;
  route: string;
  /** Módulo de permisos, cuando no coincide con `key` (varias entradas de un mismo módulo). */
  module?: string;
  /** Se omite si el usuario ya tiene este otro módulo (dos entradas a la misma página). */
  unless?: string;
  /** Otras rutas de la misma página (sus filtros). */
  also?: string[];
  /** Otras palabras con las que alguien la buscaría. */
  words?: string;
}

/** Un grupo: su nombre abre la primera página y al desplegarlo se ven las demás. */
export interface NavGroup {
  key: string;
  label: string;
  short?: string;
  icon: LucideIconData;
  items: NavItem[];
}

const TEMPLATE_WORDS = 'whatsapp meta aprobación correo email texto sms';

const COMPANY: NavGroup[] = [
  {
    key: 'home', label: 'Inicio', icon: LayoutDashboard,
    items: [
      { key: 'dashboard', label: 'Inicio', icon: LayoutDashboard, route: '/dashboard', words: 'dashboard panel resumen' },
      { key: 'reports', module: 'dashboard', label: 'Reportes', icon: BarChart3, route: '/reportes', words: 'métricas informes estadísticas' },
    ],
  },
  {
    key: 'chats', label: 'Conversaciones', short: 'Chats', icon: MessagesSquare,
    items: [
      { key: 'inbox', label: 'Conversaciones', short: 'Chats', icon: MessagesSquare, route: '/inbox', words: 'chats mensajes bandeja whatsapp instagram messenger correo' },
      { key: 'calls', label: 'Llamadas', icon: Phone, route: '/llamadas', words: 'teléfono' },
    ],
  },
  {
    key: 'clients', label: 'Clientes', icon: ContactRound,
    items: [
      { key: 'customers', label: 'Clientes', icon: ContactRound, route: '/customers', words: 'contactos personas' },
      { key: 'lists', label: 'Listas', icon: List, route: '/lists', words: 'segmentos grupos' },
      { key: 'forms', label: 'Formularios', short: 'Forms', icon: FileText, route: '/forms', words: 'captación registro' },
      { key: 'suppression', label: 'No contactar', short: 'Bajas', icon: BanIcon, route: '/no-contactar', words: 'bajas exclusión' },
    ],
  },
  {
    key: 'sales', label: 'Ventas', icon: Target,
    items: [
      { key: 'leads', label: 'Seguimiento', icon: Target, route: '/leads', words: 'oportunidades embudo leads ventas tareas' },
      { key: 'prospecting', module: 'leads', label: 'Prospección', short: 'Prospectar', icon: Radar, route: '/prospeccion', words: 'buscar empresas nuevas' },
      { key: 'visits', label: 'Visitas', icon: MapPin, route: '/visitas' },
    ],
  },
  {
    key: 'marketing', label: 'Marketing', icon: Megaphone,
    items: [
      { key: 'campaigns', label: 'Campañas', icon: Megaphone, route: '/campaigns', words: 'envíos masivos difusión' },
      { key: 'automations', module: 'campaigns', label: 'Automatizaciones', short: 'Automatizar', icon: Workflow, route: '/automatizaciones', words: 'flujos secuencias' },
      { key: 'recovery', module: 'campaigns', label: 'Recuperar clientes', short: 'Recuperar', icon: HeartHandshake, route: '/recuperacion', words: 'inactivos reactivar' },
      // Una sola página con filtro por canal; sin permiso de WhatsApp se entra por correo.
      { key: 'templates', label: 'Plantillas', icon: LayoutTemplate, route: '/plantillas', also: ['/plantillas-email', '/plantillas-texto'], words: TEMPLATE_WORDS },
      { key: 'email-templates', module: 'campaigns', unless: 'templates', label: 'Plantillas', icon: LayoutTemplate, route: '/plantillas-email', also: ['/plantillas-texto'], words: TEMPLATE_WORDS },
      { key: 'links', module: 'campaigns', label: 'Links cortos', short: 'Links', icon: Link2, route: '/links', words: 'enlaces clics' },
      { key: 'events', label: 'Eventos', icon: Zap, route: '/events', words: 'invitaciones asistentes' },
    ],
  },
  {
    key: 'ai', label: 'Agentes IA', short: 'Agentes', icon: Bot,
    items: [
      { key: 'ai-agents', label: 'Agentes IA', short: 'Agentes', icon: Bot, route: '/ai-agents', words: 'inteligencia artificial bot asistente' },
    ],
  },
  {
    key: 'settings', label: 'Ajustes', icon: Settings,
    items: [
      { key: 'settings', label: 'Configuración', short: 'Ajustes', icon: Settings, route: '/settings', words: 'canales whatsapp conectar cuenta ajustes' },
      { key: 'users', label: 'Usuarios', icon: Users, route: '/users', words: 'equipo roles permisos' },
      { key: 'integrations', label: 'Integraciones', short: 'API', icon: Plug, route: '/integraciones', words: 'webhooks api tienda' },
      { key: 'locals', label: 'Mis locales', short: 'Locales', icon: Store, route: '/locals', words: 'sedes sucursales' },
    ],
  },
];

const AGENCY: NavItem = { key: 'agency', label: 'Agencia', icon: Building2, route: '/agencia', words: 'subcuentas marca blanca' };

const IMPULSADOR: NavItem[] = [
  { key: 'impulsador-panel', label: 'Mi panel', short: 'Panel', icon: Gauge, route: '/impulsador' },
  { key: 'visits', label: 'Visitas', icon: MapPin, route: '/visitas' },
  { key: 'events', label: 'Eventos', icon: Zap, route: '/events' },
  { key: 'my-guests', label: 'Mis asistentes', short: 'Asistentes', icon: Users, route: '/mis-asistentes' },
  { key: 'inbox', label: 'Conversaciones', short: 'Chats', icon: MessagesSquare, route: '/inbox', words: 'chats mensajes' },
  { key: 'calls', label: 'Llamadas', icon: Phone, route: '/llamadas' },
  { key: 'customers', label: 'Contactos', icon: ContactRound, route: '/customers', words: 'clientes' },
  { key: 'leads', label: 'Seguimiento', icon: Target, route: '/leads' },
  { key: 'lists', label: 'Listas', icon: List, route: '/lists' },
  { key: 'campaigns', label: 'Campañas', icon: Megaphone, route: '/campaigns' },
  { key: 'recovery', module: 'campaigns', label: 'Recuperar clientes', short: 'Recuperar', icon: HeartHandshake, route: '/recuperacion' },
];

const PLATFORM: NavItem[] = [
  { key: 'tenants', label: 'Empresas', icon: Building2, route: '/admin/tenants' },
  { key: 'admin-users', label: 'Usuarios', icon: Users, route: '/admin/users' },
  { key: 'admin-billing', label: 'Suscripciones', icon: Wallet, route: '/admin/billing' },
  { key: 'admin-onboarding', label: 'Implementaciones', icon: ClipboardCheck, route: '/admin/onboarding' },
  { key: 'admin-complaints', label: 'Reclamaciones', icon: BookOpenText, route: '/admin/reclamaciones' },
  { key: 'admin-ai', label: 'IA de la plataforma', icon: Bot, route: '/admin/ai' },
  { key: 'admin-seo', label: 'SEO y GEO', icon: Radar, route: '/admin/seo' },
  { key: 'admin-content', label: 'Contenido automático', icon: Megaphone, route: '/admin/contenido' },
  { key: 'admin-channels', label: 'Canales de Meta', icon: Radio, route: '/admin/channels' },
];

/** Una opción suelta es un grupo de una sola página. */
const single = (i: NavItem): NavGroup => ({ key: i.key, label: i.label, short: i.short, icon: i.icon, items: [i] });

/** Menú del usuario. La visibilidad depende de los módulos de su rol, no del rol. */
export function buildNav(role: string, can: (module: string) => boolean, agency = false): NavGroup[] {
  if (role === 'SUPERADMIN') return PLATFORM.map(single);
  const keep = (items: NavItem[]) => items.filter(i => can(i.module ?? i.key) && !(i.unless && can(i.unless)));
  if (role === 'IMPULSADOR') return keep(IMPULSADOR).map(single);
  return COMPANY.flatMap(g => {
    const items = keep(g.items);
    // El panel de la agencia (HU72) lo ve su administrador, también dentro de un cliente.
    if (agency && g.key === 'settings') items.push(AGENCY);
    if (!items.length) return [];
    return items.length === 1 ? [single(items[0])] : [{ ...g, items }];
  });
}

/** Página del menú que corresponde a una URL (la ruta más específica gana). */
export function activeItem(groups: NavGroup[], url: string): NavItem | undefined {
  const path = url.split(/[?#]/)[0];
  return groups
    .flatMap(g => g.items)
    .filter(i => path === i.route || path.startsWith(`${i.route}/`) || !!i.also?.includes(path))
    .sort((a, b) => b.route.length - a.route.length)[0];
}

/** Páginas cuyo nombre, grupo o palabras contienen todo lo escrito; primero las que empiezan así. */
export function searchPages(groups: NavGroup[], query: string): NavItem[] {
  const q = plain(query.trim());
  const all = groups.flatMap(g => g.items.map(item => ({ item, name: plain(item.label), text: plain(`${item.label} ${g.label} ${item.words ?? ''}`) })));
  if (!q) return all.map(x => x.item);
  const terms = q.split(/\s+/);
  const rank = (name: string) => (name.startsWith(q) ? 0 : name.includes(q) ? 1 : 2);
  return all
    .filter(x => terms.every(t => x.text.includes(t)))
    .sort((a, b) => rank(a.name) - rank(b.name))
    .map(x => x.item);
}

/** Ajustes sueltos para el buscador, si el usuario ve Configuración. */
export function searchSettings(groups: NavGroup[], role: string, query: string): NavItem[] {
  if (query.trim().length < 2 || !groups.some(g => g.items.some(i => i.key === 'settings'))) return [];
  return settingsGroupsFor(role, query).flatMap(g => g.sections)
    .map(s => ({ key: `settings-${s.path}`, label: s.label, icon: s.icon, route: `/settings/${s.path}` }));
}

const NOTICE_KEY = 'maya.nav.notice';
const NOTICE_DAYS = 7;
/** A partir de aquí el menú deja de ser nuevo para todos. */
const NOTICE_END = Date.parse('2027-02-15T00:00:00Z');

/** Aviso del cambio de menú: una semana desde que se ve por primera vez, o hasta cerrarlo. */
export function navNoticeVisible(store: Pick<Storage, 'getItem' | 'setItem'>, now = Date.now()): boolean {
  if (now >= NOTICE_END) return false;
  try {
    const seen = store.getItem(NOTICE_KEY);
    if (seen === 'closed') return false;
    if (seen === null) store.setItem(NOTICE_KEY, String(now));
    return seen === null || now - Number(seen) < NOTICE_DAYS * 86_400_000;
  } catch {
    return false; // Sin almacenamiento volvería en cada carga: mejor no molestar.
  }
}

export function closeNavNotice(store: Pick<Storage, 'setItem'>) {
  try { store.setItem(NOTICE_KEY, 'closed'); } catch { /* sin almacenamiento */ }
}
