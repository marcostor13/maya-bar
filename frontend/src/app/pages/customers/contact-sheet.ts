import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, input, output } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ExternalLink, LucideAngularModule, Mail, MessagesSquare, Phone } from 'lucide-angular';
import { catchError, distinctUntilChanged, map, of, startWith, switchMap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PermissionsService } from '../../auth/permissions.service';
import type { OwnerRef } from '../../core/api/contact-care-api.service';
import { CallsService } from '../../shared/calls/calls.service';
import { ContactCareComponent } from './contact-care';
import { customEntries, formatDate, initials, sourceMeta, type Customer, type FormMini } from './customers-model';
import { StoreOrdersComponent } from './store-orders';

/** Ficha de un cliente: cómo contactarlo, quién lo atiende y todo lo que se sabe de él. */
@Component({
  selector: 'app-contact-sheet',
  standalone: true,
  imports: [RouterLink, LucideAngularModule, ContactCareComponent, StoreOrdersComponent],
  template: `
    @let c = customer();
    <div class="identity">
      <div class="avatar" aria-hidden="true">{{ initials(c.name) }}</div>
      <div class="reach">
        @if (c.phone) { <a [href]="'tel:' + c.phone">{{ c.phone }}</a> }
        @if (c.email) { <a [href]="'mailto:' + c.email">{{ c.email }}</a> }
        @if (!c.phone && !c.email) { <span class="muted">Sin teléfono ni correo</span> }
      </div>
    </div>

    <div class="quick">
      @if (chatId(); as id) {
        <a class="btn btn-primary btn-sm" routerLink="/inbox" [queryParams]="{ c: id }">
          <lucide-icon [img]="MessagesSquare" [size]="15"></lucide-icon> Abrir chat
        </a>
      }
      @if (c.phone && calls.available()) {
        <button type="button" class="btn btn-secondary btn-sm" (click)="call()"><lucide-icon [img]="Phone" [size]="15"></lucide-icon> Llamar</button>
      }
      @if (c.email) {
        <a class="btn btn-secondary btn-sm" [href]="'mailto:' + c.email"><lucide-icon [img]="Mail" [size]="15"></lucide-icon> Correo</a>
      }
    </div>

    <div class="grid">
      @if (c.tags.length) {
        <section>
          <h2>Etiquetas</h2>
          <div class="tags">@for (tag of c.tags; track tag) { <span class="badge badge-info">{{ tag }}</span> }</div>
        </section>
      }
      @if (c.notes) {
        <section><h2>Notas</h2><p class="notes">{{ c.notes }}</p></section>
      }
      <section>
        <h2>Atención</h2>
        <app-contact-care [customerId]="c._id" [ownerRef]="c.ownerId" (ownerChanged)="ownerChanged.emit($event)" />
      </section>

      <app-store-orders [customerId]="c._id" />

      <section>
        <h2>Datos</h2>
        <dl>
          <div><dt>Origen</dt><dd>{{ sourceMeta(c.source).label }}{{ c.sourceLabel ? ' · ' + c.sourceLabel : '' }}</dd></div>
          @if (c.sourceUrl) {
            <div><dt>Página</dt><dd><a [href]="c.sourceUrl" target="_blank" rel="noopener">{{ c.sourceUrl }} <lucide-icon [img]="ExternalLink" [size]="12"></lucide-icon></a></dd></div>
          }
          <div><dt>Alta</dt><dd>{{ formatDate(c.createdAt) }}</dd></div>
          @if (c.lastVisit) { <div><dt>Última visita</dt><dd>{{ formatDate(c.lastVisit) }}</dd></div> }
          @if (c.totalEvents) { <div><dt>Eventos</dt><dd>{{ c.totalEvents }}</dd></div> }
          @if (c.totalReservations) { <div><dt>Reservas</dt><dd>{{ c.totalReservations }}</dd></div> }
          @for (e of extra(); track e.key) { <div><dt>{{ e.key }}</dt><dd>{{ e.value }}</dd></div> }
        </dl>
      </section>

      @if (forms().length) {
        <section>
          <h2>Formularios</h2>
          <div class="tags">
            @for (f of forms(); track f._id) {
              <button type="button" class="badge badge-warning chip" (click)="formSelected.emit(f._id)" [attr.aria-label]="'Ver los clientes de ' + f.name">{{ f.name }}</button>
            }
          </div>
        </section>
      }
    </div>
  `,
  styles: [`
    :host { display: block; }
    .identity { display: flex; align-items: center; gap: 14px; min-width: 0; }
    .avatar { width: 52px; height: 52px; flex-shrink: 0; border-radius: 50%; background: var(--color-brand-light); color: var(--color-brand-text);
      display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 700; }
    .reach { display: flex; flex-direction: column; gap: 2px; min-width: 0; font-size: 14px; }
    .reach a { padding: 4px 0; color: var(--color-text-main); font-weight: 600; text-decoration: none; overflow-wrap: anywhere; }
    .reach a:hover { text-decoration: underline; }
    .quick { display: flex; flex-wrap: wrap; gap: 8px; margin: 16px 0 24px; }
    .quick .btn { min-height: 38px; }
    .grid { display: grid; grid-template-columns: repeat(var(--form-cols, 2), minmax(0, 1fr)); gap: 24px 32px; align-items: start; }
    h2 { margin: 0 0 10px; font-size: 14px; font-weight: 700; }
    .tags { display: flex; flex-wrap: wrap; gap: 6px; }
    .chip { border: 0; cursor: pointer; }
    .notes { margin: 0; padding: 12px 14px; font-size: 14px; line-height: 1.55; white-space: pre-wrap; background: var(--color-white); border: 1px solid var(--color-border); border-radius: var(--radius-sm); }
    dl { margin: 0; }
    dl div { display: grid; grid-template-columns: 120px minmax(0, 1fr); gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--color-border); font-size: 14px; }
    dl div:last-child { border-bottom: 0; }
    dt { color: var(--color-text-muted); overflow-wrap: anywhere; }
    dd { margin: 0; overflow-wrap: anywhere; white-space: pre-wrap; }
    dd a { color: var(--color-brand-text); }
    .muted { color: var(--color-text-muted); }
    @media (max-width: 768px) { .grid { grid-template-columns: minmax(0, 1fr); } .quick .btn { flex: 1; min-height: 44px; } }
  `],
})
export class ContactSheetComponent {
  private http = inject(HttpClient);
  private permissions = inject(PermissionsService);
  readonly calls = inject(CallsService);

  customer = input.required<Customer>();
  forms = input<FormMini[]>([]);
  ownerChanged = output<OwnerRef | null>();
  formSelected = output<string>();

  readonly initials = initials;
  readonly sourceMeta = sourceMeta;
  readonly formatDate = formatDate;
  readonly MessagesSquare = MessagesSquare;
  readonly Phone = Phone;
  readonly Mail = Mail;
  readonly ExternalLink = ExternalLink;

  extra = computed(() => customEntries(this.customer()));

  /** Su conversación más reciente, si tiene y se pueden ver los chats. */
  chatId = toSignal(
    toObservable(this.customer).pipe(
      map(c => c._id),
      distinctUntilChanged(),
      switchMap(customerId => {
        if (!this.permissions.can('inbox')) return of(null);
        return this.http.get<{ _id: string }[]>(`${environment.apiUrl}/conversations`, { params: { customerId } }).pipe(
          map(list => list[0]?._id ?? null),
          catchError(() => of(null)),
          startWith(null),
        );
      }),
      takeUntilDestroyed(),
    ),
    { initialValue: null },
  );

  call() {
    const c = this.customer();
    this.calls.open({ contact: c.phone ?? '', contactName: c.name });
  }
}
