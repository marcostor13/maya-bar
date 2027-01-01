import { TrialBannerComponent } from '../../shared/trial-banner';
import { Component, inject, signal, computed, effect, DestroyRef, ElementRef, HostListener, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DOCUMENT } from '@angular/common';
import { NavigationEnd, RouterOutlet, RouterLink, Router } from '@angular/router';
import { filter } from 'rxjs/operators';
import { AuthService } from '../../auth/auth.service';
import { PermissionsService } from '../../auth/permissions.service';
import { AppChromeService } from '../../shared/app-chrome';
import { ConversationsRealtimeService } from '../../shared/conversations-realtime';
import { OutboxService } from '../../shared/outbox';
import { PushService } from '../../shared/push.service';
import { PushCenterComponent } from '../../shared/push-center';
import { BackButtonService } from '../../core/back-button.service';
import { NativePushService } from '../../core/push.service';
import { DevicePermissionsService } from '../../core/device-permissions.service';
import { CallOverlayComponent } from '../../shared/calls/call-overlay';
import { LucideAngularModule, LogOut, ChevronDown, ChevronLeft, ChevronRight, LayoutGrid, Search, X } from 'lucide-angular';
import { BrandService } from '../../core/brand.service';
import { DialogFocusDirective } from '../../shared/dialog-focus';
import { ConfirmService } from '../../shared/confirm';
import { ToastService } from '../../shared/toast';
import { CommandPaletteComponent } from './command-palette';
import { activeItem, buildNav, closeNavNotice, navNoticeVisible, type NavGroup } from './nav-model';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, LucideAngularModule, PushCenterComponent, CallOverlayComponent, TrialBannerComponent, CommandPaletteComponent, DialogFocusDirective],
  template: `
    <div class="shell" [class.immersive]="immersive()">
      <a class="skip-link" href="#contenido" (click)="skipToContent($event)">Saltar al contenido</a>

      <!-- ══ Cabecera móvil ══ -->
      <header class="mobile-topbar" [class.scrolled]="scrolled()">
        <div class="topbar-title">
          @if (brand.logo()) { <img [src]="brand.logo()" [alt]="brand.brand().appName" class="topbar-logo" /> }
          <span class="topbar-name">{{ currentTitle() }}</span>
        </div>
        <div class="topbar-actions">
          <button class="search-btn" type="button" (click)="openSearch()" aria-label="Buscar">
            <lucide-icon [img]="Search" [size]="20" [strokeWidth]="2.2"></lucide-icon>
          </button>
          <app-push-center />
          <button class="avatar-btn" (click)="moreOpen.set(true)" [attr.aria-label]="initials() + ', menú y perfil'">
            {{ initials() }}
          </button>
        </div>
      </header>

      <!-- ══ Menú lateral (escritorio) ══ -->
      <aside class="sidebar" [class.collapsed]="collapsed()">
        <div class="sidebar-header" [class.collapsed-header]="collapsed()">
          @if (!collapsed()) {
            <div class="logo">
              @if (brand.logo()) {
                <img [src]="brand.logo()" [alt]="brand.brand().appName" class="logo-img" />
              } @else {
                <span class="logo-name">{{ brand.brand().appName }}</span>
              }
            </div>
          }
          <button class="collapse-btn" (click)="collapsed.set(!collapsed())" [attr.aria-expanded]="!collapsed()"
            [attr.aria-label]="collapsed() ? 'Expandir el menú' : 'Contraer el menú'" [title]="collapsed() ? 'Expandir' : 'Contraer'">
            <lucide-icon [img]="collapsed() ? ChevronRight : ChevronLeft" [size]="20" [strokeWidth]="2.5"></lucide-icon>
          </button>
        </div>

        <button type="button" class="nav-search" (click)="openSearch()" [attr.aria-label]="collapsed() ? 'Buscar' : null" title="Buscar (Ctrl + K)">
          <lucide-icon [img]="Search" [size]="17" [strokeWidth]="2.2"></lucide-icon>
          @if (!collapsed()) { <span class="nav-text">Buscar</span><kbd aria-hidden="true">Ctrl K</kbd> }
        </button>

        <nav class="nav" aria-label="Menú principal">
          @for (group of navGroups(); track group.key) {
            @let open = openGroup() === group.key;
            <div class="nav-row" [class.active]="activeGroup() === group.key" [class.current]="active()?.route === group.items[0].route">
              <a class="nav-item" [routerLink]="group.items[0].route" (click)="openGroup.set(group.key)"
                [attr.aria-current]="active()?.route === group.items[0].route && !(open && !collapsed() && subItems(group).includes(group.items[0])) ? 'page' : null" [title]="collapsed() ? group.label : ''">
                <span class="nav-icon"><lucide-icon [img]="group.icon" [size]="18" [strokeWidth]="2.5"></lucide-icon></span>
                <span [class]="collapsed() ? 'sr-only' : 'nav-text'">{{ group.label }}</span>
                @if (unreadIn(group) > 0) {
                  <span class="nav-badge" [class.dot-only]="collapsed()" aria-hidden="true">{{ count(unreadIn(group)) }}</span>
                  <span class="sr-only">, {{ unreadIn(group) }} sin leer</span>
                }
              </a>
              @if (group.items.length > 1 && !collapsed()) {
                <button type="button" class="nav-toggle" [class.open]="open" (click)="toggleGroup(group.key)" [attr.aria-expanded]="open"
                  [attr.aria-label]="'Más de ' + group.label">
                  <lucide-icon [img]="ChevronDown" [size]="16" [strokeWidth]="2.5"></lucide-icon>
                </button>
              }
            </div>
            @if (open && group.items.length > 1) {
              <div class="nav-sub" role="group" [attr.aria-label]="group.label">
                @for (item of subItems(group); track item.key) {
                  <a class="nav-item sub" [class.active]="active()?.key === item.key" [routerLink]="item.route"
                    [attr.aria-current]="active()?.key === item.key ? 'page' : null" [title]="collapsed() ? item.label : ''">
                    @if (collapsed()) { <span class="nav-icon"><lucide-icon [img]="item.icon" [size]="16" [strokeWidth]="2.2"></lucide-icon></span> }
                    <span [class]="collapsed() ? 'sr-only' : 'nav-text'">{{ item.label }}</span>
                  </a>
                }
              </div>
            }
          }
        </nav>

        @if (notice() && !collapsed()) {
          <!-- Compacto: con cualquier grupo abierto, el menú tiene que caber entero. -->
          <div class="nav-notice compact" role="note">
            <span><strong>Menú agrupado.</strong> ¿No ves una página? Ctrl + K</span>
            <button type="button" class="notice-close" (click)="dismissNotice()" aria-label="Cerrar aviso del menú">
              <lucide-icon [img]="X" [size]="16"></lucide-icon>
            </button>
          </div>
        }

        <div class="sidebar-footer">
          <div class="footer-top">
            <div class="user-pill">
              <div class="avatar">{{ initials() }}</div>
              @if (!collapsed()) {
                <div class="user-meta">
                  <span class="user-name">{{ user()?.name || user()?.email }}</span>
                  <span class="user-role">{{ user()?.role }}</span>
                </div>
              }
            </div>
            @if (!collapsed()) { <app-push-center /> }
          </div>
          <button class="logout-btn" (click)="logout()" title="Cerrar sesión">
            <span class="nav-icon"><lucide-icon [img]="LogOut" [size]="18" [strokeWidth]="2.5"></lucide-icon></span>
            @if (!collapsed()) { <span>Salir</span> }
          </button>
        </div>
      </aside>

      <main #main id="contenido" tabindex="-1" class="main-content" (scroll)="onScroll($event)">
        @if (showTrialBanner()) { <app-trial-banner /> }
        @if (auth.currentUser()?.homeTenantId) {
          <div class="acting-bar" role="status">
            <span>Estás dentro de la cuenta de un cliente.</span>
            <button type="button" class="btn btn-secondary btn-sm" (click)="backToAgency()">Volver a la agencia</button>
          </div>
        }
        <router-outlet />
      </main>

      @if (can('calls')) { <app-call-overlay /> }

      <!-- ══ Barra inferior (móvil) ══ -->
      @if (tabs().length > 0) {
        <nav class="tabbar" aria-label="Navegación principal">
          @for (item of tabs(); track item.key) {
            <a class="tab" [class.active]="activeGroup() === item.key" [routerLink]="item.items[0].route"
              [attr.aria-current]="active()?.route === item.items[0].route ? 'page' : null">
              <span class="tab-icon">
                <lucide-icon [img]="item.icon" [size]="21" [strokeWidth]="2.2"></lucide-icon>
                @if (unreadIn(item) > 0) { <span class="tab-badge" aria-hidden="true">{{ count(unreadIn(item)) }}</span> }
              </span>
              <span class="tab-label">{{ item.short || item.label }}</span>
              @if (unreadIn(item) > 0) { <span class="sr-only">, {{ unreadIn(item) }} sin leer</span> }
            </a>
          }
          <button type="button" class="tab" [class.active]="moreOpen()" aria-haspopup="dialog" [attr.aria-expanded]="moreOpen()" (click)="moreOpen.set(true)">
            <span class="tab-icon">
              <lucide-icon [img]="LayoutGrid" [size]="21" [strokeWidth]="2.2"></lucide-icon>
              @if (hiddenBadge() > 0) { <span class="tab-badge">{{ hiddenBadge() }}</span> }
            </span>
            <span class="tab-label">Más</span>
          </button>
        </nav>
      }

      <!-- ══ Hoja "Más" (móvil) ══ -->
      @if (moreOpen()) {
        <div class="more-overlay" (click)="moreOpen.set(false)">
          <div class="bottom-sheet more-sheet" role="dialog" aria-modal="true" aria-label="Menú" appDialogFocus
            (dialogEscape)="moreOpen.set(false)" (click)="$event.stopPropagation()">
            <div class="sheet-grip" aria-hidden="true"></div>
            <div class="more-head">
              <div class="user-pill">
                <div class="avatar">{{ initials() }}</div>
                <div class="user-meta">
                  <span class="user-name">{{ user()?.name || user()?.email }}</span>
                  <span class="user-role">{{ user()?.role }}</span>
                </div>
              </div>
              <button class="btn-icon close-btn" (click)="moreOpen.set(false)" aria-label="Cerrar">
                <lucide-icon [img]="X" [size]="18" [strokeWidth]="2.5"></lucide-icon>
              </button>
            </div>

            <div class="more-body">
              @if (notice()) {
                <div class="nav-notice" role="note">
                  <strong>El menú es más corto</strong>
                  <span>Tus páginas siguen aquí, agrupadas. También puedes buscarlas con la lupa de arriba.</span>
                  <button type="button" class="btn btn-secondary btn-sm" (click)="dismissNotice()">Entendido</button>
                </div>
              }
              @for (group of sheetGroups(); track group.label) {
                @if (group.label) { <h2 class="more-label">{{ group.label }}</h2> }
                <div class="more-grid">
                  @for (item of group.items; track item.key) {
                    <a class="more-item" [class.active]="active()?.key === item.key" [attr.aria-current]="active()?.key === item.key ? 'page' : null"
                      [routerLink]="item.route" (click)="moreOpen.set(false)">
                      <span class="more-icon">
                        <lucide-icon [img]="item.icon" [size]="20" [strokeWidth]="2.2"></lucide-icon>
                        @if (item.key === 'inbox' && unread() > 0) { <span class="more-badge" aria-hidden="true">{{ count(unread()) }}</span> }
                      </span>
                      <span class="more-text">{{ item.label }}</span>
                    </a>
                  }
                </div>
              }
            </div>

            <div class="more-footer">
              <button class="btn btn-secondary logout-wide" (click)="logout()">
                <lucide-icon [img]="LogOut" [size]="17" [strokeWidth]="2.2"></lucide-icon>
                Cerrar sesión
              </button>
            </div>
          </div>
        </div>
      }

      @if (searchOpen()) {
        <app-command-palette [groups]="navGroups()" [contacts]="!isSuperAdmin() && can('customers')" (closed)="searchOpen.set(false)" />
      }
    </div>
  `,
  styles: [`
    :host {
      --sidebar-width: 260px;
      --sidebar-collapsed: 80px;
    }

    * { box-sizing: border-box; }

    .shell {
      display: flex;
      /* 100dvh y no 100vh: en móvil la barra del navegador se contrae al
         hacer scroll y con vh la barra inferior queda fuera de pantalla. */
      height: 100dvh;
      overflow: hidden;
      background-color: var(--color-bg-app);
    }

    /* ── Cabecera móvil ── */
    .mobile-topbar {
      display: none;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      /* El padding superior absorbe el notch / isla dinámica del teléfono. */
      height: calc(var(--app-header-h) + env(safe-area-inset-top, 0px));
      padding: env(safe-area-inset-top, 0px) 16px 0;
      background: var(--color-white);
      border-bottom: 1px solid var(--color-border);
      position: fixed;
      top: 0; left: 0; right: 0;
      /* Por encima de la barra inferior: la hoja de notificaciones se abre
         desde aquí y quedaría tapada por ella con un z-index menor. */
      z-index: 70;
    }

    /* Arriba del todo se ve el logo; al bajar, se cruza con el título de la
       pantalla — así no se repite el H1 que ya pinta cada página. */
    .topbar-title {
      position: relative;
      min-width: 0;
      flex: 1;
      height: 32px;
      display: flex;
      align-items: center;
    }
    .topbar-logo, .topbar-title .topbar-name {
      position: absolute;
      left: 0;
      transition: opacity var(--transition-fast), transform var(--transition-fast);
    }
    .topbar-logo { height: 26px; width: auto; object-fit: contain; }
    .topbar-title .topbar-name {
      margin: 0;
      max-width: 100%;
      font-family: var(--font-heading);
      font-size: 17px;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      opacity: 0;
      transform: translateY(6px);
    }
    .mobile-topbar.scrolled .topbar-logo { opacity: 0; transform: translateY(-6px); }
    .mobile-topbar.scrolled .topbar-title .topbar-name { opacity: 1; transform: none; }

    .skip-link { position: fixed; top: -60px; left: 16px; z-index: 400; padding: 12px 20px; border-radius: var(--radius-pill);
      background: var(--color-text-main); color: var(--color-white); font-weight: 600; font-size: 14px; text-decoration: none; }
    .skip-link:focus { top: 12px; }
    .search-btn { width: 40px; height: 40px; border: 0; border-radius: 50%; background: transparent; color: var(--color-text-main);
      display: flex; align-items: center; justify-content: center; cursor: pointer; }

    .topbar-actions { display: flex; align-items: center; gap: 10px; flex-shrink: 0; }

    .avatar-btn {
      width: 40px; height: 40px; min-width: 40px;
      border-radius: 50%;
      border: none;
      background: var(--color-brand);
      color: var(--color-white);
      font-family: var(--font-heading);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }

    /* ── Menú lateral ── */
    .sidebar {
      width: var(--sidebar-width);
      min-width: var(--sidebar-width);
      background: var(--color-white);
      border-right: 1px solid var(--color-border);
      display: flex;
      flex-direction: column;
      transition: width var(--transition-smooth), min-width var(--transition-smooth);
      overflow: hidden;
    }

    .sidebar.collapsed {
      width: var(--sidebar-collapsed);
      min-width: var(--sidebar-collapsed);
    }

    .sidebar-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      height: 72px;
      padding: 0 20px;
      border-bottom: 1px solid var(--color-border);
      flex-shrink: 0;
    }

    .sidebar-header.collapsed-header { justify-content: center; padding: 0; }

    .logo { display: flex; align-items: center; overflow: hidden; }
    .logo-img { height: 32px; width: auto; object-fit: contain; }
    .logo-name { font-family: var(--font-heading); font-weight: 700; font-size: 18px; color: var(--color-text-main); white-space: nowrap; }
    .acting-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 10px 24px;
      background: color-mix(in srgb, var(--color-brand) 10%, var(--color-white)); border-bottom: 1px solid var(--color-border); font-size: 14px; }

    .collapse-btn {
      background: var(--color-bg-app);
      border: 1px solid var(--color-border);
      cursor: pointer;
      color: var(--color-text-muted);
      width: 32px; height: 32px;
      border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      transition: all var(--transition-fast);
      flex-shrink: 0;
    }

    .collapse-btn:hover {
      background: var(--color-white);
      color: var(--color-text-main);
      box-shadow: var(--shadow-sm);
    }

    .nav {
      flex: 1;
      padding: 16px 12px;
      display: flex;
      flex-direction: column;
      gap: 4px;
      overflow-y: auto;
      overflow-x: hidden;
    }

    .nav::-webkit-scrollbar { width: 4px; }
    .nav::-webkit-scrollbar-thumb { background: var(--color-border); border-radius: 4px; }

    .nav-search { display: flex; align-items: center; gap: 10px; margin: 14px 12px 0; padding: 0 14px; min-height: 42px; flex-shrink: 0;
      border: 1px solid var(--color-border); border-radius: var(--radius-pill); background: var(--color-bg-app); color: var(--color-text-muted);
      font: inherit; font-size: 14px; text-align: left; cursor: pointer; }
    .nav-search:hover { color: var(--color-text-main); background: var(--color-white); }
    .nav-search kbd { font: inherit; font-size: 11px; font-weight: 600; padding: 2px 7px; border-radius: 6px; border: 1px solid var(--color-border); background: var(--color-white); }
    .sidebar.collapsed .nav-search { justify-content: center; padding: 0; }

    .nav-row { display: flex; align-items: center; border-radius: var(--radius-pill); transition: background var(--transition-fast); }
    .nav-row .nav-item { flex: 1; min-width: 0; }
    .nav-row:hover { background: var(--color-bg-app); }
    .nav-row.active .nav-item { color: var(--color-text-main); }
    .nav-row.active .nav-icon { color: var(--color-brand); }
    .nav-row.current { background: var(--color-brand-light); }
    .nav-row.current .nav-item, .nav-row.current .nav-toggle { color: var(--color-brand-text); }
    .nav-row .nav-item:hover { background: transparent; }
    .nav-toggle { width: 36px; height: 36px; margin-right: 4px; flex-shrink: 0; border: 0; border-radius: 50%; background: transparent;
      color: var(--color-text-muted); display: flex; align-items: center; justify-content: center; cursor: pointer; }
    .nav-toggle:hover { color: var(--color-text-main); }
    .nav-toggle lucide-icon { display: flex; transition: transform var(--transition-fast); }
    .nav-toggle.open lucide-icon { transform: rotate(180deg); }
    .nav-sub { display: flex; flex-direction: column; gap: 1px; padding-bottom: 4px; }
    .nav-item.sub { padding: 7px 16px 7px 52px; font-size: 13.5px; font-weight: 500; }
    .sidebar.collapsed .nav-item.sub { padding: 9px; }

    .nav-notice { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; margin: 0 12px 12px; padding: 14px 16px; flex-shrink: 0;
      border-radius: var(--radius-md); background: var(--color-brand-light); color: var(--color-text-main); font-size: 13px; line-height: 1.4; }
    .nav-notice .btn { margin-top: 4px; }
    .nav-notice.compact { flex-direction: row; align-items: center; margin-bottom: 8px; padding: 6px 6px 6px 14px; }
    .nav-notice.compact span { flex: 1; }
    .notice-close { display: grid; place-items: center; width: 32px; height: 32px; flex-shrink: 0; border: 0; border-radius: var(--radius-pill); background: none; color: inherit; cursor: pointer; }

    .nav-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 16px;
      border-radius: var(--radius-pill);
      color: var(--color-text-muted);
      text-decoration: none;
      font-size: 14px;
      font-weight: 600;
      transition: all var(--transition-fast);
      white-space: nowrap;
      cursor: pointer;
      position: relative;
    }

    .nav-item:hover { background: var(--color-bg-app); color: var(--color-text-main); }
    .nav-item.active { background: var(--color-brand-light); color: var(--color-brand-text); }
    .nav-item.active .nav-icon { color: var(--color-brand); }
    .nav-text { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; }

    .nav-icon {
      min-width: 24px;
      flex-shrink: 0;
      display: flex;
      justify-content: center;
    }

    .nav-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 20px;
      height: 20px;
      padding: 0 6px;
      border-radius: var(--radius-pill);
      background: var(--color-brand);
      color: var(--color-white);
      font-size: 11px;
      font-weight: 700;
      flex-shrink: 0;
    }

    /* Colapsado no hay sitio para el número: basta un punto sobre el icono. */
    .nav-badge.dot-only {
      position: absolute;
      top: 8px;
      right: 14px;
      min-width: 9px;
      width: 9px;
      height: 9px;
      padding: 0;
      font-size: 0;
      box-shadow: 0 0 0 2px var(--color-white);
    }

    .sidebar-footer {
      border-top: 1px solid var(--color-border);
      padding: 16px 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      flex-shrink: 0;
      background: var(--color-white);
    }

    .footer-top { display: flex; align-items: center; gap: 8px; min-width: 0; }

    .user-pill {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 8px;
      border-radius: var(--radius-pill);
      background: var(--color-bg-app);
      border: 1px solid var(--color-border);
      min-width: 0;
      flex: 1;
    }

    .avatar {
      width: 36px; height: 36px; min-width: 36px;
      border-radius: 50%;
      background: var(--color-brand);
      color: var(--color-white);
      display: flex; align-items: center; justify-content: center;
      font-size: 13px; font-weight: 600;
      flex-shrink: 0;
    }

    .user-meta { display: flex; flex-direction: column; overflow: hidden; flex: 1; min-width: 0; }
    .user-name {
      font-size: 13px; font-weight: 600; color: var(--color-text-main);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .user-role {
      font-size: 11px; color: var(--color-text-muted);
      text-transform: uppercase; letter-spacing: 0.04em; white-space: nowrap;
    }

    .logout-btn {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 16px;
      border-radius: var(--radius-pill);
      color: var(--color-error-text);
      font-size: 14px;
      font-weight: 600;
      transition: all var(--transition-fast);
      white-space: nowrap;
      cursor: pointer;
      border: none;
      background: transparent;
      text-align: left;
    }

    .logout-btn:hover { background: #FEF2F2; }

    .sidebar.collapsed .nav-item,
    .sidebar.collapsed .logout-btn { padding: 12px; justify-content: center; }
    .sidebar.collapsed .nav-icon { min-width: auto; }

    .main-content {
      flex: 1;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      background: var(--color-bg-app);
      min-width: 0;
    }
    .main-content:focus { outline: none; }

    /* ── Barra inferior ── */
    .tabbar { display: none; }

    .tab-badge, .more-badge {
      position: absolute;
      top: -4px;
      right: 4px;
      min-width: 17px;
      height: 17px;
      padding: 0 4px;
      border-radius: var(--radius-pill);
      background: var(--color-brand);
      color: var(--color-white);
      font-size: 10px;
      font-weight: 700;
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 0 0 2px var(--color-white);
    }

    /* ── Hoja "Más" ── */
    .more-overlay { display: none; }

    /* ══ Móvil (≤968px) ══ */
    @media (max-width: 968px) {
      .shell { flex-direction: column; }

      .mobile-topbar { display: flex; }

      .sidebar { display: none; }

      .main-content {
        width: 100%;
        /* La cabecera es fija y la barra inferior también: el contenido se
           reserva su alto para no quedar por debajo de ninguna de las dos. */
        padding-top: calc(var(--app-header-h) + env(safe-area-inset-top, 0px));
        padding-bottom: calc(var(--app-tabbar-h) + env(safe-area-inset-bottom, 0px));
        /* En horizontal, la muesca va a un lado. */
        padding-left: var(--safe-left, 0px);
        padding-right: var(--safe-right, 0px);
        /* Sin esto, al llegar al final del scroll el gesto arrastra la página
           entera y en Chrome dispara el "tirar para recargar". */
        overscroll-behavior-y: contain;
      }

      /* Modo inmersivo: la pantalla es toda del contenido (chat abierto). */
      .shell.immersive .mobile-topbar,
      .shell.immersive .tabbar { display: none; }

      .shell.immersive .main-content {
        padding-top: env(safe-area-inset-top, 0px);
        padding-bottom: env(safe-area-inset-bottom, 0px);
      }

      .tabbar {
        position: fixed;
        bottom: 0; left: 0; right: 0;
        z-index: 60;
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: 1fr;
        align-items: stretch;
        height: calc(var(--app-tabbar-h) + env(safe-area-inset-bottom, 0px));
        padding-bottom: env(safe-area-inset-bottom, 0px);
        background: rgba(255, 255, 255, 0.92);
        backdrop-filter: blur(12px);
        border-top: 1px solid var(--color-border);
      }

      .tab {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 3px;
        border: none;
        background: transparent;
        color: var(--color-text-muted);
        text-decoration: none;
        font-family: var(--font-base);
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        padding: 6px 2px;
        -webkit-tap-highlight-color: transparent;
        transition: color var(--transition-fast);
      }

      .tab.active { color: var(--color-brand-text); }
      .tab.active .tab-icon { background: var(--color-brand-light); }

      .tab-icon {
        position: relative;
        display: flex; align-items: center; justify-content: center;
        width: 44px; height: 28px;
        border-radius: var(--radius-pill);
        transition: background var(--transition-fast);
      }

      .tab-label {
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .more-overlay {
        display: flex;
        position: fixed;
        inset: 0;
        z-index: 200;
        background: rgba(15, 23, 42, 0.45);
        backdrop-filter: blur(3px);
        align-items: flex-end;
      }

      /* .bottom-sheet (styles.scss) pone el fondo, el radio, la sombra y la
         animación; aquí solo lo que es propio del menú. */
      .more-sheet {
        max-height: 86dvh;
        padding-left: 20px;
        padding-right: 20px;
        padding-bottom: calc(20px + var(--safe-bottom));
        gap: 0;
      }

      .more-head {
        display: flex;
        align-items: center;
        gap: 12px;
        padding-bottom: 14px;
        border-bottom: 1px solid var(--color-border);
      }

      .close-btn {
        border: 1px solid var(--color-border);
        background: var(--color-white);
        color: var(--color-text-muted);
        display: flex; align-items: center; justify-content: center;
        flex-shrink: 0;
        cursor: pointer;
      }

      .more-body { flex: 1; overflow-y: auto; padding: 6px 0 10px; }

      .more-label {
        display: block;
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.1em;
        color: var(--color-text-muted);
        margin: 0;
        padding: 16px 4px 10px;
      }

      .more-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
        gap: 8px;
      }

      .more-item {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        padding: 14px 6px;
        border-radius: var(--radius-md);
        background: var(--color-bg-app);
        color: var(--color-text-muted);
        text-decoration: none;
        font-size: 11.5px;
        font-weight: 600;
        text-align: center;
        -webkit-tap-highlight-color: transparent;
      }

      .more-item.active { background: var(--color-brand-light); color: var(--color-brand-text); }

      .more-icon {
        position: relative;
        display: flex; align-items: center; justify-content: center;
        width: 40px; height: 40px;
        border-radius: 50%;
        background: var(--color-white);
        box-shadow: var(--shadow-sm);
      }

      .more-badge { right: -2px; }

      .more-text { line-height: 1.25; }

      .more-footer { padding-top: 12px; border-top: 1px solid var(--color-border); }

      .logout-wide {
        width: 100%;
        gap: 8px;
        color: var(--color-error-text);
        min-height: 48px;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .more-sheet { animation: none; }
    }
  `],
})
export class ShellComponent {
  auth = inject(AuthService);
  private confirm = inject(ConfirmService);
  readonly brand = inject(BrandService);
  private toastSvc = inject(ToastService);
  /** Aviso de prueba/cobro (HU41): no aplica al superadmin. */
  showTrialBanner = computed(() => {
    const u = this.auth.currentUser();
    return !!u && u.role !== 'SUPERADMIN';
  });
  private permissions = inject(PermissionsService);
  private realtime = inject(ConversationsRealtimeService);
  private outbox = inject(OutboxService);
  private chrome = inject(AppChromeService);
  private push = inject(PushService);
  private router = inject(Router);
  private document = inject(DOCUMENT);
  private backButton = inject(BackButtonService);
  /** Push del contenedor nativo (FCM). En web es un no-op; el canal del
   *  navegador lo lleva `PushService` (Web Push/VAPID). */
  private nativePush = inject(NativePushService);
  private devicePermissions = inject(DevicePermissionsService);

