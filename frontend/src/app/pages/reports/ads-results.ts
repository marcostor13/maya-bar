import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { LucideAngularModule, Megaphone } from 'lucide-angular';
import { environment } from '../../../environments/environment';

export interface AdResultRow {
  adId: string;
  name: string;
  /** Canales por los que entraron los chats del anuncio (HU121). */
  channels?: string[];
  chats: number;
  qualified: number;
  sales: number;
  amount: number;
  sentToMeta: number;
  /** Pedidos pagados en la tienda conectada, aparte de las ventas del embudo (HU154). */
  storeOrders?: number;
  storeAmounts?: { currency: string; amount: number }[];
}

export interface AdsResults {
  days: number;
  rows: AdResultRow[];
  totals: Omit<AdResultRow, 'adId' | 'name' | 'channels'>;
}

export type AdChannel = '' | 'whatsapp' | 'instagram' | 'messenger';

const CHANNEL_LABEL: Record<string, string> = { whatsapp: 'WhatsApp', instagram: 'Instagram', messenger: 'Messenger' };

/** Resultados por anuncio de WhatsApp, Instagram y Messenger (HU114, HU121). */
@Component({
  selector: 'app-ads-results',
  standalone: true,
  imports: [LucideAngularModule],
  template: `
    <section class="card ads-card" aria-labelledby="ads-title">
      <div class="ads-head">
        <div>
          <h2 id="ads-title"><lucide-icon [img]="Megaphone" [size]="18" aria-hidden="true" /> Resultados por anuncio</h2>
          <p class="muted">Qué pasó con los chats que trajo cada anuncio de WhatsApp, Instagram y Messenger.</p>
        </div>
        <div class="ads-filters">
        <select class="select" aria-label="Canal" [value]="channel()" (change)="setChannel($any($event.target).value)">
          <option value="">Todos los canales</option>
          <option value="whatsapp">WhatsApp</option>
          <option value="instagram">Instagram</option>
          <option value="messenger">Messenger</option>
        </select>
        <div class="ads-period" role="group" aria-label="Periodo">
          @for (d of periods; track d) {
            <button type="button" class="btn btn-sm" [class.btn-primary]="days() === d" [class.btn-ghost]="days() !== d"
              [attr.aria-pressed]="days() === d" (click)="setDays(d)">{{ d }} días</button>
          }
        </div>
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
                @if (hasStore()) {
                  <th scope="col" class="num">Pedidos en tienda</th>
                  <th scope="col" class="num">Monto en tienda</th>
                }
                <th scope="col" class="num">Enviados a Meta</th>
              </tr>
            </thead>
            <tbody>
              @for (r of data()!.rows; track r.adId) {
                <tr>
                  <th scope="row" class="ad-name" [title]="'Anuncio ' + r.adId">
                    <span class="ad-title">{{ r.name }}</span>
                    @for (c of r.channels ?? []; track c) {
                      <span class="ch ch-{{ c }}">{{ label(c) }}</span>
                    }
                  </th>
                  <td class="num">{{ r.chats }}</td>
                  <td class="num">{{ r.qualified }}</td>
                  <td class="num">{{ r.sales }}</td>
                  <td class="num">{{ money(r.amount) }}</td>
                  @if (hasStore()) {
                    <td class="num">{{ r.storeOrders ?? 0 }}</td>
                    <td class="num">{{ amounts(r.storeAmounts) }}</td>
                  }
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
                @if (hasStore()) {
                  <td class="num">{{ data()!.totals.storeOrders ?? 0 }}</td>
                  <td class="num">{{ amounts(data()!.totals.storeAmounts) }}</td>
                }
                <td class="num">{{ data()!.totals.sentToMeta }}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        @if (hasStore()) {
          <p class="muted ads-note">«Ventas» son oportunidades ganadas en tu embudo; «Pedidos en tienda», pedidos pagados en tu WooCommerce desde un enlace del agente. Una misma compra puede estar en las dos columnas: no las sumes.</p>
        }
      }
    </section>
  `,
  styles: [`
    .ads-card { padding: 24px; margin-bottom: 24px; }
    .ads-head { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-start; justify-content: space-between; margin-bottom: 16px; }
    .ads-head h2 { display: flex; align-items: center; gap: 8px; margin: 0; font-family: var(--font-heading); font-size: 18px; color: var(--color-text-main); }
    .ads-head p { margin: 4px 0 0; font-size: 13px; }
    .ads-filters { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
    .ads-filters .select { width: auto; min-width: 180px; }
    .ads-period { display: flex; gap: 6px; }
    .ad-title { display: block; overflow: hidden; text-overflow: ellipsis; }
    .ch { display: inline-block; margin: 4px 4px 0 0; padding: 2px 8px; border-radius: 9999px; font-size: 11px; font-weight: 600; color: var(--color-white); }
    .ch-whatsapp { background: var(--color-whatsapp); }
    .ch-instagram { background: var(--color-instagram); }
    .ch-messenger { background: var(--color-messenger); }
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    th, td { padding: 10px 12px; text-align: left; }
    thead th { font-size: 13px; color: var(--color-text-muted); }
    tbody tr { border-top: 1px solid var(--color-border); }
    th:first-child { padding-left: 0; }
    th.num, td.num { text-align: right; white-space: nowrap; }
    .ad-name { font-weight: 600; text-align: left; max-width: 320px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    tfoot th, tfoot td { font-weight: 700; border-top: 1px solid var(--color-border); }
    .ads-empty { margin: 0; }
    .ads-note { margin: 12px 0 0; font-size: 13px; }
    .ads-error { margin: 0; color: var(--color-error-text); font-size: 13px; }
  `],
})
export class AdsResultsComponent implements OnInit {
  private http = inject(HttpClient);
  readonly Megaphone = Megaphone;
  readonly periods = [7, 30, 90] as const;

  days = signal(30);
  channel = signal<AdChannel>('');
  data = signal<AdsResults | null>(null);
  hasStore = computed(() => !!this.data()?.totals?.storeOrders);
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

  setChannel(c: string) {
    this.channel.set(c as AdChannel);
    this.load();
  }

  label(c: string): string {
    return CHANNEL_LABEL[c] ?? c;
  }

  load() {
    this.loading.set(true);
    this.error.set('');
    this.http.get<AdsResults>(`${environment.apiUrl}/reports/ads`, {
      params: { days: String(this.days()), ...(this.channel() ? { channel: this.channel() } : {}) },
    }).subscribe({
      next: (res) => { this.data.set(res); this.loading.set(false); },
      error: (err: { error?: { message?: string } }) => {
        this.error.set(err.error?.message || 'No se pudieron cargar los resultados por anuncio');
        this.loading.set(false);
      },
    });
  }

  money(n: number, currency = 'PEN'): string {
    return new Intl.NumberFormat('es-PE', { style: 'currency', currency, maximumFractionDigits: 2 }).format(n || 0);
  }

  amounts(list?: { currency: string; amount: number }[]): string {
    return list?.length ? list.map((m) => this.money(m.amount, m.currency)).join(' + ') : this.money(0);
  }
}
