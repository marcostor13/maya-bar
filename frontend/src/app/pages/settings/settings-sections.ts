import type { Type } from '@angular/core';
import { CanDeactivateFn, Router, type CanActivateFn, type Routes } from '@angular/router';
import { inject } from '@angular/core';
import {
  Bell, Bot, CalendarClock, CreditCard, Facebook, Instagram, Mail, MailCheck, MessageCircle, MessagesSquare, Package, Palette, Radar,
  ScrollText, ShieldCheck, Shuffle, Smartphone, Store, Target, Ticket, FileText, type LucideIconData,
} from 'lucide-angular';
import { AuthService } from '../../auth/auth.service';
import { roleGuard } from '../../auth/role.guard';
import { ConfirmService } from '../../shared/confirm';
import { plain } from '../../shared/plain';

/** Canales cuyo estado se ve en la lista antes de entrar. */
export type ChannelStateKey = 'whatsapp' | 'instagram' | 'messenger' | 'webchat' | 'email' | 'resend' | 'sms';

/** Una sección de Configuración con su propio enlace: `/settings/<path>`. */
export interface SettingsSection {
  path: string;
  label: string;
  desc: string;
  icon: LucideIconData;
  /** Otras palabras con las que alguien la buscaría. */
  words?: string;
  /** Sin roles, la ve cualquiera con el módulo Configuración. */
  roles?: string[];
  channel?: ChannelStateKey;
  /** Ancla que tenía en la página única. */
  anchor?: string;
  /** Sin `load` es una página aparte que ya tenía su ruta. */
  load?: () => Promise<Type<unknown>>;
}

export interface SettingsGroup {
  label: string;
  sections: SettingsSection[];
}

const ADMIN = ['TENANT_ADMIN'];
const LEADS = ['TENANT_ADMIN', 'MANAGER'];

export const SETTINGS_GROUPS: SettingsGroup[] = [
  {
    label: 'Empresa',
    sections: [
      { path: 'marca', label: 'Marca', desc: 'Logo y favicon', icon: Palette, anchor: 'cfg-brand', words: 'imagen logotipo', load: () => import('./company-branding-settings').then(m => m.CompanyBrandingSettingsComponent) },
      { path: 'notificaciones', label: 'Notificaciones', desc: 'Avisos en este equipo', icon: Bell, anchor: 'cfg-push', words: 'push avisos celular', load: () => import('./notifications-settings').then(m => m.NotificationsSettingsComponent) },
      { path: 'reparto', label: 'Reparto', desc: 'Quién recibe cada cliente', icon: Shuffle, roles: LEADS, anchor: 'cfg-routing', words: 'asignar responsables reglas turnos', load: () => import('./routing-settings').then(m => m.RoutingSettingsComponent) },
      { path: 'calendario', label: 'Calendario', desc: 'Citas y videollamadas', icon: CalendarClock, anchor: 'cfg-cal', words: 'google meet microsoft teams agenda', load: () => import('./calendar-settings').then(m => m.CalendarSettingsComponent) },
      { path: 'legal', label: 'Páginas legales', desc: 'Privacidad, términos y datos', icon: FileText, roles: ADMIN, words: 'meta url eliminación' },
    ],
  },
  {
    label: 'Canales',
    sections: [
      { path: 'whatsapp', label: 'WhatsApp', desc: 'Números y llamadas', icon: MessageCircle, channel: 'whatsapp', anchor: 'cfg-wa', words: 'conectar número meta', load: () => import('./whatsapp-settings').then(m => m.WhatsappSettingsComponent) },
      { path: 'instagram', label: 'Instagram', desc: 'Mensajes directos', icon: Instagram, channel: 'instagram', anchor: 'cfg-ig', words: 'dm meta', load: () => import('./instagram-settings').then(m => m.InstagramSettingsComponent) },
      { path: 'messenger', label: 'Messenger', desc: 'Páginas de Facebook', icon: Facebook, channel: 'messenger', anchor: 'cfg-fb', words: 'facebook meta', load: () => import('./messenger-settings').then(m => m.MessengerSettingsComponent) },
      { path: 'chat-web', label: 'Chat web', desc: 'El chat de tu sitio', icon: MessagesSquare, roles: LEADS, channel: 'webchat', anchor: 'cfg-webchat', words: 'widget página', load: () => import('./webchat-settings').then(m => m.WebchatSettingsComponent) },
      { path: 'correo', label: 'Correo', desc: 'Buzones que se responden', icon: Mail, channel: 'email', anchor: 'cfg-email', words: 'email gmail outlook imap', load: () => import('./email-settings').then(m => m.EmailSettingsComponent) },
      { path: 'correos-masivos', label: 'Correos masivos', desc: 'Envío con Resend', icon: MailCheck, channel: 'resend', anchor: 'cfg-resend', words: 'email campañas dominio resend', load: () => import('./resend-settings').then(m => m.ResendSettingsComponent) },
      { path: 'sms', label: 'SMS', desc: 'Proveedor de mensajes', icon: Smartphone, channel: 'sms', anchor: 'cfg-sms', words: 'texto twilio infobip', load: () => import('./sms-settings').then(m => m.SmsSettingsComponent) },
      { path: 'anuncios', label: 'Formularios de anuncios', desc: 'Lead Ads de Meta', icon: Target, roles: LEADS, anchor: 'cfg-leadads', words: 'lead ads facebook instagram', load: () => import('./lead-ads-settings').then(m => m.LeadAdsSettingsComponent) },
    ],
  },
  {
    label: 'Ventas y cobros',
    sections: [
      { path: 'productos', label: 'Productos', desc: 'Catálogo para cotizar', icon: Package, roles: LEADS, anchor: 'cfg-products', words: 'servicios precios', load: () => import('./products-settings').then(m => m.ProductsSettingsComponent) },
      { path: 'tienda', label: 'Tienda online', desc: 'WooCommerce', icon: Store, roles: LEADS, anchor: 'cfg-store', words: 'woocommerce pedidos', load: () => import('./store-settings').then(m => m.StoreSettingsComponent) },
      { path: 'cobros', label: 'Cobro de entradas', desc: 'Mercado Pago', icon: Ticket, anchor: 'cfg-event-payments', words: 'pagos eventos mercado pago', load: () => import('./event-payments-settings').then(m => m.EventPaymentsSettingsComponent) },
      { path: 'plan', label: 'Mi plan y consumo', desc: 'Suscripción y comprobantes', icon: CreditCard, roles: ADMIN, words: 'facturas pagos suscripción' },
    ],
  },
  {
    label: 'IA',
    sections: [
      { path: 'ia', label: 'Claves de IA', desc: 'Claude, OpenAI, Gemini…', icon: Bot, anchor: 'cfg-ai', words: 'api key anthropic openai deepseek gemini', load: () => import('./api-keys-settings').then(m => m.AiKeysSettingsComponent) },
      { path: 'prospeccion', label: 'Fuentes de prospección', desc: 'Google Places, Hunter…', icon: Radar, words: 'api key places serper hunter pagespeed', load: () => import('./api-keys-settings').then(m => m.ProspectingKeysSettingsComponent) },
    ],
  },
  {
    label: 'Seguridad',
    sections: [
      { path: 'seguridad', label: 'Verificación en dos pasos', desc: 'Protege el acceso', icon: ShieldCheck, anchor: 'cfg-security', words: 'seguridad 2fa doble factor contraseña', load: () => import('./security-settings').then(m => m.SecuritySettingsComponent) },
      { path: 'activity', label: 'Registro de actividad', desc: 'Quién hizo qué y cuándo', icon: ScrollText, roles: ADMIN, words: 'auditoría historial accesos' },
    ],
  },
];