  // Icons
  readonly LogOut = LogOut;
  readonly ChevronDown = ChevronDown;
  readonly Search = Search;
  readonly ChevronLeft = ChevronLeft;
  readonly ChevronRight = ChevronRight;
  readonly LayoutGrid = LayoutGrid;
  readonly X = X;

  collapsed = signal(false);
  moreOpen = signal(false);
  searchOpen = signal(false);
  /** Grupo desplegado del lateral: uno a la vez, para que el menú quepa entero. */
  openGroup = signal<string | null>(null);
  notice = signal(false);
  private main = viewChild.required<ElementRef<HTMLElement>>('main');
  /** Pantalla completa (hilo de chat abierto en móvil): sin cabecera ni pestañas. */
  immersive = this.chrome.immersive;
  user = this.auth.currentUser;

  /** URL actual, para titular la cabecera móvil. */
  private url = signal('');
  /** El contenido ya está desplazado: la cabecera cambia el logo por el título. */
  scrolled = signal(false);

  /** Usuario de agencia dentro de un cliente: vuelve a su agencia (HU72). */
  backToAgency() {
    const home = this.auth.currentUser()?.homeTenantId;
    if (home) this.auth.switchTenant(home).subscribe({ error: () => this.toastSvc.error('No se pudo volver a la agencia') });
  }

