import { Component, ElementRef, HostListener, OnInit, afterNextRender, input, output, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, CircleDollarSign, X } from 'lucide-angular';
import { DialogFocusDirective } from '../../shared/dialog-focus';

export interface SaleDialogResult {
  value: number;
  currency: string;
}

/**
 * Venta cerrada desde el chat (HU110): pide el monto cobrado. Quien lo usa
 * hace la petición; el diálogo solo valida y devuelve el monto.
 */
@Component({
  selector: 'app-sale-dialog',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, DialogFocusDirective],
  template: `
    <div class="overlay sd-overlay" (click)="cancelled.emit()" role="dialog" aria-modal="true" appDialogFocus (dialogEscape)="onEscape()" aria-labelledby="sd-title">
      <div class="card sd-modal" (click)="$event.stopPropagation()">
        <div class="sd-head">
          <h2 id="sd-title">
            <lucide-icon [img]="CircleDollarSign" [size]="20" [strokeWidth]="2.3"></lucide-icon>
            Marcar como venta
          </h2>
          <button type="button" class="btn-icon btn-ghost" (click)="cancelled.emit()" aria-label="Cerrar">
            <lucide-icon [img]="X" [size]="18" [strokeWidth]="2.4"></lucide-icon>
          </button>
        </div>

        <p class="sd-text">
          La oportunidad de {{ name() || 'este cliente' }} queda ganada con el monto cobrado. Si el chat vino de un
          anuncio y tienes activado el envío a Meta Ads, Meta recibe la compra con este monto.
        </p>

        <label class="sd-field" for="sd-value">Monto cobrado</label>
        <div class="sd-row">
          <select class="select sd-currency" [(ngModel)]="currency" aria-label="Moneda">
            <option value="PEN">S/</option>
            <option value="USD">US$</option>
          </select>
          <input #valueInput id="sd-value" class="input" type="number" min="0.01" step="0.01" inputmode="decimal"
            [(ngModel)]="value" placeholder="490" (keydown.enter)="confirm()" />
        </div>

        <div class="sd-actions">
          <button type="button" class="btn btn-secondary" (click)="cancelled.emit()">Cancelar</button>
          <button type="button" class="btn btn-primary" [disabled]="busy() || !valid()" (click)="confirm()">
            Registrar venta
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .sd-overlay {
      position: fixed; inset: 0; z-index: 110;
      background: rgba(15, 23, 42, 0.45); backdrop-filter: blur(3px);
      display: flex; align-items: center; justify-content: center;
    }
    .sd-modal {
      width: calc(100% - 48px); max-width: 480px; box-sizing: border-box;
      padding: 28px 32px; display: flex; flex-direction: column; gap: 14px;
      animation: fadeInUp var(--transition-spring);
    }
    .sd-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .sd-head h2 {
      margin: 0; display: flex; align-items: center; gap: 8px;
      font-family: var(--font-heading); font-size: 19px; color: var(--color-success-text);
    }
    .sd-text { margin: 0; font-size: 14px; line-height: 1.5; color: var(--color-text-muted); }
    .sd-field { font-size: 12.5px; font-weight: 600; }
    .sd-row { display: flex; gap: 8px; }
    .sd-currency { width: 96px; flex-shrink: 0; }
    .sd-row .input { flex: 1; min-width: 0; box-sizing: border-box; }
    .sd-actions { display: flex; justify-content: flex-end; gap: 10px; }
    @media (max-width: 640px) {
      .sd-overlay { align-items: flex-end; }
      .sd-modal {
        width: 100%; max-width: none; padding: 20px 20px calc(20px + var(--safe-bottom));
        border-radius: var(--radius-lg) var(--radius-lg) 0 0;
      }
      .sd-actions .btn { flex: 1; }
      .sd-row .input { font-size: 16px; }
    }
  `],
})
export class SaleDialogComponent implements OnInit {
  readonly CircleDollarSign = CircleDollarSign;
  readonly X = X;

  /** Nombre del contacto, para el texto. */
  name = input<string>('');
  /** Petición en curso: evita registrar dos veces la misma venta. */
  busy = input(false);
  /** Moneda de la oportunidad que se va a ganar; PEN si no hay o no es PEN/USD. */
  initialCurrency = input<string | undefined>(undefined);

  confirmed = output<SaleDialogResult>();
  cancelled = output<void>();

  value: number | null = null;
  currency = 'PEN';

  private valueInput = viewChild<ElementRef<HTMLInputElement>>('valueInput');

  constructor() {
    afterNextRender(() => this.valueInput()?.nativeElement.focus());
  }

  ngOnInit() {
    const c = this.initialCurrency();
    if (c === 'PEN' || c === 'USD') this.currency = c;
  }

  valid(): boolean {
    return Number(this.value) > 0;
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    if (this.busy()) return;
    this.cancelled.emit();
  }

  confirm() {
    if (!this.valid() || this.busy()) return;
    this.confirmed.emit({ value: Number(this.value), currency: this.currency });
  }
}
