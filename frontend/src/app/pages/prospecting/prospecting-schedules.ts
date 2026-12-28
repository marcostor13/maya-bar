import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';
import {
  LucideAngularModule, CalendarClock, Plus, Play, Pause, Pencil, Trash2, AlertTriangle, MapPin,
  Building2, Repeat, Coins, ArrowRight,
} from 'lucide-angular';
import { ToastService } from '../../shared/toast';
import { ConfirmService } from '../../shared/confirm';
import { ProspectingApiService } from '../../core/api/prospecting-api.service';
import {
  ProspectSchedule, channelLabel, everyLabel, formatUsd,
} from '../../shared/models/prospecting.model';

type ApiError = { error?: { message?: string | string[] } };
const message = (err: ApiError, fallback: string) => {
  const m = err.error?.message;
  return (Array.isArray(m) ? m[0] : m) || fallback;
};

/** Pestaña "Programadas" de Prospección (HU108): búsquedas que se repiten solas. */
@Component({
  selector: 'app-prospecting-schedules',
  standalone: true,
  imports: [LucideAngularModule],
  template: `
    @if (loading()) {
      <div class="skeleton"></div>
    } @else if (!schedules().length) {
      <div class="empty">
        <span class="empty-icon"><lucide-icon [img]="CalendarClock" [size]="30"></lucide-icon></span>
        <h2 class="empty-title">Deja la prospección corriendo sola</h2>
        <p class="empty-text">Programa una búsqueda para que se repita cada X horas, días o semanas. Cada ejecución trae empresas nuevas —para mailing, WhatsApp, Instagram o contacto directo— y te muestra cuánto costó.</p>
        @if (canManage) {
          <button class="btn btn-primary btn-lg" (click)="create.emit()"><lucide-icon [img]="Plus" [size]="18"></lucide-icon> Programar búsqueda</button>
        } @else {
          <p class="empty-text">Pídele a un administrador o gerente que la programe.</p>
        }
      </div>
    } @else {
      <div class="grid">
        @for (s of schedules(); track s._id) {
          <article class="card">
            <div class="card-top">
              <span [class]="'badge ' + (s.active ? 'badge-success' : 'badge-neutral')">{{ s.active ? 'Activa' : 'Pausada' }}</span>
              <span class="every"><lucide-icon [img]="Repeat" [size]="13"></lucide-icon> {{ every(s) }}</span>
            </div>
            <h3 class="card-title">{{ s.name }}</h3>
            <p class="card-text">
              <lucide-icon [img]="MapPin" [size]="13"></lucide-icon>
              {{ s.location || s.geo?.label || 'Sin zona' }}{{ s.geo ? ' · ' + s.geo.radiusKm + ' km' : '' }}
            </p>
            <div class="chips">
              @for (c of s.channels; track c) { <span class="chip">{{ channel(c) }}</span> } @empty { <span class="chip">Todos los canales</span> }
            </div>

            @if (s.lastError) {
              <div class="alert" role="status"><lucide-icon [img]="AlertTriangle" [size]="14"></lucide-icon> <span>{{ s.lastError }}</span></div>
            }

            <div class="stats">
              <span><lucide-icon [img]="Repeat" [size]="14"></lucide-icon> {{ s.runs }} {{ s.runs === 1 ? 'ejecución' : 'ejecuciones' }}</span>
              <span><lucide-icon [img]="Building2" [size]="14"></lucide-icon> {{ s.totalFound }} empresas</span>
              <span title="Costo estimado acumulado"><lucide-icon [img]="Coins" [size]="14"></lucide-icon> {{ usd(s.totalCostUsd) }}{{ s.maxCostUsd ? ' de ' + usd(s.maxCostUsd) : '' }}</span>
            </div>
            <p class="next">{{ s.active ? 'Próxima: ' + date(s.nextRunAt) : 'No se ejecutará hasta que la reanudes' }}</p>

            <div class="actions">
              @if (canManage) {
              <button class="btn btn-sm btn-secondary" (click)="run(s)" [disabled]="busy() === s._id"><lucide-icon [img]="Play" [size]="14"></lucide-icon> Ejecutar ahora</button>
              <button class="btn btn-sm btn-ghost" (click)="toggle(s)" [disabled]="busy() === s._id">
                <lucide-icon [img]="s.active ? Pause : Play" [size]="14"></lucide-icon> {{ s.active ? 'Pausar' : 'Reanudar' }}
              </button>
              <button class="btn btn-sm btn-ghost btn-icon" (click)="edit.emit(s)" [attr.aria-label]="'Editar ' + s.name"><lucide-icon [img]="Pencil" [size]="14"></lucide-icon></button>
              <button class="btn btn-sm btn-ghost btn-icon del" (click)="remove(s)" [attr.aria-label]="'Eliminar ' + s.name"><lucide-icon [img]="Trash2" [size]="14"></lucide-icon></button>
              }
              @if (s.lastSearchId) {
                <button class="btn btn-sm btn-ghost last" (click)="opened.emit(s.lastSearchId)">Última <lucide-icon [img]="ArrowRight" [size]="14"></lucide-icon></button>
              }
            </div>
          </article>
        }
      </div>
    }
  `,
  styles: [`
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 16px; }
    .card { background: var(--color-white); border-radius: var(--radius-lg); padding: 24px; box-shadow: var(--shadow-sm); display: flex; flex-direction: column; min-width: 0; }
    .card-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .every { display: inline-flex; align-items: center; gap: 5px; font-size: 12.5px; font-weight: 600; color: var(--color-text-muted); }
    .card-title { font: 600 18px var(--font-heading); margin: 14px 0 4px; overflow-wrap: anywhere; }
    .card-text { font-size: 13px; color: var(--color-text-muted); margin: 0; display: flex; align-items: flex-start; gap: 5px; overflow-wrap: anywhere; }
    .card-text lucide-icon { flex-shrink: 0; margin-top: 2px; }
    .chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
    .chip { font-size: 12px; font-weight: 600; padding: 4px 10px; border-radius: var(--radius-pill); background: var(--color-brand-light); color: var(--color-brand); }
    .alert { display: flex; gap: 8px; align-items: flex-start; margin-top: 12px; padding: 10px 12px; border-radius: var(--radius-md); background: color-mix(in srgb, var(--color-error) 8%, var(--color-white)); color: var(--color-error-text); font-size: 12.5px; line-height: 1.45; }
    .alert lucide-icon { flex-shrink: 0; margin-top: 2px; }
    .alert span { overflow-wrap: anywhere; min-width: 0; }
    .stats { display: flex; gap: 14px; flex-wrap: wrap; margin-top: 16px; font-size: 13px; color: var(--color-text-muted); }
    .stats span { display: inline-flex; align-items: center; gap: 5px; }
    .next { font-size: 12px; color: var(--color-text-muted); margin: 10px 0 0; }
    .actions { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-top: auto; padding-top: 18px; }
    .del:hover { color: var(--color-error-text) !important; }
    .last { margin-left: auto; color: var(--color-brand); }

    .empty { background: var(--color-white); border-radius: var(--radius-lg); box-shadow: var(--shadow-sm); padding: 48px 32px; text-align: center; display: flex; flex-direction: column; align-items: center; }
    .empty-icon { width: 68px; height: 68px; border-radius: 22px; background: var(--color-brand-light); color: var(--color-brand); display: grid; place-items: center; }
    .empty-title { font: 700 22px var(--font-heading); margin: 20px 0 8px; }
    .empty-text { font-size: 14.5px; color: var(--color-text-muted); max-width: 560px; line-height: 1.6; margin: 0 0 24px; }

    .skeleton { height: 240px; border-radius: var(--radius-lg); background: linear-gradient(90deg, var(--color-bg-app) 25%, var(--color-white) 50%, var(--color-bg-app) 75%); background-size: 200% 100%; animation: shimmer 1.4s infinite; }
    @keyframes shimmer { to { background-position: -200% 0; } }

    @media (max-width: 768px) {
      .grid { grid-template-columns: 1fr; }
      .empty { padding: 32px 20px; }
      .empty .btn { width: 100%; justify-content: center; }
      .last { margin-left: 0; }
    }
  `],
})
export class ProspectingSchedulesComponent implements OnInit {
  private api = inject(ProspectingApiService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);