  constructor() {
    // El menú no puede pintarse antes de saber qué módulos tiene el usuario.
    void this.permissions.load();
    // Marca de la agencia, si la empresa es una sub-cuenta (HU72).
    this.brand.loadForSession();
    // Un solo websocket para toda la sesión: alimenta la insignia del menú y
    // la propia bandeja de entrada.
    this.realtime.connect();
    // Mensajes escritos sin red en una sesión anterior (HU24): salen al abrir
    // la app, esté en la página que esté.
    void this.outbox.flush();
    // Registra el service worker y renueva la suscripción push si ya la había.
    void this.push.init();
    // Dentro de la app nativa el canal es FCM, no el service worker.
    void this.nativePush.init();
    // Sesión caducada: quien la tenía no debe seguir recibiendo avisos aquí.
    this.auth.sessionExpired.pipe(takeUntilDestroyed()).subscribe(() => {
      this.realtime.disconnect();
      void this.push.dropLocal();
      void this.nativePush.dropLocal();
    });
    // Primera vez en la app: micrófono, cámara y notificaciones de una vez, en
    // lugar de fallar justo cuando alguien intenta grabar una nota de voz.
    void this.devicePermissions.pedirAlInstalar();

    this.url.set(this.router.url);
    this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(e => {
      this.url.set((e as NavigationEnd).urlAfterRedirects);
      this.moreOpen.set(false);
      this.scrolled.set(false);
    });

    // Botón físico de atrás (Android): la hoja "Más" se cierra antes de navegar.
    const unregister = this.backButton.register(() => {
      if (!this.moreOpen()) return false;
      this.moreOpen.set(false);
      return true;
    });

    // Al cambiar de página (también desde un enlace o el buscador) se despliega su grupo.
    effect(() => { const key = this.activeGroup(); if (key) this.openGroup.set(key); });
    // Solo a quien ya trabaja con el menú de grupos.
    if (!this.isSuperAdmin() && !this.isImpulsador()) this.notice.set(navNoticeVisible(localStorage));

    // Los toasts viven fuera del shell y no pueden saber si la barra inferior
    // está pintada: se lo decimos por una clase en <html>.
    const root = this.document.documentElement;
    const stopNavHeight = effect(() =>
      root.classList.toggle('has-bottom-nav', this.tabs().length > 0 && !this.immersive()),
    );

    inject(DestroyRef).onDestroy(() => {
      unregister();
      stopNavHeight.destroy();
      root.classList.remove('has-bottom-nav');
    });
  }

