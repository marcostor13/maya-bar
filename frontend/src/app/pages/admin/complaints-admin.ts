import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, BookOpenText } from 'lucide-angular';
import { environment } from '../../../environments/environment';
import { ConfirmService } from '../../shared/confirm';
import { FormPageComponent } from '../../shared/form-page';
import { ToastService } from '../../shared/toast';
import { ComplaintSheetComponent, type ComplaintSheetView } from '../legal/complaint-sheet';

export interface AdminComplaint extends ComplaintSheetView {
  id: string;
  status: 'open' | 'answered';
  dueAt: string;
  answeredBy?: string;
  copySentAt?: string;
}

const DAY = 86_400_000;

/** Superadmin: Libro de Reclamaciones de Maya CRM (HU136). */
@Component({
  selector: 'app-admin-complaints',
  standalone: true,
  imports: [DatePipe, FormsModule, LucideAngularModule, FormPageComponent, ComplaintSheetComponent],
  template: `
    <div class="page animate-fade-in">
      <h1>Libro de Reclamaciones</h1>
      <p class="subtitle">La ley da 15 días hábiles para responder por escrito. La respuesta sale al correo del consumidor.</p>

      <div class="pills" role="radiogroup" aria-label="Estado">
        @for (o of filters; track o.id) {
          <button type="button" class="pill" role="radio" [attr.aria-checked]="filter() === o.id" [class.active]="filter() === o.id" (click)="filter.set(o.id)">{{ o.label }}</button>
        }
      </div>

      @if (loading()) {
        <p class="muted">Cargando…</p>
      } @else if (failed()) {
        <div class="card empty"><p>No se pudieron cargar las hojas.</p><button type="button" class="btn btn-secondary btn-sm" (click)="load()">Reintentar</button></div>
      } @else if (!visible().length) {
        <div class="card empty"><lucide-icon [img]="BookOpenText" [size]="32" aria-hidden="true" /><p>No hay hojas {{ filter() === 'open' ? 'por responder' : 'registradas' }}.</p></div>
      } @else {
        <div class="table-card table-cards card">
          <table>
            <thead><tr><th>Hoja</th><th>Consumidor</th><th>Tipo</th><th>Recibida</th><th>Vence</th><th></th></tr></thead>
            <tbody>
              @for (r of visible(); track r.id) {
                <tr [attr.data-hoja]="r.code">
                  <td><strong>{{ r.code }}</strong></td>
                  <td data-label="Consumidor">{{ r.consumer.name }}</td>
                  <td data-label="Tipo">{{ r.type === 'queja' ? 'Queja' : 'Reclamo' }}</td>
                  <td data-label="Recibida">{{ r.createdAt | date: 'd MMM y' }}</td>
                  <td data-label="Vence"><span class="badge" [class]="'badge badge-' + due(r).tone">{{ due(r).label }}</span></td>
                  <td><button type="button" class="btn btn-secondary btn-sm" (click)="openSheet(r)">{{ r.status === 'open' ? 'Responder' : 'Ver' }}</button></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>

    @if (selected(); as s) {
      <app-form-page [title]="'Hoja ' + s.code" [subtitle]="due(s).label" backLabel="Libro de Reclamaciones" [urlKey]="s.id" [dirty]="!!response.trim()" (closed)="close()">
        <ng-container formActions>
          @if (s.status === 'open') {
            <button type="button" class="btn btn-primary" [disabled]="busy() || !response.trim()" (click)="respond(s)">{{ busy() ? 'Enviando…' : 'Enviar respuesta' }}</button>
          }
        </ng-container>
        <div class="detail">
          <app-complaint-sheet [sheet]="s" />
          <div>
            @if (!s.copySentAt) {
              <div class="card warn">
                <p>El consumidor no recibió la copia automática de su hoja.</p>
                <button type="button" class="btn btn-secondary btn-sm" [disabled]="busy()" (click)="resend(s)">Reenviar copia</button>
              </div>
            }
            @if (s.status === 'open') {
              <label class="answer" for="cmp-response">Respuesta al consumidor</label>
              <textarea id="cmp-response" class="textarea" rows="12" maxlength="6000" [(ngModel)]="response" placeholder="Explica qué revisaste y qué harás para resolverlo."></textarea>
            } @else {
              <p class="muted">Respondida por {{ s.answeredBy }}.</p>
            }
          </div>
        </div>
      </app-form-page>
    }
  `,
  styles: [`
    .page { padding: 32px 40px; width: 100%; box-sizing: border-box; }
    h1 { margin: 0 0 4px; font-size: 26px; }
    .subtitle { color: var(--color-text-muted); font-size: 14px; margin: 0 0 24px; }
    .pills { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 20px; }
    .muted { color: var(--color-text-muted); margin: 0; }
    .empty { padding: 40px; display: grid; justify-items: center; gap: 12px; color: var(--color-text-muted); }
    .empty p { margin: 0; }
    .detail { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: 32px; align-items: start; }
    .answer { display: block; font-size: 14px; font-weight: 600; margin-bottom: 8px; }
    .warn { margin-bottom: 20px; }
    .warn p { margin: 0 0 12px; font-size: 14px; }
    @media (max-width: 960px) { .detail { grid-template-columns: 1fr; } }
    @media (max-width: 640px) { .page { padding: 20px 16px; } }
  `],
})
export class AdminComplaintsComponent implements OnInit {
  private http = inject(HttpClient);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  private api = `${environment.apiUrl}/admin/complaints`;

