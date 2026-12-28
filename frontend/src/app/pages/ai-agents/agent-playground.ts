import { HttpClient } from '@angular/common/http';
import { Component, ElementRef, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { LucideAngularModule, MessageSquareOff, Paperclip, Send, Sparkles } from 'lucide-angular';
import { environment } from '../../../environments/environment';
import { RichText } from '../../shared/rich-text';

/** `files` y `silent` son simulación de la prueba, no texto del agente. */
interface TestMessage {
  role: 'user' | 'assistant';
  content: string;
  files?: string[];
  silent?: { reason: string } | null;
  failed?: boolean;
}

/** Chat de prueba de un agente ya guardado: responde con su última versión guardada. */
@Component({
  selector: 'app-agent-playground',
  standalone: true,
  imports: [LucideAngularModule, RichText],
  template: `
    @if (stale()) {
      <div class="stale">
        <span>Tienes cambios sin guardar: la prueba usa la versión guardada.</span>
        <button type="button" class="btn btn-secondary btn-sm" (click)="saveRequested.emit()">Guardar y probar</button>
      </div>
    }
    <div class="chat-scroll" #scroll role="log" aria-label="Conversación de prueba" tabindex="0">
      @if (!chat().length) {
        <div class="chat-empty">
          <lucide-icon [img]="Sparkles" [size]="28" [strokeWidth]="1.5"></lucide-icon>
          <p>{{ greeting() || 'Escribe un mensaje para empezar a probar el agente.' }}</p>
        </div>
      }
      @for (m of chat(); track $index) {
        @if (m.content) {
          <div class="bubble" [class.user]="m.role === 'user'" [class.assistant]="m.role === 'assistant'" [class.failed]="m.failed">
            <app-rich-text [text]="m.content" />
          </div>
        }
        @if (m.silent) {
          <div class="sim-note">
            <lucide-icon [img]="MessageSquareOff" [size]="13" [strokeWidth]="2.5"></lucide-icon>
            No respondería: <strong>{{ m.silent.reason }}</strong>
          </div>
        }
        @for (f of m.files ?? []; track f) {
          <div class="sim-note">
            <lucide-icon [img]="Paperclip" [size]="13" [strokeWidth]="2.5"></lucide-icon>
            Enviaría el archivo <strong>{{ f }}</strong>
          </div>
        }
      }
      @if (sending()) { <div class="bubble assistant typing">Escribiendo…</div> }
    </div>
    <div class="chat-input">
      @if (chat().length) {
        <button type="button" class="btn btn-ghost btn-sm" (click)="chat.set([])">Reiniciar</button>
      }
      <textarea class="input" rows="1" placeholder="Escribe un mensaje…" aria-label="Mensaje de prueba" [value]="draft()"
        (input)="draft.set($any($event.target).value)" (keydown.enter)="$event.preventDefault(); send()"></textarea>
      <button type="button" class="btn btn-primary btn-icon" aria-label="Enviar" [disabled]="sending() || !draft().trim()" (click)="send()">
        <lucide-icon [img]="Send" [size]="18" [strokeWidth]="2.5"></lucide-icon>
      </button>
    </div>
  `,
  styles: [`
    :host { display: flex; flex-direction: column; min-height: 0; flex: 1; }
    .stale { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 12px 18px; font-size: 12px;
      border-bottom: 1px solid var(--color-border); background: var(--color-bg-light); }
    .stale span { flex: 1; min-width: 160px; }
    .chat-scroll { flex: 1; min-height: 0; overflow-y: auto; padding: 20px; display: flex; flex-direction: column; gap: 12px; background: var(--color-bg-app); }
    .chat-empty { margin: auto; text-align: center; color: var(--color-text-muted); display: flex; flex-direction: column; align-items: center; gap: 10px; max-width: 280px; font-size: 14px; }
    .chat-empty lucide-icon { color: var(--color-brand); }
    .bubble { max-width: 85%; padding: 12px 16px; border-radius: 18px; font-size: 14px; line-height: 1.45; white-space: pre-wrap; overflow-wrap: anywhere; }
    .bubble.user { --rich-text-link: inherit; align-self: flex-end; background: var(--color-brand); color: var(--color-white); border-bottom-right-radius: 6px; }
    .bubble.assistant { align-self: flex-start; background: var(--color-white); color: var(--color-text-main); border: 1px solid var(--color-border); border-bottom-left-radius: 6px; }
    .bubble.failed { color: var(--color-error-text); }
    .bubble.typing { color: var(--color-text-muted); font-style: italic; }
    /* Anotación de simulación: se distingue a propósito de una burbuja, para
       que no parezca algo que el agente le dice al cliente. */
    .sim-note { align-self: flex-start; display: flex; align-items: center; gap: 6px; max-width: 90%; font-size: 12px; font-weight: 600;
      color: var(--color-text-muted); background: var(--color-bg-light); border: 1px dashed var(--color-border); border-radius: var(--radius-sm); padding: 7px 12px; }
    .chat-input { display: flex; gap: 8px; padding: 14px 18px; border-top: 1px solid var(--color-border); align-items: center; }
    .chat-input .input { flex: 1; min-width: 0; resize: none; max-height: 120px; }
  `],
})
export class AgentPlaygroundComponent {
  private http = inject(HttpClient);
  readonly Sparkles = Sparkles; readonly MessageSquareOff = MessageSquareOff; readonly Paperclip = Paperclip; readonly Send = Send;

  agentId = input.required<string>();
  greeting = input('');
  /** Hay cambios en el formulario que la prueba aún no usa. */
  stale = input(false);
  saveRequested = output<void>();

  chat = signal<TestMessage[]>([]);
  draft = signal('');
  sending = signal(false);
  private scroll = viewChild<ElementRef<HTMLElement>>('scroll');

  constructor() {
    effect(() => {
      this.agentId();
      untracked(() => { this.chat.set([]); this.draft.set(''); this.sending.set(false); });
    });
    effect(() => {
      this.chat();
      const el = this.scroll()?.nativeElement;
      if (el) setTimeout(() => (el.scrollTop = el.scrollHeight));
    });
  }

  send() {
    const text = this.draft().trim();
    if (!text || this.sending()) return;
    const id = this.agentId();
    this.chat.update(c => [...c, { role: 'user', content: text }]);
    this.draft.set('');
    this.sending.set(true);
    const answer = (m: TestMessage) => {
      if (id !== this.agentId()) return;
      this.chat.update(c => [...c, m]);
      this.sending.set(false);
    };
    this.http.post<{ reply: string; files: string[]; silent?: { reason: string } | null }>(
      `${environment.apiUrl}/ai-agents/${id}/test`,
      // Solo rol y texto. Un silencio viaja como turno vacío: el backend lo usa
      // para no dejar al agente callar dos veces seguidas.
      { messages: this.chat().filter(m => !m.failed).map(m => ({ role: m.role, content: m.content })) },
    ).subscribe({
      next: r => answer({ role: 'assistant', content: r.reply, files: r.files, silent: r.silent }),
      error: (err: { error?: { message?: string } }) =>
        answer({ role: 'assistant', content: err.error?.message || 'No se pudo responder. Inténtalo otra vez.', failed: true }),
    });
  }
}