  private role = computed(() => this.user()?.role ?? '');

  /**
   * La visibilidad ya no depende del rol sino de los módulos que la empresa le
   * haya configurado. `permissionsReady` fuerza el recálculo en cuanto llegan.
   */
  private permissionsReady = computed(() => this.permissions.ready());
  can(moduleKey: string): boolean {
    this.permissionsReady();
    return this.permissions.can(moduleKey);
  }

  isSuperAdmin = computed(() => this.role() === 'SUPERADMIN');
  isImpulsador = computed(() => this.role() === 'IMPULSADOR');

  /** Menú del usuario, ya filtrado por permisos. */
  navGroups = computed<NavGroup[]>(() => buildNav(this.role(), m => this.can(m), !!this.brand.agency()));

  /** Página del menú en la que se está, y su grupo. */
  active = computed(() => activeItem(this.navGroups(), this.url()));
  activeGroup = computed(() => this.navGroups().find(g => g.items.some(i => i === this.active()))?.key ?? null);

  /** Las demás páginas del grupo: la primera ya la abre su nombre, salvo que se llame distinto. */
  subItems(group: NavGroup) {
    return group.items.filter((i, n) => n > 0 || i.label !== group.label);
  }

  toggleGroup(key: string) {
    this.openGroup.update(k => (k === key ? null : key));
  }

