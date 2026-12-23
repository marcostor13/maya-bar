import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { LucideAngularModule, Copy, MessageCircle } from 'lucide-angular';
import { environment } from '../../../environments/environment';
import { ToastService } from '../../shared/toast';

export interface ReferralRow {
  company: string; plan?: string; status: 'credited' | 'pending'; createdAt?: string;
}
export interface ReferralProgram {
  /** `false` en la demo y en clientes de agencias con marca blanca. */
  available?: boolean;
  code: string; link: string; discountPct: number; rewardMonths: number; monthsEarned: number;
  referrals: ReferralRow[];
}

/** Programa de referidos (HU132), dentro de Mi plan. */
@Component({
  selector: 'app-referrals-panel',
  standalone: true,
  imports: [DatePipe, LucideAngularModule],
  template: `
    @if (program(); as p) {
      <p class="muted">
        Comparte tu enlace: la empresa nueva obtiene {{ p.discountPct }} % de descuento en el primer pago de su plan
        y tú ganas {{ months(p.rewardMonths) }} gratis cuando paga su plan por primera vez.
      </p>
      <div class="link-row">
        <input class="input" type="text" readonly [value]="p.link" aria-label="Tu enlace de recomendación" (focus)="$any($event.target).select()" />
        <button class="btn btn-primary btn-sm" type="button" (click)="copy(p.link)"><lucide-icon [img]="Copy" [size]="14" /> Copiar enlace</button>
        <a class="btn btn-secondary btn-sm" [href]="shareUrl()" target="_blank" rel="noopener"><lucide-icon [img]="MessageCircle" [size]="14" /> Compartir por WhatsApp</a>
      </div>
      @if (p.referrals.length) {
        <p class="earned">Has ganado <strong>{{ months(p.monthsEarned) }}</strong> gratis.</p>
        <ul class="list">
          @for (r of p.referrals; track $index) {
            <li class="item">
              <div>
                <p class="name">{{ r.company }}</p>
                <p class="muted small">{{ r.createdAt | date: 'd MMM y' }}</p>
              </div>
              <span class="badge" [class]="r.status === 'credited' ? 'badge-success' : 'badge-warning'">{{ r.status === 'credited' ? 'Mes acreditado' : 'Premio por aplicar' }}</span>
            </li>
          }
        </ul>
        @if (hasPending()) { <p class="muted small">Los premios por aplicar los revisa y suma nuestro equipo.</p> }
      } @else {
        <p class="muted small">Todavía no tienes empresas recomendadas.</p>
      }
    } @else if (failed()) {
      <p class="muted">No se pudo cargar tu programa de referidos.</p>
    } @else {
      <p class="muted">Cargando…</p>
    }
  `,
  styles: [`
    .muted { color: var(--color-text-muted); margin: 0; font-size: 14px; }
    .small { font-size: 13px; }
    .link-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin: 16px 0; }
    .link-row .input { flex: 1 1 260px; min-width: 0; }
    .earned { margin: 0 0 12px; font-size: 14px; }
    .list { list-style: none; margin: 0 0 12px; padding: 0; display: grid; gap: 12px; }
    .item { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;
      padding: 14px 16px; border: 1px solid var(--color-border); border-radius: var(--radius-lg); }
    .name { font-weight: 700; margin: 0 0 2px; overflow-wrap: anywhere; }
  `],
})
export class ReferralsPanelComponent implements OnInit {
  private http = inject(HttpClient);
  private toast = inject(ToastService);
  readonly Copy = Copy;
  readonly MessageCircle = MessageCircle;

  /** Esta empresa no tiene programa: «Mi plan» oculta la sección. */
  unavailable = output<void>();
  program = signal<ReferralProgram | null>(null);
  failed = signal(false);
  hasPending = computed(() => !!this.program()?.referrals.some((r) => r.status === 'pending'));
  shareUrl = computed(() => {
    const p = this.program();
    const text = `Uso Maya CRM para vender por WhatsApp. Con este enlace tienes ${p?.discountPct} % de descuento en el primer pago de tu plan: ${p?.link}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  });

  ngOnInit(): void {
    this.http.get<ReferralProgram>(`${environment.apiUrl}/billing/referrals`).subscribe({
      next: (p) => (p.available === false ? this.unavailable.emit() : this.program.set(p)),
      error: (err) => {
        this.failed.set(true);
        this.toast.error(err.error?.message || 'No se pudo cargar tu programa de referidos');
      },
    });
  }

  months(n: number): string { return n === 1 ? '1 mes' : `${n} meses`; }

  async copy(link: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(link);
      this.toast.success('Enlace copiado');
    } catch {
      this.toast.error('No se pudo copiar el enlace');
    }
  }
}
