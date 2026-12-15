import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { LucideAngularModule, Megaphone } from 'lucide-angular';
import { environment } from '../../../environments/environment';

export interface AdResultRow {
  adId: string;
  name: string;
  chats: number;
  qualified: number;
  sales: number;
  amount: number;
  sentToMeta: number;
}

export interface AdsResults {
  days: number;
  rows: AdResultRow[];
  totals: Omit<AdResultRow, 'adId' | 'name'>;
}

/** Resultados por anuncio de Click-to-WhatsApp (HU114). */
@Component({
  selector: 'app-ads-results',
  standalone: true,
  imports: [LucideAngularModule],
  template: `
    <section class="card ads-card" aria-labelledby="ads-title">
      <div class="ads-head">
        <div>
          <h2 id="ads-title"><lucide-icon [img]="Megaphone" [size]="18" aria-hidden="true" /> Resultados por anuncio</h2>
          <p class="muted">Qué pasó con los chats que trajo cada anuncio de WhatsApp.</p>
        </div>
        <div class="ads-period" role="group" aria-label="Periodo">
          @for (d of periods; track d) {
            <button type="button" class="btn btn-sm" [class.btn-primary]="days() === d" [class.btn-ghost]="days() !== d"
              [attr.aria-pressed]="days() === d" (click)="setDays(d)">{{ d }} días</button>
          }
        </div>
      </div>

      @if (loading()) {
        <p class="muted" role="status">Cargando…</p>
      } @else if (error()) {
        <p class="ads-error" role="alert">{{ error() }}</p>
      } @else if (!data()?.rows?.length) {
        <p class="muted ads-empty">Sin chats de anuncios en los últimos {{ days() }} días.</p>
      } @else {
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Anuncio</th>
                <th scope="col" class="num">Chats</th>
                <th scope="col" class="num">Calificados</th>
                <th scope="col" class="num">Ventas</th>
                <th scope="col" class="num">Monto</th>
                <th scope="col" class="num">Enviados a Meta</th>
              </tr>
            </thead>
            <tbody>
              @for (r of data()!.rows; track r.adId) {
                <tr>
                  <th scope="row" class="ad-name" [title]="'Anuncio ' + r.adId">{{ r.name }}</th>
                  <td class="num">{{ r.chats }}</td>
                  <td class="num">{{ r.qualified }}</td>
                  <td class="num">{{ r.sales }}</td>
                  <td class="num">{{ money(r.amount) }}</td>
                  <td class="num">{{ r.sentToMeta }}</td>
                </tr>
              }
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Total</th>
                <td class="num">{{ data()!.totals.chats }}</td>
                <td class="num">{{ data()!.totals.qualified }}</td>
                <td class="num">{{ data()!.totals.sales }}</td>
                <td class="num">{{ money(data()!.totals.amount) }}</td>
                <td class="num">{{ data()!.totals.sentToMeta }}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      }
    </section>
  `,
  styles: [`
    .ads-card { padding: 24px; margin-bottom: 24px; }
    .ads-head { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-start; justify-content: space-between; margin-bottom: 16px; }
    .ads-head h2 { display: flex; align-items: center; gap: 8px; margin: 0; font-family: var(--font-heading); font-size: 18px; color: var(--color-text-main); }
    .ads-head p { margin: 4px 0 0; font-size: 13px; }
    .ads-period { display: flex; gap: 6px; }
    .num { text-align: right; white-space: nowrap; }
    .ad-name { font-weight: 600; text-align: left; max-width: 320px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    tfoot th, tfoot td { font-weight: 700; border-top: 1px solid var(--color-border); }
    .ads-empty { margin: 0; }
    .ads-error { margin: 0; color: var(--color-error); font-size: 13px; }
  `],
})
export class AdsResultsComponent implements OnInit {
  private http = inject(HttpClient);
  readonly Megaphone = Megaphone;
  readonly periods = [7, 30, 90] as const;

  days = signal(30);
  data = signal<AdsResults | null>(null);
  loading = signal(true);
  error = signal('');

  ngOnInit() {
    this.load();
  }

  setDays(d: number) {
    if (d === this.days()) return;
    this.days.set(d);
    this.load();
  }

  load() {
    this.loading.set(true);
    this.error.set('');
    this.http.get<AdsResults>(`${environment.apiUrl}/reports/ads`, { params: { days: String(this.days()) } }).subscribe({
      next: (res) => { this.data.set(res); this.loading.set(false); },
      error: (err: { error?: { message?: string } }) => {
        this.error.set(err.error?.message || 'No se pudieron cargar los resultados por anuncio');
        this.loading.set(false);
      },
    });
  }

  money(n: number): string {
    return new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', maximumFractionDigits: 2 }).format(n || 0);
  }
}
