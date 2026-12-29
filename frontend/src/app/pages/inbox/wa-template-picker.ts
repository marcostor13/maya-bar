import { Component, HostListener, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, FileText, Paperclip, RefreshCw, Send, X } from 'lucide-angular';
import { DialogFocusDirective } from '../../shared/dialog-focus';
import { ToastService } from '../../shared/toast';
import { silentRequest } from '../../shared/loader';
import { newClientId } from '../../shared/outbox';
import { renderTemplate } from './wa-window';
import { environment } from '../../../environments/environment';

const API = environment.apiUrl;

/** Plantilla aprobada que se puede enviar por la cuenta del chat. */
export interface ChatTemplate {
  _id: string;
  name: string;
  language: string;
  category?: string;
  body: string;
  headerType?: string;
  headerText?: string;
  footer?: string;
  variables: number;
  headerVariable: boolean;
  /** La cabecera lleva un archivo que Maya no tiene: hay que adjuntarlo. */
  needsMedia?: boolean;
}

/** Plantilla de la cuenta que no se puede enviar desde el chat, y por qué. */
export interface HiddenTemplate { name: string; language: string; reason: string }

/** Lo que Meta admite en la cabecera de una plantilla. */
const HEADER_FILES: Record<string, { types: string[]; label: string }> = {
  IMAGE: { types: ['image/jpeg', 'image/png'], label: 'una imagen JPG o PNG' },
  VIDEO: { types: ['video/mp4', 'video/3gpp'], label: 'un video MP4 o 3GP' },
  DOCUMENT: { types: ['application/pdf'], label: 'un documento PDF' },
};

const CATEGORY: Record<string, string> = {
  UTILITY: 'Utilidad',
  MARKETING: 'Marketing',
};

/**
 * Enviar una plantilla aprobada de WhatsApp desde el chat (HU27). Es lo único
 * que Meta acepta pasadas 24 h del último mensaje del cliente; cuando este
 * responde, la conversación vuelve a abrirse.
 */
