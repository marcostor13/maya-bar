import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LucideAngularModule, Mail, MessageSquare, MessageSquareText } from 'lucide-angular';
import { PermissionsService } from '../../auth/permissions.service';

/** Filtro por canal de la página de Plantillas. Cada canal conserva su ruta de siempre. */
@Component({
  selector: 'app-template-channels',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, LucideAngularModule],
  template: `
    @if (channels.length > 1) {
      <nav class="channels" aria-label="Canal de las plantillas">
        @for (c of channels; track c.route) {
          <a [routerLink]="c.route" routerLinkActive="on" ariaCurrentWhenActive="page">
            <lucide-icon [img]="c.icon" [size]="15"></lucide-icon> {{ c.label }}
          </a>
        }
      </nav>
    }
  `,
  styles: [`
    .channels { display: flex; gap: 8px; margin-bottom: 24px; flex-wrap: wrap; }
    a { display: inline-flex; align-items: center; gap: 7px; min-height: 40px; padding: 0 16px; box-sizing: border-box;
      border: 1px solid var(--color-border); border-radius: var(--radius-pill); background: var(--color-white);
      color: var(--color-text-muted); font-size: 13px; font-weight: 600; text-decoration: none; }
    a:hover { border-color: var(--color-brand); color: var(--color-brand); }
    a.on { background: var(--color-brand); border-color: var(--color-brand); color: var(--color-white); }
    @media (max-width: 640px) { .channels { margin-bottom: 18px; } a { padding: 0 13px; } }
  `],
})
export class TemplateChannelsComponent {
  private perms = inject(PermissionsService);
  readonly channels = [
    { route: '/plantillas', module: 'templates', label: 'WhatsApp', icon: MessageSquare },
    { route: '/plantillas-email', module: 'campaigns', label: 'Correo', icon: Mail },
    { route: '/plantillas-texto', module: 'campaigns', label: 'Textos rápidos', icon: MessageSquareText },
  ].filter(c => this.perms.can(c.module));
}