  readonly CalendarClock = CalendarClock; readonly Plus = Plus; readonly Play = Play; readonly Pause = Pause;
  readonly Pencil = Pencil; readonly Trash2 = Trash2; readonly AlertTriangle = AlertTriangle; readonly MapPin = MapPin;
  readonly Building2 = Building2; readonly Repeat = Repeat; readonly Coins = Coins; readonly ArrowRight = ArrowRight;

  /** Solo gestión ejecuta, pausa, edita o elimina; el resto solo las ve. */
  @Input() canManage = true;
  @Output() create = new EventEmitter<void>();
  @Output() edit = new EventEmitter<ProspectSchedule>();
  /** Abrir la búsqueda de una ejecución. */
  @Output() opened = new EventEmitter<string>();

  schedules = signal<ProspectSchedule[]>([]);
  loading = signal(true);
  /** Programación con una acción en curso, para no repetirla. */
  busy = signal<string | null>(null);

  ngOnInit() { this.load(); }

  load() {
    this.api.schedules().subscribe({
      next: (list) => { this.schedules.set(list); this.loading.set(false); },
      error: (err: ApiError) => {
        this.loading.set(false);
        this.toast.error(message(err, 'No se pudieron cargar las programaciones'));
      },
    });
  }

  run(s: ProspectSchedule) {
    this.busy.set(s._id);
    this.api.runSchedule(s._id).subscribe({
      next: (search) => {
        this.busy.set(null);
        this.toast.success('Búsqueda en marcha');
        this.opened.emit(search._id);
      },
      error: (err: ApiError) => { this.busy.set(null); this.toast.error(message(err, 'No se pudo ejecutar')); },
    });
  }

  toggle(s: ProspectSchedule) {
    this.busy.set(s._id);
    this.api.updateSchedule(s._id, { active: !s.active }).subscribe({
      next: (updated) => {
        this.busy.set(null);
        this.schedules.update(list => list.map(x => (x._id === s._id ? updated : x)));
        this.toast.success(updated.active ? 'Programación reanudada' : 'Programación en pausa');
      },
      error: (err: ApiError) => { this.busy.set(null); this.toast.error(message(err, 'No se pudo cambiar')); },
    });
  }

  async remove(s: ProspectSchedule) {
    const ok = await this.confirm.confirm({
      title: 'Eliminar programación',
      message: `¿Eliminar «${s.name}»? Dejará de buscar. Las búsquedas y prospectos que ya trajo se conservan.`,
      confirmText: 'Eliminar',
      danger: true,
    });
    if (!ok) return;
    this.api.removeSchedule(s._id).subscribe({
      next: () => {
        this.schedules.update(list => list.filter(x => x._id !== s._id));
        this.toast.success('Programación eliminada');
      },
      error: (err: ApiError) => this.toast.error(message(err, 'No se pudo eliminar')),
    });
  }

  every(s: ProspectSchedule) { return everyLabel(s.everyValue, s.everyUnit); }
  channel(key: string) { return channelLabel(key); }
  usd(n?: number | null) { return formatUsd(n); }

  date(iso: string) {
    return new Date(iso).toLocaleString('es-PE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }
}
