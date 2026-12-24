import { Component, computed, input } from '@angular/core';

/** Hoja tal como la devuelve la API (`backend/src/complaints`). */
export interface ComplaintSheetView {
  code: string;
  type: 'reclamo' | 'queja';
  provider: { legalName: string; ruc: string; address: string; code: string };
  consumer: {
    name: string; docType: string; docNumber: string; address: string; email: string; phone?: string;
    guardian?: { name: string; address: string; phone: string; email: string };
  };
  good: { type: 'producto' | 'servicio'; description: string; amount?: number; currency?: 'PEN' | 'USD' };
  detail: string;
  request?: string;
  createdAt: string;
  response?: string;
  answeredAt?: string;
}

export const limaDateTime = (iso: string) =>
  new Intl.DateTimeFormat('es-PE', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Lima' }).format(new Date(iso));

/** Hoja de Reclamación con el orden del Anexo I (HU136): se ve en pantalla y se imprime. */
@Component({
  selector: 'app-complaint-sheet',
  standalone: true,
  template: `
    @let s = sheet();
    <article class="hoja" [attr.aria-label]="'Hoja de Reclamación ' + s.code">
      <header>
        <div><strong>LIBRO DE RECLAMACIONES</strong><span>{{ date(s.createdAt) }}</span></div>
        <div class="num"><strong>HOJA DE RECLAMACIÓN</strong><span>N.º {{ s.code }}</span></div>
      </header>
      <p class="prov">
        <strong>{{ s.provider.legalName }}</strong>@if (s.provider.ruc) { · RUC {{ s.provider.ruc }} }<br />
        {{ s.provider.address }} · Código de identificación: {{ s.provider.code }}
      </p>

      <h3>1. Identificación del consumidor reclamante</h3>
      <dl>
        <div><dt>Nombre</dt><dd>{{ s.consumer.name }}</dd></div>
        <div><dt>{{ s.consumer.docType }}</dt><dd>{{ s.consumer.docNumber }}</dd></div>
        <div class="wide"><dt>Domicilio</dt><dd>{{ s.consumer.address }}</dd></div>
        <div><dt>Teléfono</dt><dd>{{ s.consumer.phone || '—' }}</dd></div>
        <div><dt>Correo</dt><dd>{{ s.consumer.email }}</dd></div>
        @if (s.consumer.guardian; as g) {
          <div class="wide"><dt>Padre, madre o representante</dt><dd>{{ g.name }} · {{ g.address }} · {{ g.phone }} · {{ g.email }}</dd></div>
        }
      </dl>

      <h3>2. Identificación del bien contratado</h3>
      <dl>
        <div><dt>Tipo</dt><dd>{{ s.good.type === 'producto' ? 'Producto' : 'Servicio' }}</dd></div>
        <div><dt>Monto reclamado</dt><dd>{{ amount() }}</dd></div>
        <div class="wide"><dt>Descripción</dt><dd>{{ s.good.description }}</dd></div>
      </dl>

      <h3>3. Detalle de la reclamación y pedido del consumidor</h3>
      <dl>
        <div class="wide"><dt>Tipo</dt><dd><strong>{{ s.type === 'queja' ? 'Queja' : 'Reclamo' }}</strong></dd></div>
        <div class="wide"><dt>Detalle</dt><dd class="pre">{{ s.detail }}</dd></div>
        <div class="wide"><dt>Pedido</dt><dd class="pre">{{ s.request || '—' }}</dd></div>
      </dl>

      <h3>4. Observaciones y acciones adoptadas por el proveedor</h3>
      <dl>
        <div class="wide"><dt>Fecha de comunicación de la respuesta</dt><dd>{{ s.answeredAt ? date(s.answeredAt) : 'Pendiente' }}</dd></div>
        @if (s.response) { <div class="wide"><dt>Respuesta</dt><dd class="pre">{{ s.response }}</dd></div> }
      </dl>

      <footer>
        <p>La formulación del reclamo no impide acudir a otras vías de solución de controversias ni es requisito previo para interponer una denuncia ante el INDECOPI.</p>
        <p>El proveedor debe dar respuesta al reclamo en un plazo no mayor a quince (15) días hábiles, improrrogables.</p>
      </footer>
    </article>
  `,
  styles: [
    `
      .hoja { background: var(--color-white); border: 1px solid var(--color-border); border-radius: var(--radius-sm); overflow: hidden; font-size: 14px; color: var(--color-text-main); }
      header { display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; padding: 18px 24px; background: var(--color-bg-light); border-bottom: 1px solid var(--color-border); }
      header div { display: grid; gap: 2px; }
      header strong { font-family: var(--font-heading); font-size: 14px; }
      header span { color: var(--color-text-muted); font-size: 13px; }
      .num { text-align: right; }
      .num span { color: var(--color-text-main); font-weight: 600; }
      .prov { margin: 0; padding: 14px 24px; line-height: 1.6; }
      h3 { margin: 0; padding: 10px 24px; font-size: 13.5px; background: var(--color-bg-light); border-block: 1px solid var(--color-border); }
      dl { margin: 0; padding: 14px 24px; display: grid; grid-template-columns: 1fr 1fr; gap: 12px 24px; }
      .wide { grid-column: 1 / -1; }
      dt { font-size: 12px; color: var(--color-text-muted); }
      dd { margin: 2px 0 0; line-height: 1.5; overflow-wrap: anywhere; }
      .pre { white-space: pre-line; }
      footer { padding: 14px 24px; border-top: 1px solid var(--color-border); font-size: 12px; color: var(--color-text-muted); }
      footer p { margin: 0 0 4px; line-height: 1.5; }
      @media (max-width: 520px) { dl { grid-template-columns: 1fr; } .num { text-align: left; } header, .prov, h3, dl, footer { padding-left: 16px; padding-right: 16px; } }
      @media print { .hoja { border-radius: 0; font-size: 12px; } dl, h3, .prov, header, footer { padding-top: 8px; padding-bottom: 8px; } dl > div { break-inside: avoid; } }
    `,
  ],
})
export class ComplaintSheetComponent {
  readonly sheet = input.required<ComplaintSheetView>();
  readonly date = limaDateTime;
  readonly amount = computed(() => {
    const g = this.sheet().good;
    return g.amount == null ? '—' : `${g.currency === 'USD' ? 'US$' : 'S/'} ${g.amount.toFixed(2)}`;
  });
}