  /** Las cuatro pestañas de la barra inferior son los cuatro primeros grupos. */
  tabs = computed(() => this.navGroups().slice(0, 4));

  /** «Más»: los grupos con título; las opciones sueltas, juntas al principio. */
  sheetGroups = computed(() => {
    const groups = this.navGroups();
    const loose = groups.filter(g => g.items.length === 1).flatMap(g => g.items);
    return [...(loose.length ? [{ label: '', items: loose }] : []), ...groups.filter(g => g.items.length > 1)];
  });

  unread = computed(() => this.realtime.unread());

  unreadIn(group: NavGroup): number {
    return group.items.some(i => i.key === 'inbox') ? this.unread() : 0;
  }

  count(n: number): string {
    return n > 99 ? '99+' : String(n);
  }

  /** Avisos que quedan fuera de la barra inferior: los recoge el botón "Más". */
  hiddenBadge = computed(() => this.navGroups().slice(4).reduce((total, g) => total + this.unreadIn(g), 0));

  /** Título de la pantalla actual para la cabecera móvil. */
  currentTitle = computed(() => this.active()?.label ?? 'Maya CRM');

  openSearch() {
    this.moreOpen.set(false);
    this.searchOpen.set(true);
  }

  @HostListener('document:keydown', ['$event'])
  onShortcut(e: KeyboardEvent) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'k') return;
    e.preventDefault();
    // Con otro diálogo abierto no se apila: podría haber algo a medio escribir.
    if (this.searchOpen()) this.searchOpen.set(false);
    else if (!this.document.querySelector('[aria-modal="true"]')) this.openSearch();
  }

  dismissNotice() {
    closeNavNotice(localStorage);
    this.notice.set(false);
  }

  /** Con `<base href>` un ancla recargaría la raíz: se mueve el foco a mano. */
  skipToContent(e: Event) {
    e.preventDefault();
    this.main().nativeElement.focus();
  }

  onScroll(event: Event) {
    this.scrolled.set((event.target as HTMLElement).scrollTop > 24);
  }

  initials() {
    const u = this.user();
    if (!u) return '?';
    const src = u.name || u.email;
    return src.substring(0, 2).toUpperCase();
  }

  async logout() {
    // Lo mismo que protege al recargar: quien tenga cambios sin guardar cancela el aviso.
    const unsaved = !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    if (unsaved && !(await this.confirm.confirm({
      title: 'Cambios sin guardar', message: 'Si cierras sesión ahora se pierde lo que cambiaste.',
      confirmText: 'Salir sin guardar', cancelText: 'Seguir editando', danger: true,
    }))) return;
    this.realtime.disconnect();
    // Antes de soltar el token: la baja del dispositivo va autenticada, y sin
    // ella quien sale seguiría recibiendo los avisos de la empresa en su móvil.
    // Se dan de baja los dos canales; el que no aplique al dispositivo no hace
    // nada.
    void Promise.allSettled([this.push.detach(), this.nativePush.disable()]).finally(() => {
      this.auth.logout();
      void this.router.navigate(['/login']);
    });
  }
}
