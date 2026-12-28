import { Component, ElementRef, HostListener, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ArrowLeft, ChevronRight, LucideAngularModule, Search } from 'lucide-angular';
import { filter } from 'rxjs';
import { AuthService } from '../../auth/auth.service';
import { PageHeaderComponent } from '../../shared/ui';
import { ChannelStates, type ChannelState } from './channel-states';
import { SETTINGS_GROUPS, settingsGroupsFor, unsavedChanges } from './settings-sections';

const STATE_TEXT: Record<ChannelState, string> = { ok: 'Conectado', reconnect: 'Reconectar', none: 'Sin conectar' };

/**
 * Configuración por secciones (HU142): la lista con buscador a la izquierda y la
 * sección elegida al lado; en el móvil, primero la lista y luego la sección sola.
 */
@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LucideAngularModule, PageHeaderComponent],
  providers: [ChannelStates],
  template: `
    <div class="page animate-fade-in" [class.in-section]="section()">
      <app-page-header title="Configuración" subtitle="Canales, ventas, IA y seguridad de tu empresa." />

      <div class="layout">
        <nav class="menu" aria-label="Secciones de configuración" #menu>
          <div class="search">
            <lucide-icon [img]="Search" [size]="16" aria-hidden="true"></lucide-icon>
            <input class="input" type="search" placeholder="Buscar un ajuste" aria-label="Buscar un ajuste"
              [value]="query()" (input)="query.set($any($event.target).value)" />
          </div>
          @for (g of groups(); track g.label) {
            <h2 [id]="'cfg-g-' + $index">{{ g.label }}</h2>
            <ul [attr.aria-labelledby]="'cfg-g-' + $index">
              @for (s of g.sections; track s.path) {
                <li>
                  <a [routerLink]="['/settings', s.path]" routerLinkActive="on" ariaCurrentWhenActive="page">
                    <lucide-icon [img]="s.icon" [size]="18" aria-hidden="true"></lucide-icon>
                    <span class="txt"><span class="name">{{ s.label }}</span><span class="desc">{{ s.desc }}</span></span>
                    @if (s.channel && states()[s.channel]; as st) {
                      <span class="state" [attr.data-s]="st">{{ stateText[st] }}</span>
                    }
                    <lucide-icon class="go" [img]="ChevronRight" [size]="16" aria-hidden="true"></lucide-icon>
                  </a>
                </li>
              }
            </ul>
          } @empty {
            <p class="none">Ningún ajuste coincide con «{{ query() }}».</p>
          }
        </nav>

        <div class="content" tabindex="-1" role="region" [attr.aria-label]="section()?.label ?? 'Estado de los canales'" #content>
          <a class="back" routerLink="/settings"><lucide-icon [img]="ArrowLeft" [size]="18"></lucide-icon> Configuración</a>
          <!-- En móvil la cabecera de la página se oculta dentro de una sección: el título lo da ella. -->
          @if (section(); as s) { <h1 class="sr-only only-mobile">{{ s.label }}</h1> }
          <router-outlet (activate)="active = $event" (deactivate)="active = null" />
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page { width: 100%; box-sizing: border-box; padding: 32px 40px; }
    .layout { display: grid; grid-template-columns: 280px minmax(0, 1fr); gap: 32px; align-items: start; }
    .menu { position: sticky; top: 20px; max-height: calc(100dvh - 40px); overflow-y: auto; padding: 2px; }
    .search { position: relative; }
    .search lucide-icon { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); display: flex; color: var(--color-text-muted); pointer-events: none; }
    .search .input { height: 42px; padding: 0 14px 0 42px; background: var(--color-white); }
    h1.only-mobile { display: none; }
    h2 { margin: 16px 12px 4px; font-family: var(--font-base); font-size: 12.5px; font-weight: 600; color: var(--color-text-subtle); }
    ul { list-style: none; margin: 0; padding: 0; }
    a { text-decoration: none; }
    .menu a { display: flex; align-items: center; gap: 12px; min-height: 40px; padding: 4px 12px; border-radius: var(--radius-sm); color: var(--color-text-main); font-size: 14px; font-weight: 500; }
    .menu a > lucide-icon { display: flex; flex-shrink: 0; color: var(--color-text-muted); }
    .menu a:hover { background: var(--color-bg-app); box-shadow: inset 0 0 0 1px var(--color-border); }
    .menu a.on { background: var(--color-brand-light); color: var(--color-brand-text); font-weight: 600; }
    .menu a.on > lucide-icon { color: inherit; }
    .txt { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .desc, .go, .back { display: none !important; }
    .state { font-size: 12px; font-weight: 600; color: var(--color-text-subtle); white-space: nowrap; }
    .state[data-s='ok'] { color: var(--color-success-text); }
    .state[data-s='reconnect'] { color: var(--color-error-text); }
    .none { margin: 16px 12px; font-size: 14px; color: var(--color-text-subtle); }
    .content { min-width: 0; outline: none; }

    @media (max-width: 968px) {
      .page { padding: 20px 16px; }
      .layout { display: block; }
      .menu { position: static; max-height: none; overflow: visible; }
      .search .input { height: 46px; }
      ul { background: var(--color-white); border: 1px solid var(--color-border); border-radius: var(--radius-md); overflow: hidden; }
      li + li { border-top: 1px solid var(--color-border); }
      .menu a { min-height: 58px; padding: 6px 14px; border-radius: 0; }
      .desc { display: block !important; font-size: 13px; font-weight: 400; color: var(--color-text-subtle); }
      .go { display: flex !important; }
      /* Una cosa a la vez: la lista o la sección. */
      .page:not(.in-section) .content, .in-section .menu, .in-section app-page-header { display: none; }
      h1.only-mobile { display: block; }
      .back { display: inline-flex !important; align-items: center; gap: 8px; min-height: 44px; margin-bottom: 8px; padding-right: 12px; font-size: 15px; font-weight: 600; color: var(--color-text-main); }
    }
  `],
})
export class SettingsComponent {
  private router = inject(Router);
  private channels = inject(ChannelStates);
  private role = inject(AuthService).currentUser()?.role ?? '';
  private menu = viewChild.required<ElementRef<HTMLElement>>('menu');
  private content = viewChild.required<ElementRef<HTMLElement>>('content');