@Component({
  selector: 'app-wa-template-picker',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, DialogFocusDirective],
  template: `
    <div class="overlay tp-overlay" (click)="closed.emit()" role="dialog" aria-modal="true" appDialogFocus (dialogEscape)="onEsc()" aria-labelledby="tp-title">
      <div class="card tp-modal" (click)="$event.stopPropagation()">
        <div class="tp-head">
          <h2 id="tp-title">
            <lucide-icon [img]="FileText" [size]="20" [strokeWidth]="2.3"></lucide-icon>
            Enviar plantilla
          </h2>
          <button type="button" class="btn-icon btn-ghost" (click)="closed.emit()" aria-label="Cerrar">
            <lucide-icon [img]="X" [size]="18" [strokeWidth]="2.4"></lucide-icon>
          </button>
        </div>

        <p class="tp-text">
          WhatsApp solo permite escribir libremente hasta 24 h después del último mensaje del cliente.
          Con una plantilla aprobada puedes volver a contactarle; cuando responda, podrás escribirle normal.
        </p>

        @if (loading()) {
          <p class="tp-empty" role="status">Cargando plantillas…</p>
        } @else if (!templates().length) {
          @if (syncing()) {
            <p class="tp-empty" role="status">Buscando tus plantillas en Meta…</p>
          } @else if (loadError()) {
            <p class="tp-error" role="alert">No se pudieron leer las plantillas: {{ loadError() }}</p>
          } @else if (hidden().length) {
            <p class="tp-empty">Ninguna plantilla de este número se puede enviar ahora.</p>
          } @else {
            <p class="tp-empty">
              El número de este chat no tiene plantillas en Meta. Créalas en
              <strong>Marketing → Plantillas → WhatsApp</strong>, eligiendo este mismo número.
            </p>
          }
        } @else {
          <label class="tp-field">
            <span>Plantilla</span>
            <select class="select" [ngModel]="selectedId()" (ngModelChange)="choose($event)" aria-label="Plantilla">
              <option value="" disabled>Elige una plantilla</option>
              @for (t of templates(); track t._id) {
                <option [value]="t._id">{{ t.name }} · {{ t.language }}{{ categoryLabel(t) }}</option>
              }
            </select>
          </label>

          @if (selected(); as t) {
            @if (t.headerVariable) {
              <label class="tp-field">
                <span>Cabecera</span>
                <input class="input" [(ngModel)]="headerText" maxlength="60" placeholder="Texto de la cabecera" />
              </label>
            }
            @for (v of vars(); track $index) {
              <label class="tp-field">
                <span>Variable {{ '{{' }}{{ $index + 1 }}{{ '}}' }}</span>
                <input class="input" [ngModel]="v" (ngModelChange)="setVar($index, $event)" maxlength="1024" />
              </label>
            }

            @if (t.needsMedia) {
              <div class="tp-field">
                <span>Archivo de la cabecera</span>
                <label class="btn btn-secondary btn-sm tp-file">
                  <lucide-icon [img]="Paperclip" [size]="14" [strokeWidth]="2.4"></lucide-icon>
                  {{ uploading() ? 'Subiendo…' : mediaName() || 'Adjuntar archivo' }}
                  <input type="file" class="sr-only" [accept]="accept(t)" [disabled]="uploading()"
                    aria-label="Archivo de la cabecera" (change)="upload($event)" />
                </label>
                <small class="tp-hint">Esta plantilla se envía con {{ fileLabel(t) }}.</small>
              </div>
            }

            <div class="tp-preview" aria-label="Vista previa">
              @if (t.headerType === 'TEXT' && t.headerText) {
                <strong>{{ headerPreview() }}</strong>
              } @else if (t.headerType) {
                <em>[{{ t.headerType.toLowerCase() }} de la plantilla]</em>
              }
              <span>{{ preview() }}</span>
              @if (t.footer) { <small>{{ t.footer }}</small> }
            </div>
          }
        }

        @if (hidden().length) {
          <details class="tp-hidden" [open]="!templates().length">
            <summary>Plantillas que no se pueden enviar ({{ hidden().length }})</summary>
            <ul>
              @for (h of hidden(); track h.name + h.language) {
                <li><strong>{{ h.name }}</strong> · {{ h.language }}: {{ h.reason }}</li>
              }
            </ul>
          </details>
        }

        @if (!loading()) {
          <button type="button" class="btn btn-ghost btn-sm tp-sync" [disabled]="syncing()" (click)="sync()">
            <lucide-icon [img]="RefreshCw" [size]="14" [strokeWidth]="2.4"></lucide-icon>
            {{ syncing() ? 'Actualizando…' : 'Actualizar desde Meta' }}
          </button>
        }

        <div class="tp-actions">
          <button type="button" class="btn btn-secondary" (click)="closed.emit()">Cancelar</button>
          <button type="button" class="btn btn-primary" [disabled]="!canSend()" (click)="send()">
            <lucide-icon [img]="Send" [size]="16" [strokeWidth]="2.4"></lucide-icon>
            {{ sending() ? 'Enviando…' : 'Enviar' }}
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .tp-overlay {
      position: fixed; inset: 0; z-index: 110;
      background: rgba(15, 23, 42, 0.45); backdrop-filter: blur(3px);
      display: flex; align-items: center; justify-content: center;
    }
    .tp-modal {
      width: calc(100% - 48px); max-width: 480px; max-height: calc(100vh - 48px); max-height: calc(100dvh - 48px); overflow-y: auto;
      box-sizing: border-box; padding: 28px 32px; display: flex; flex-direction: column; gap: 16px;
      animation: fadeInUp var(--transition-spring);
    }
    .tp-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .tp-head h2 {
      margin: 0; display: flex; align-items: center; gap: 8px;
      font-family: var(--font-heading); font-size: 19px;
    }
    .tp-text, .tp-empty { margin: 0; font-size: 14px; line-height: 1.5; color: var(--color-text-muted); }
    .tp-field { display: flex; flex-direction: column; gap: 6px; }
    .tp-field > span { font-size: 12.5px; font-weight: 600; }
    .tp-preview {
      display: flex; flex-direction: column; gap: 6px; padding: 14px 16px;
      border-radius: var(--radius-lg); background: var(--color-bg-light);
      font-size: 14px; line-height: 1.5; white-space: pre-wrap; word-break: break-word;
    }
    .tp-preview small, .tp-preview em { color: var(--color-text-muted); font-size: 12px; }
    .tp-error { margin: 0; font-size: 14px; line-height: 1.5; color: var(--color-error-text); }
    .tp-file, .tp-sync { align-self: flex-start; }
    .tp-hint, .tp-hidden { font-size: 12.5px; line-height: 1.5; color: var(--color-text-muted); }
    .tp-hidden summary { cursor: pointer; font-weight: 600; }
    .tp-hidden ul { margin: 8px 0 0; padding-left: 18px; word-break: break-word; }
    .tp-actions { display: flex; justify-content: flex-end; gap: 10px; flex-wrap: wrap; }
    @media (max-width: 600px) { .tp-modal { padding: 24px 20px; } }
  `],
})
export class WaTemplatePickerComponent implements OnInit {
  private http = inject(HttpClient);
  private toast = inject(ToastService);

  conversationId = input.required<string>();
  /** Se propone como `{{1}}`, que casi siempre es el nombre. */
  contactName = input<string | undefined>();
  closed = output<void>();
  sent = output<unknown>();

  readonly FileText = FileText;
  readonly Paperclip = Paperclip;
  readonly RefreshCw = RefreshCw;
  readonly Send = Send;
  readonly X = X;

  loading = signal(true);
  sending = signal(false);
  templates = signal<ChatTemplate[]>([]);
  hidden = signal<HiddenTemplate[]>([]);
  syncing = signal(false);
  loadError = signal('');
  uploading = signal(false);
  mediaUrl = signal('');
  mediaName = signal('');
  selectedId = signal('');
  vars = signal<string[]>([]);
  headerText = '';

