import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LucideAngularModule, CheckCircle2, Clock, AlertTriangle, KeyRound } from 'lucide-angular';
import type { ChannelHealth } from './models/accounts.model';

/** Días antes del vencimiento en que se avisa "Vence pronto" (el backend renueva a los 15). */
const SOON_DAYS = 7;

type View = { cls: string; icon: typeof CheckCircle2; text: string };

/**
 * Estado del acceso de una cuenta de Instagram o Messenger (HU116), visible sin
 * pulsar nada: Funcionando · Vence pronto · Reconectar · Sin token.
 */
@Component({
  selector: 'app-channel-health-badge',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="badge {{ view().cls }} health" role="status" [attr.title]="lastError() || null">
      <lucide-icon [img]="view().icon" [size]="12" aria-hidden="true"></lucide-icon>
      {{ view().text }}
    </span>
  `,
  styles: [`
    .health { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
  `],
})
export class ChannelHealthBadgeComponent {
  health = input<ChannelHealth | undefined>();
  hasToken = input<boolean | undefined>();
  tokenExpiresAt = input<string | undefined>();
  lastError = input<string | undefined>();

  view = computed<View>(() => {
    if (this.health() === 'needs_reconnect')
      return { cls: 'badge-danger', icon: AlertTriangle, text: 'Reconectar' };
    if (this.hasToken() === false)
      return { cls: 'badge-neutral', icon: KeyRound, text: 'Sin token' };
    const exp = this.tokenExpiresAt();
    if (exp) {
      const ms = new Date(exp).getTime() - Date.now();
      if (ms <= 0) return { cls: 'badge-danger', icon: AlertTriangle, text: 'Reconectar' };
      if (ms < SOON_DAYS * 86_400_000) return { cls: 'badge-warning', icon: Clock, text: 'Vence pronto' };
    }
    return { cls: 'badge-success', icon: CheckCircle2, text: 'Funcionando' };
  });
}