  readonly Search = Search;
  readonly ArrowLeft = ArrowLeft;
  readonly ChevronRight = ChevronRight;
  readonly stateText = STATE_TEXT;
  readonly states = this.channels.states;

  query = signal('');
  groups = computed(() => settingsGroupsFor(this.role, this.query()));
  private path = signal(this.pathOf(this.router.url));
  section = computed(() => SETTINGS_GROUPS.flatMap(g => g.sections).find(s => s.path === this.path()));
  /** Componente de la sección abierta. */
  active: unknown = null;

  constructor() {
    const canWebchat = ['TENANT_ADMIN', 'MANAGER'].includes(this.role);
    this.channels.load(undefined, canWebchat);
    this.router.events.pipe(filter(e => e instanceof NavigationEnd), takeUntilDestroyed()).subscribe(e => {
      const next = this.pathOf(e.urlAfterRedirects);
      if (next === this.path()) return;
      // Al salir de un canal su estado pudo cambiar.
      const left = this.section()?.channel;
      if (left) this.channels.load(left, canWebchat);
      this.path.set(next);
      // En el móvil la lista desaparece: el foco pasa a la sección.
      setTimeout(() => { if (next && !this.menu().nativeElement.offsetParent) this.content().nativeElement.focus(); });
    });
  }

  /** Cerrar la pestaña o recargar con cambios: avisa el navegador. */
  @HostListener('window:beforeunload', ['$event'])
  onUnload(e: BeforeUnloadEvent) {
    if (unsavedChanges(this.active)) e.preventDefault();
  }

  private pathOf(url: string) {
    return url.split(/[?#]/)[0].split('/')[2] ?? '';
  }
}