  readonly BookOpenText = BookOpenText;
  readonly filters = [
    { id: 'open', label: 'Por responder' },
    { id: 'answered', label: 'Respondidas' },
    { id: '', label: 'Todas' },
  ] as const;

  readonly rows = signal<AdminComplaint[]>([]);
  readonly loading = signal(true);
  readonly failed = signal(false);
  readonly busy = signal(false);
  readonly filter = signal<'' | AdminComplaint['status']>('open');
  readonly selected = signal<AdminComplaint | null>(null);
  response = '';

  /** Por responder: primero la que vence antes. */
  readonly visible = computed(() => {
    const f = this.filter();
    const list = this.rows().filter((r) => !f || r.status === f);
    return f === 'open' ? [...list].sort((a, b) => a.dueAt.localeCompare(b.dueAt)) : list;
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.failed.set(false);
    this.http.get<AdminComplaint[]>(this.api).subscribe({
      next: (r) => {
        this.rows.set(r);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.failed.set(true);
        this.toast.error(err.error?.message || 'No se pudieron cargar las hojas');
      },
    });
  }

  due(r: AdminComplaint, now = Date.now()): { label: string; tone: string } {
    if (r.status === 'answered') return { label: 'Respondida', tone: 'success' };
    const days = Math.floor((new Date(r.dueAt).getTime() - now) / DAY);
    if (days < 0) return { label: 'Vencida', tone: 'danger' };
    if (days === 0) return { label: 'Vence hoy', tone: 'danger' };
    return { label: `Vence en ${days} día${days === 1 ? '' : 's'}`, tone: days <= 5 ? 'warning' : 'neutral' };
  }

  openSheet(r: AdminComplaint): void {
    this.response = '';
    this.selected.set(r);
  }

  close(): void {
    this.response = '';
    this.selected.set(null);
  }

  async respond(s: AdminComplaint): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Enviar respuesta',
      message: `Se enviará a ${s.consumer.email} y la hoja quedará como respondida. No se puede editar después.`,
      confirmText: 'Enviar',
    });
    if (!ok) return;
    this.run(`${this.api}/${s.id}/respond`, { response: this.response }, 'Respuesta enviada', () => this.close());
  }

  resend(s: AdminComplaint): void {
    this.run(`${this.api}/${s.id}/resend`, {}, 'Copia enviada', (r) => this.selected.set(r));
  }

  private run(url: string, body: object, done: string, then: (r: AdminComplaint) => void): void {
    this.busy.set(true);
    this.http.post<AdminComplaint>(url, body).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.rows.update((rows) => rows.map((x) => (x.id === r.id ? r : x)));
        this.toast.success(done);
        then(r);
      },
      error: (err) => {
        this.busy.set(false);
        this.toast.error(err.error?.message || 'No se pudo enviar el correo');
      },
    });
  }
}