/** Grupos que ve un rol, con lo que coincide con la búsqueda. */
export function settingsGroupsFor(role: string, query = ''): SettingsGroup[] {
  const terms = plain(query.trim()).split(/\s+/).filter(Boolean);
  return SETTINGS_GROUPS.map(g => ({
    label: g.label,
    sections: g.sections.filter(s =>
      (!s.roles || s.roles.includes(role)) &&
      terms.every(t => plain(`${s.label} ${s.desc} ${s.words ?? ''} ${g.label}`).includes(t))),
  })).filter(g => g.sections.length);
}

/** Vueltas de proveedores externos (OAuth): llegan a `/settings?…` y las atiende su sección. */
const RETURNS: Record<string, string> = {
  ig_oauth: 'instagram', ms_oauth: 'messenger', email_oauth: 'correo', calendar: 'calendario', mp: 'cobros', woo: 'tienda',
};

/** Sección a la que apuntaba un enlace de la página única, o `null`. */
export function legacySection(queryKeys: string[], fragment: string | null): string | null {
  const back = queryKeys.find(k => k in RETURNS);
  if (back) return RETURNS[back];
  return SETTINGS_GROUPS.flatMap(g => g.sections).find(s => s.anchor && s.anchor === fragment)?.path ?? null;
}

const legacyGuard: CanActivateFn = route => {
  const path = legacySection(route.queryParamMap.keys, route.fragment);
  // La sección lee su respuesta de la URL: los parámetros viajan con ella.
  return !path || inject(Router).createUrlTree(['/settings', path], { queryParams: route.queryParams });
};

/** Lo implementan las secciones con un formulario que se guarda a mano. */
export interface UnsavedAware {
  hasUnsavedChanges(): boolean;
}

export const unsavedChanges = (c: unknown) => !!(c as Partial<UnsavedAware> | null)?.hasUnsavedChanges?.();

export const unsavedGuard: CanDeactivateFn<unknown> = component =>
  !unsavedChanges(component) ||
  // Sin sesión ya no se puede guardar: preguntar dejaría a la persona atrapada en la página.
  !inject(AuthService).isAuthenticated() ||
  inject(ConfirmService).confirm({
    title: 'Cambios sin guardar',
    message: 'Si sales ahora se pierde lo que cambiaste en esta sección.',
    confirmText: 'Salir sin guardar',
    cancelText: 'Seguir editando',
    danger: true,
  });

export const SETTINGS_ROUTES: Routes = [
  { path: '', pathMatch: 'full', canActivate: [legacyGuard], loadComponent: () => import('./channels-overview').then(m => m.ChannelsOverviewComponent) },
  ...SETTINGS_GROUPS.flatMap(g => g.sections).filter(s => s.load).map(s => ({
    path: s.path,
    loadComponent: s.load!,
    canActivate: s.roles ? [roleGuard(...s.roles)] : [],
    canDeactivate: [unsavedGuard],
  })),
  { path: '**', redirectTo: '/settings' },
];
