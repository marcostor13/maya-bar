import { Component, effect, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { LucideAngularModule, ShoppingBag } from 'lucide-angular';
import { ToastService } from '../../shared/toast';
import { StoreApiService, StoreOrder } from '../../core/api/store-api.service';

const BADGES: Record<string, string> = {
  completed: 'badge-success', processing: 'badge-info', 'on-hold': 'badge-warning', pending: 'badge-warning',
  cancelled: 'badge-neutral', refunded: 'badge-neutral', failed: 'badge-danger',
};

/**
 * Pedidos del contacto en la tienda WooCommerce (HU134). Se consultan al
 * pulsar, no al abrir la ficha: así no se carga la tienda del cliente.
 */
@Component({
  selector: 'app-store-orders',
  standalone: true,
  imports: [LucideAngularModule, DatePipe],
  template: `
    @if (enabled()) {
      <section class="orders">
        <span class="title">Pedidos de la tienda</span>
        @if (orders(); as list) {
          @for (o of list; track o.id) {
            <article class="order">
              <div class="head">
                <strong>N.º {{ o.number }}</strong>
                <span class="badge" [class]="badge(o.status)">{{ o.statusLabel }}</span>
                <span class="total">{{ o.total }}</span>
              </div>
              <span class="sub">{{ o.date | date: 'dd/MM/yyyy HH:mm' }}@if (o.shipping) { · {{ o.shipping }} }</span>
              <ul>
                @for (i of o.items; track $index) { <li>{{ i.quantity }} × {{ i.name }}</li> }
              </ul>
            </article>
          } @empty {
            <p class="sub">No hay pedidos con su teléfono o correo.</p>
          }
        } @else {
          <button type="button" class="btn btn-sm btn-secondary" (click)="load()" [disabled]="loading()">
            <lucide-icon [img]="ShoppingBag" [size]="14"></lucide-icon> {{ loading() ? 'Consultando la tienda…' : 'Ver pedidos' }}
          </button>
        }
      </section>
    }
  `,
  styles: [`
    :host { display: block; }
    .orders { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; }
    .title { font-size: 12px; font-weight: 600; color: var(--color-text-muted); }
    .order { width: 100%; box-sizing: border-box; border: 1px solid var(--color-border); border-radius: var(--radius-lg); padding: 14px 18px; font-size: 13px; }
    .head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .total { margin-left: auto; font-weight: 600; }
    .sub { font-size: 12.5px; color: var(--color-text-muted); margin: 0; }
    ul { margin: 8px 0 0; padding-left: 18px; }
  `],
})
export class StoreOrdersComponent {
  readonly ShoppingBag = ShoppingBag;
  private api = inject(StoreApiService);
  private toast = inject(ToastService);
  customerId = input.required<string>();
  enabled = signal(false);
  orders = signal<StoreOrder[] | null>(null);
  loading = signal(false);

  constructor() {
    this.api.enabled().subscribe(e => this.enabled.set(e.connected));
    // Otro contacto: lo que se veía ya no vale.
    effect(() => {
      this.customerId();
      this.orders.set(null);
      this.loading.set(false);
    });
  }

  badge(status: string) { return `badge ${BADGES[status] ?? 'badge-neutral'}`; }

  load() {
    const id = this.customerId();
    this.loading.set(true);
    this.api.orders(id).subscribe({
      next: list => { if (id === this.customerId()) { this.orders.set(list); this.loading.set(false); } },
      error: err => {
        if (id !== this.customerId()) return;
        this.loading.set(false);
        this.toast.error(err.error?.message || 'No se pudieron consultar los pedidos');
      },
    });
  }
}
