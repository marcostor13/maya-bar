import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { environment } from '../../../environments/environment';
import { ToastService } from '../../shared/toast';
import { ConfirmService } from '../../shared/confirm';

export interface AdminReferral {
  id: string;
  referrer: string; referred: string; couponCode: string; plan?: string;
  status: 'credited' | 'pending'; pendingReason?: string; creditedUntil?: string; createdAt?: string;
}

/** Referidos de todas las empresas (HU132), para el superadmin. */
@Component({
  selector: 'app-referrals-admin',
  standalone: true,
  imports: [DatePipe],
  template: `
    <h2>Referidos</h2>
    <p class="muted">Empresas nuevas que pagaron con el código de un cliente. Los premios por aplicar se suman a mano.</p>
    @if (rows(); as list) {
      @if (list.length) {
        <div class="table-card table-cards card">
          <table>
            <thead><tr><th>Recomendó</th><th>Empresa nueva</th><th>Código</th><th>Fecha</th><th>Premio</th></tr></thead>
            <tbody>
              @for (r of list; track $index) {
                <tr data-referral>
                  <td data-label="Recomendó"><strong>{{ r.referrer }}</strong></td>
                  <td data-label="Empresa nueva">{{ r.referred }}</td>
                  <td data-label="Código">{{ r.couponCode }}</td>
                  <td data-label="Fecha">{{ r.createdAt | date: 'd MMM y' }}</td>
                  <td data-label="Premio">
                    <span class="badge" [class]="r.status === 'credited' ? 'badge-success' : 'badge-warning'">{{ r.status === 'credited' ? 'Acreditado' : 'Por aplicar' }}</span>
                    @if (r.pendingReason) { <div class="muted small">{{ r.pendingReason }}</div> }
                    @if (r.status === 'pending') {
                      <button class="btn btn-secondary btn-sm apply" type="button" [disabled]="applying() === r.id" (click)="apply(r)">Marcar aplicado</button>
                    }
                    @if (r.creditedUntil) { <div class="muted small">hasta {{ r.creditedUntil | date: 'd MMM y' }}</div> }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else {
        <p class="muted">Aún no hay referidos.</p>
      }
    } @else if (failed()) {
      <p class="muted">No se pudieron cargar los referidos.</p>
    } @else {
      <p class="muted">Cargando…</p>
    }
  `,
  styles: [`
    :host { display: block; margin-top: 32px; }
    h2 { font-family: var(--font-heading); font-size: 17px; font-weight: 700; margin: 0 0 4px; }
    .muted { color: var(--color-text-muted); margin: 0 0 12px; }
    .small { font-size: 12px; margin: 0; }
    .apply { margin-top: 8px; }
  `],
})
export class ReferralsAdminComponent implements OnInit {
  private http = inject(HttpClient);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  rows = signal<AdminReferral[] | null>(null);
  failed = signal(false);
  applying = signal('');

  ngOnInit(): void { this.load(); }

  async apply(r: AdminReferral): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Marcar premio como aplicado',
      message: `Confirma que ya compensaste el mes gratis a ${r.referrer}. Esto no cambia su plan ni su cobro.`,
      confirmText: 'Marcar aplicado',
    });
    if (!ok) return;
    this.applying.set(r.id);
    this.http.post(`${environment.apiUrl}/billing/referrals/admin/${r.id}/apply`, {}).subscribe({
      next: () => { this.applying.set(''); this.toast.success('Premio marcado como aplicado'); this.load(); },
      error: (err) => { this.applying.set(''); this.toast.error(err.error?.message || 'No se pudo marcar el premio'); },
    });
  }

  private load(): void {
    this.http.get<AdminReferral[]>(`${environment.apiUrl}/billing/referrals/admin`).subscribe({
      next: (r) => this.rows.set(r),
      error: (err) => {
        this.failed.set(true);
        this.toast.error(err.error?.message || 'No se pudieron cargar los referidos');
      },
    });
  }
}