  selected = computed(() => this.templates().find(t => t._id === this.selectedId()) ?? null);
  preview = computed(() => renderTemplate(this.selected()?.body ?? '', this.vars()));
  canSend = computed(() => {
    const t = this.selected();
    return !!t && !this.sending() && !this.uploading() && (!t.needsMedia || !!this.mediaUrl()) && this.vars().every(v => !!v.trim());
  });

  @HostListener('document:keydown.escape')
  onEsc() { this.closed.emit(); }

  ngOnInit() {
    this.http.get<ChatTemplate[]>(`${API}/conversations/${this.conversationId()}/templates`, { context: silentRequest() })
      .subscribe({
        next: list => {
          this.show(list);
          this.loading.set(false);
          // Meta no avisa cuando aprueba una plantilla: sin ninguna, se le pregunta.
          if (!list.length) this.sync();
        },
        error: err => {
          this.loading.set(false);
          this.fail(err);
        },
      });
  }

  /** Vuelve a leer de Meta las plantillas del número de este chat. */
  sync() {
    if (this.syncing()) return;
    this.syncing.set(true);
    this.loadError.set('');
    this.http.post<{ templates: ChatTemplate[]; hidden: HiddenTemplate[] }>(
      `${API}/conversations/${this.conversationId()}/templates/sync`, {}, { context: silentRequest() })
      .subscribe({
        next: r => {
          this.syncing.set(false);
          this.hidden.set(r.hidden);
          this.show(r.templates);
        },
        error: err => {
          this.syncing.set(false);
          this.fail(err);
        },
      });
  }

  private fail(err: { error?: { message?: string } }) {
    const message = err.error?.message || 'inténtalo de nuevo';
    this.loadError.set(message);
    this.toast.error(`No se pudieron cargar las plantillas: ${message}`);
  }

  /** Pinta la lista sin perder lo que ya se estaba rellenando. */
  private show(list: ChatTemplate[]) {
    this.templates.set(list);
    if (this.selected()) return;
    this.choose(list.length === 1 ? list[0]._id : '');
  }

  accept(t: ChatTemplate): string {
    return HEADER_FILES[t.headerType?.toUpperCase() ?? '']?.types.join(',') ?? '';
  }

  fileLabel(t: ChatTemplate): string {
    return HEADER_FILES[t.headerType?.toUpperCase() ?? '']?.label ?? 'un archivo';
  }

  upload(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    const t = this.selected();
    if (!file || !t) return;
    if (!this.accept(t).split(',').includes(file.type)) {
      this.toast.error(`Esta plantilla necesita ${this.fileLabel(t)}`);
      return;
    }
    if (file.type.startsWith('image/') && file.size > 5 * 1024 * 1024) {
      this.toast.error('La imagen no puede pasar de 5 MB');
      return;
    }
    this.uploading.set(true);
    const data = new FormData();
    data.append('file', file, file.name);
    this.http.post<{ url: string }>(`${API}/upload?folder=wa-templates`, data, { context: silentRequest() }).subscribe({
      next: r => {
        this.uploading.set(false);
        // Si cambió de plantilla mientras subía, el archivo ya no es de esta.
        if (this.selectedId() !== t._id) return;
        this.mediaUrl.set(r.url);
        this.mediaName.set(file.name);
      },
      error: err => {
        this.uploading.set(false);
        this.toast.error(err.error?.message || 'No se pudo subir el archivo');
      },
    });
  }

  categoryLabel(t: ChatTemplate): string {
    const c = t.category && CATEGORY[t.category];
    return c ? ` · ${c}` : '';
  }

  choose(id: string) {
    this.selectedId.set(id);
    const t = this.selected();
    const name = this.contactName()?.trim().split(/\s+/)[0] ?? '';
    this.vars.set(Array.from({ length: t?.variables ?? 0 }, (_, i) => (i === 0 ? name : '')));
    this.headerText = '';
    this.mediaUrl.set('');
    this.mediaName.set('');
  }

  setVar(i: number, value: string) {
    this.vars.update(list => list.map((v, j) => (j === i ? value : v)));
  }

  headerPreview(): string {
    return renderTemplate(this.selected()?.headerText ?? '', [this.headerText]);
  }

  send() {
    const t = this.selected();
    if (!t || !this.canSend()) return;
    if (t.headerVariable && !this.headerText.trim()) {
      this.toast.error('Escribe el texto de la cabecera');
      return;
    }
    this.sending.set(true);
    const body = {
      templateId: t._id,
      variables: this.vars().map(v => v.trim()),
      ...(t.headerVariable ? { headerText: this.headerText.trim() } : {}),
      ...(t.needsMedia ? { headerMediaUrl: this.mediaUrl() } : {}),
      clientId: newClientId(),
    };
    this.http.post(`${API}/conversations/${this.conversationId()}/messages/template`, body, { context: silentRequest() })
      .subscribe({
        next: msg => {
          this.sending.set(false);
          this.toast.success('Plantilla enviada');
          this.sent.emit(msg);
        },
        error: err => {
          this.sending.set(false);
          this.toast.error(err.error?.message || 'No se pudo enviar la plantilla');
        },
      });
  }
}
