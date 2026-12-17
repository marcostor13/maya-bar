import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { LucideAngularModule, MessageCircle, Instagram, Facebook, CheckCircle2, AlertTriangle, Plug } from 'lucide-angular';
import { AccountsApiService } from '../../core/api/accounts-api.service';
import type { ChannelKey, ChannelOverview } from '../../shared/models/accounts.model';

interface Row {
  key: ChannelKey;
  name: string;
  icon: typeof Instagram;
  color: string;
  bg: string;
  anchor: string;
  state: 'ok' | 'reconnect' | 'none';
  stateText: string;
  action: string;
  lastActivityAt: string | null;
  count: number;
}

const META: Record<ChannelKey, Pick<Row, 'name' | 'icon' | 'color' | 'bg' | 'anchor'>> = {
  whatsapp: { name: 'WhatsApp', icon: MessageCircle, color: 'var(--color-whatsapp)', bg: 'var(--color-whatsapp-light)', anchor: 'cfg-wa' },
  instagram: { name: 'Instagram', icon: Instagram, color: 'var(--color-instagram)', bg: 'var(--color-instagram-light)', anchor: 'cfg-ig' },
  messenger: { name: 'Messenger', icon: Facebook, color: 'var(--color-messenger)', bg: 'var(--color-messenger-light)', anchor: 'cfg-fb' },
};

/** Tarjeta "Canales" (HU118): estado de cada canal de un vistazo y el siguiente paso. */
@Component({
  selector: 'app-channels-overview',
  standalone: true,
  imports: [LucideAngularModule, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="section-card">
      <h2 class="section-title">Canales</h2>
      <p class="section-desc">Por dónde te escriben tus clientes. El estado se actualiza solo.</p>
      <div class="channels">
        @for (r of rows(); track r.key) {
          <div class="channel">
            <span class="icon" [style.background]="r.bg" [style.color]="r.color"><lucide-icon [img]="r.icon" [size]="20" aria-hidden="true"></lucide-icon></span>
            <div class="info">
              <span class="name">{{ r.name }}@if (r.count > 1) { <span class="count">· {{ r.count }}</span> }</span>
              <span class="badge" [class.badge-success]="r.state === 'ok'" [class.badge-danger]="r.state === 'reconnect'" [class.badge-neutral]="r.state === 'none'">
                <lucide-icon [img]="r.state === 'ok' ? CheckCircle2 : r.state === 'reconnect' ? AlertTriangle : Plug" [size]="12" aria-hidden="true"></lucide-icon>
                {{ r.stateText }}
              </span>
              <span class="last">{{ r.lastActivityAt ? 'Último mensaje: ' + (r.lastActivityAt | date:'d MMM, HH:mm') : (r.state === 'none' ? 'Sin conectar' : 'Aún sin mensajes') }}</span>
            </div>
            <button class="btn btn-sm" [class.btn-primary]="r.state !== 'ok'" [class.btn-secondary]="r.state === 'ok'" (click)="goTo(r.anchor)">{{ r.action }}</button>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .section-card { background: var(--color-white); border: 1px solid var(--color-border); border-radius: var(--radius-lg); padding: 28px 32px; margin-bottom: 24px; }
    .section-title { font-family: var(--font-heading); font-size: 17px; font-weight: 700; margin: 0 0 2px; }
    .section-desc { font-size: 13px; color: var(--color-text-muted); margin: 0 0 18px; }
    .channels { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; }
    .channel { display: flex; align-items: center; gap: 12px; border: 1px solid var(--color-border); border-radius: var(--radius-lg); padding: 14px 16px; }
    .icon { width: 40px; height: 40px; border-radius: var(--radius-lg); display: grid; place-items: center; flex-shrink: 0; }
    .info { flex: 1; display: flex; flex-direction: column; gap: 4px; min-width: 0; align-items: flex-start; }
    .name { font-weight: 700; font-size: 14px; color: var(--color-text-main); }
    .count { font-weight: 500; color: var(--color-text-muted); }
    .badge { display: inline-flex; align-items: center; gap: 4px; }
    .last { font-size: 12px; color: var(--color-text-muted); }
    @media (max-width: 768px) { .section-card { padding: 20px; } }
  `],
})
export class ChannelsOverviewComponent implements OnInit {
  private api = inject(AccountsApiService);

  readonly CheckCircle2 = CheckCircle2;
  readonly AlertTriangle = AlertTriangle;
  readonly Plug = Plug;

  private data = signal<ChannelOverview[]>([]);

  rows = computed<Row[]>(() =>
    (['whatsapp', 'instagram', 'messenger'] as ChannelKey[]).map((key) => {
      const c = this.data().find((d) => d.channel === key);
      const active = (c?.accounts ?? []).filter((a) => a.active);
      const broken = (c?.accounts ?? []).some((a) => a.health === 'needs_reconnect');
      const state: Row['state'] = broken ? 'reconnect' : active.length ? 'ok' : 'none';
      return {
        key, ...META[key], state,
        stateText: state === 'ok' ? 'Funcionando' : state === 'reconnect' ? 'Reconectar' : 'Sin conectar',
        action: state === 'ok' ? 'Gestionar' : state === 'reconnect' ? 'Reconectar' : 'Conectar',
        lastActivityAt: c?.lastActivityAt ?? null,
        count: active.length,
      };
    }),
  );

  ngOnInit() {
    this.api.getChannelsOverview().subscribe({ next: (d) => this.data.set(d), error: () => undefined });
  }

  goTo(anchor: string) {
    document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
