import { Component, ElementRef, computed, effect, inject, input, model, signal, untracked } from '@angular/core';
import {
  LucideAngularModule, ArrowDown, ArrowUp, ChevronDown, ListChecks, Paperclip, Plus, Search, Trash2, TriangleAlert,
} from 'lucide-angular';
import { ConfirmService } from '../../shared/confirm';
import { PromptSection, UNTITLED, fileAliases, joinPrompt, matches, newSection, splitPrompt } from './prompt-sections';

export interface PromptFile { alias: string; name: string }

const OPTIONS_EXAMPLE = '[[OPCIONES: Opción 1 | Opción 2]]';
const SUGGESTIONS = ['Quién es', 'Cómo escribe', 'Precios', 'Horarios', 'Medios de pago', 'Preguntas frecuentes', 'Cuándo pasar con una persona', 'Límites'];

/**
 * Editor de las instrucciones del agente. Las parte por sus títulos para editar
 * una cosa a la vez; el agente sigue recibiendo un solo texto (`value`).
 */
@Component({
  selector: 'app-prompt-editor',
  standalone: true,
  imports: [LucideAngularModule],
  template: `
    <div class="head">
      <div>
        <h2 id="pe-title">Instrucciones del agente</h2>
        <p class="hint" id="pe-hint">Lo que sabe y cómo responde. Escribe como si se lo explicaras a una persona nueva en tu equipo.</p>
      </div>
      <div class="views" role="group" aria-label="Forma de editar">
        <button type="button" [attr.aria-pressed]="view() === 'sections'" (click)="setView('sections')">Por secciones</button>
        <button type="button" [attr.aria-pressed]="view() === 'text'" (click)="setView('text')">Texto completo</button>
      </div>
    </div>

    @if (missing().length) {
      <p class="warn" role="status">
        <lucide-icon [img]="TriangleAlert" [size]="16" [strokeWidth]="2.3"></lucide-icon>
        <span>El agente no podrá enviar {{ missing().length === 1 ? 'este archivo porque no existe' : 'estos archivos porque no existen' }}: <strong>{{ missingText() }}</strong>. {{ missing().length === 1 ? 'Súbelo en «Archivos» o borra su marca.' : 'Súbelos en «Archivos» o borra sus marcas.' }}</span>
      </p>
    }

    @if (view() === 'text') {
      <label class="sr-only" for="pe-full">Texto completo de las instrucciones</label>
      <textarea id="pe-full" class="textarea grow" aria-describedby="pe-hint" [rows]="rows(value(), 18, 40)" [value]="value()"
        (input)="setText($any($event.target).value)"
        placeholder="Define la personalidad, el rol y las reglas del agente…"></textarea>
      <p class="hint">Una línea que empieza con <code>#</code> y un espacio es el título de una sección.</p>
    } @else {
      <div class="tools">
        @if (sections().length > 3) {
          <div class="search">
            <lucide-icon [img]="Search" [size]="16" [strokeWidth]="2.2"></lucide-icon>
            <input class="input" type="search" placeholder="Buscar: precio, horario…" aria-label="Buscar en las instrucciones"
              [value]="query()" (input)="search($any($event.target).value)" />
          </div>
        }
        <button type="button" class="btn btn-sm btn-ghost" (click)="toggleAll()">{{ allOpen() ? 'Cerrar todas' : 'Abrir todas' }}</button>
      </div>
      <p class="sr-only" role="status">{{ announcement() }}</p>
      @if (query().trim()) {
        <p class="hint" role="status">{{ visible().length === 1 ? '1 sección encontrada' : visible().length + ' secciones encontradas' }}</p>
      }

      <ol class="list" aria-labelledby="pe-title">
        @for (s of visible(); track s.id) {
          <li class="item" [class.open]="isOpen(s.id)">
            <h3>
              <button type="button" class="toggle" [id]="'pe-toggle-' + s.id" [attr.aria-expanded]="isOpen(s.id)"
                [attr.aria-controls]="isOpen(s.id) ? 'pe-panel-' + s.id : null" (click)="toggle(s.id)">
                <span class="t-text">
                  <span class="t-title">{{ label(s) }}</span>
                  @if (!isOpen(s.id)) { <span class="t-sum">{{ summary(s) }}</span> }
                </span>
                <lucide-icon class="chev" [img]="ChevronDown" [size]="18" [strokeWidth]="2.3"></lucide-icon>
              </button>
            </h3>
            @if (isOpen(s.id)) {
              <div class="body" role="group" [id]="'pe-panel-' + s.id" [attr.aria-labelledby]="'pe-toggle-' + s.id">
                @if (s.mark) {
                  <label class="lbl" [for]="'pe-name-' + s.id">Título</label>
                  <input class="input" [id]="'pe-name-' + s.id" [value]="s.title" maxlength="120" (input)="patch(s.id, { title: $any($event.target).value })" />
                }
                <label class="lbl" [for]="'pe-body-' + s.id">Instrucciones</label>
                <textarea class="textarea grow" [id]="'pe-body-' + s.id" [rows]="rows(s.body, 4, 24)" [value]="s.body"
                  (input)="patch(s.id, { body: $any($event.target).value })"></textarea>
                @if (names(s); as list) {
                  @if (list.length) {
                    <p class="files"><lucide-icon [img]="Paperclip" [size]="14" [strokeWidth]="2.3"></lucide-icon>
                      <span>Aquí puede enviar: {{ list.join(' · ') }}</span></p>
                  }
                }
                <div class="actions">
                  @if (files().length) {
                    <select class="select insert" aria-label="Insertar un archivo donde está el cursor" (change)="insertFile(s.id, $any($event.target))">
                      <option value="">Insertar archivo…</option>
                      @for (f of files(); track f.alias) { <option [value]="f.alias">{{ f.name }}</option> }
                    </select>
                  }
                  <button type="button" class="btn btn-sm btn-secondary" (click)="insert(s.id, optionsExample)"
                    title="El cliente elige tocando un botón, en los canales que lo permiten">
                    <lucide-icon [img]="ListChecks" [size]="15" [strokeWidth]="2.3"></lucide-icon> Insertar botones
                  </button>
                  @if (s.mark) {
                    <span class="spacer"></span>
                    <button type="button" class="btn-icon btn-ghost" [id]="'pe-up-' + s.id" [attr.aria-disabled]="!canMove(s, -1)" (click)="move(s, -1)"
                      [attr.aria-label]="'Subir la sección ' + label(s)" title="Subir">
                      <lucide-icon [img]="ArrowUp" [size]="17" [strokeWidth]="2.3"></lucide-icon>
                    </button>
                    <button type="button" class="btn-icon btn-ghost" [id]="'pe-down-' + s.id" [attr.aria-disabled]="!canMove(s, 1)" (click)="move(s, 1)"
                      [attr.aria-label]="'Bajar la sección ' + label(s)" title="Bajar">
                      <lucide-icon [img]="ArrowDown" [size]="17" [strokeWidth]="2.3"></lucide-icon>
                    </button>
                    <button type="button" class="btn-icon btn-ghost danger" (click)="remove(s)"
                      [attr.aria-label]="'Eliminar la sección ' + label(s)" title="Eliminar">
                      <lucide-icon [img]="Trash2" [size]="17" [strokeWidth]="2.3"></lucide-icon>
                    </button>
                  }
                </div>
              </div>
            }
          </li>
        }
      </ol>

      <div class="add">
        <label class="lbl" for="pe-new">Añadir una sección</label>
        <div class="add-row">
          <input id="pe-new" class="input" list="pe-suggestions" placeholder="Ej.: Preguntas frecuentes" maxlength="120" [value]="newTitle()"
            (input)="newTitle.set($any($event.target).value)" (keydown.enter)="$event.preventDefault(); add()" />
          <datalist id="pe-suggestions">@for (t of suggestions(); track t) { <option [value]="t"></option> }</datalist>
          <button type="button" class="btn btn-secondary" [disabled]="!newTitle().trim()" (click)="add()">
            <lucide-icon [img]="Plus" [size]="16" [strokeWidth]="2.5"></lucide-icon> Añadir
          </button>
        </div>
      </div>
    }
  `,
  styles: [`
    :host { display: flex; flex-direction: column; gap: 16px; }
    .head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
    h2 { margin: 0 0 4px; font-size: 17px; }
    .hint { margin: 0; font-size: 13px; line-height: 1.5; color: var(--color-text-subtle); }
    .views { display: inline-flex; padding: 4px; gap: 4px; border-radius: var(--radius-pill); background: var(--color-bg-light); border: 1px solid var(--color-border); }
    .views button { min-height: 36px; padding: 6px 16px; border: none; border-radius: var(--radius-pill); background: none; cursor: pointer;
      font: 600 13px var(--font-base); color: var(--color-text-subtle); }
    .views button[aria-pressed="true"] { background: var(--color-white); color: var(--color-brand-text); box-shadow: var(--shadow-sm); }
    .warn { display: flex; gap: 10px; margin: 0; padding: 12px 16px; border: 1px solid var(--color-warning); border-radius: var(--radius-md);
      font-size: 13px; line-height: 1.5; color: var(--color-warning-text); background: var(--color-white); overflow-wrap: anywhere; }
    .warn lucide-icon { flex-shrink: 0; margin-top: 1px; }
    .tools { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .search { position: relative; flex: 1; max-width: 360px; }
    .search lucide-icon { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); color: var(--color-text-subtle); pointer-events: none; }
    .search .input { padding-left: 42px; }
    .tools .btn { margin-left: auto; flex-shrink: 0; }

    .list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
    .item { border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-white); }
    .item.open { border-color: var(--color-brand); }
    .item h3 { margin: 0; font: inherit; }
    .toggle { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 56px; box-sizing: border-box; padding: 12px 18px; border: none;
      border-radius: var(--radius-md); background: none; text-align: left; cursor: pointer; font-family: var(--font-base); color: var(--color-text-main); }
    .toggle:hover { background: var(--color-bg-light); }
    .t-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
    .t-title { font-size: 14.5px; font-weight: 700; overflow-wrap: anywhere; }
    .t-sum { font-size: 13px; color: var(--color-text-subtle); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .chev { flex-shrink: 0; color: var(--color-text-subtle); transition: transform var(--transition-fast); }
    .open .chev { transform: rotate(180deg); }
    .body { display: flex; flex-direction: column; gap: 8px; padding: 4px 18px 18px; }
    .lbl { font-size: 13px; font-weight: 600; color: var(--color-text-main); }
    .body .input { margin-bottom: 6px; }
    .grow { field-sizing: content; min-height: 110px; max-height: 70vh; line-height: 1.6; resize: vertical; }
    .files { display: flex; gap: 8px; margin: 0; font-size: 13px; line-height: 1.5; color: var(--color-text-subtle); }
    .files lucide-icon { flex-shrink: 0; margin-top: 2px; }
    .actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 4px; }
    .insert { width: auto; max-width: 100%; padding-top: 8px; padding-bottom: 8px; font-size: 13px; }
    .spacer { flex: 1; }
    .btn-icon { display: inline-flex; align-items: center; justify-content: center; min-width: 40px; min-height: 40px; cursor: pointer; }
    .btn-icon[aria-disabled="true"] { opacity: .4; cursor: not-allowed; }
    .danger { color: var(--color-error-text); }
    .add { display: flex; flex-direction: column; gap: 8px; padding-top: 16px; border-top: 1px solid var(--color-border); }
    .add-row { display: flex; gap: 10px; }
    .add-row .input { flex: 1; min-width: 0; }
    .add-row .btn { flex-shrink: 0; }
    button:focus-visible { outline: 3px solid var(--color-brand); outline-offset: 2px; }
    @media (max-width: 768px) {
      .views { width: 100%; box-sizing: border-box; }
      .views button { flex: 1; min-height: 44px; }
      .search { max-width: none; }
      .btn-icon { min-width: 44px; min-height: 44px; }
    }
    @media (prefers-reduced-motion: reduce) { .chev { transition: none; } }
  `],
})
export class PromptEditorComponent {
  private confirmSvc = inject(ConfirmService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  value = model.required<string>();
  /** Archivos del agente, para insertarlos y avisar de los que faltan. */
  files = input<PromptFile[]>([]);
  /** Falso mientras no se sabe qué archivos hay: no se avisa de más. */
  filesReady = input(false);

  readonly ChevronDown = ChevronDown; readonly ArrowUp = ArrowUp; readonly ArrowDown = ArrowDown; readonly Trash2 = Trash2;
  readonly Plus = Plus; readonly Search = Search; readonly Paperclip = Paperclip; readonly ListChecks = ListChecks;
  readonly TriangleAlert = TriangleAlert;
  readonly optionsExample = OPTIONS_EXAMPLE;

  view = signal<'sections' | 'text'>('sections');
  sections = signal<PromptSection[]>([]);
  query = signal('');
  newTitle = signal('');
  announcement = signal('');
  private open = signal<ReadonlySet<number>>(new Set());
  /** Último texto que salió de aquí: lo que llega distinto viene de fuera. */
  private own: string | null = null;

  /**
   * Resultados de la búsqueda, fijados al buscar: si se filtrara al escribir, la
   * sección que se edita desaparecería al cambiar el texto buscado.
   */
  private found = signal<ReadonlySet<number> | null>(null);
  visible = computed(() => {
    const found = this.found();
    return found ? this.sections().filter(s => found.has(s.id)) : this.sections();
  });
  allOpen = computed(() => this.visible().length > 0 && this.visible().every(s => this.open().has(s.id)));
  missing = computed(() => {
    if (!this.filesReady()) return [];
    const known = new Set(this.files().map(f => f.alias));
    return fileAliases(this.value()).filter(a => !known.has(a));
  });
  missingText = computed(() => {
    const m = this.missing();
    return m.length > 4 ? `${m.slice(0, 3).join(', ')} y ${m.length - 3} más` : m.join(', ');
  });
  suggestions = computed(() => {
    const used = new Set(this.sections().map(s => s.title.trim().toLowerCase()));
    return SUGGESTIONS.filter(t => !used.has(t.toLowerCase()));
  });

  constructor() {
    effect(() => {
      const text = this.value();
      if (text === this.own) return;
      untracked(() => this.parse(text));
    });
  }

  private parse(text: string) {
    this.own = text;
    const list = splitPrompt(text);
    this.sections.set(list);
    this.search('');
    // Con una sola sección no hay nada que elegir: se abre ya.
    this.open.set(new Set(list.length === 1 ? [list[0].id] : []));
  }

  search(q: string) {
    this.query.set(q);
    this.found.set(q.trim() ? new Set(this.sections().filter(s => matches(s, q)).map(s => s.id)) : null);
  }

  private commit(list: PromptSection[]) {
    this.sections.set(list);
    this.own = joinPrompt(list);
    this.value.set(this.own);
  }

  setView(view: 'sections' | 'text') {
    if (view === this.view()) return;
    if (view === 'sections') this.parse(this.value());
    this.search('');
    this.view.set(view);
  }

  setText(text: string) {
    this.own = text;
    this.value.set(text);
  }

  label(s: PromptSection) {
    return s.title.trim() || (s.mark ? UNTITLED : this.sections().length > 1 ? 'Introducción' : 'Instrucciones');
  }

  summary(s: PromptSection) {
    const text = s.body.replace(/\{\{SEND_FILE:[^}]*\}\}|\[\[OPCIONES:[^\]]*\]\]/g, '').replace(/^[#>\-•|\s]+|[*`]/gm, '').replace(/\s+/g, ' ').trim();
    return text ? text.slice(0, 240) : 'Vacía';
  }

  names(s: PromptSection): string[] {
    const byAlias = new Map(this.files().map(f => [f.alias, f.name]));
    return fileAliases(s.body).flatMap(a => byAlias.get(a) ?? []);
  }

  /** Alto inicial para los navegadores sin `field-sizing`. */
  rows(text: string, min: number, max: number) {
    const lines = text.split('\n').reduce((n, l) => n + 1 + Math.floor(l.length / 95), 0);
    return Math.min(max, Math.max(min, lines + 1));
  }

  isOpen(id: number) { return this.open().has(id); }

  toggle(id: number) {
    this.open.update(set => {
      const next = new Set(set);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  toggleAll() {
    this.open.set(this.allOpen() ? new Set() : new Set(this.visible().map(s => s.id)));
  }

  patch(id: number, change: Partial<Pick<PromptSection, 'title' | 'body'>>) {
    this.commit(this.sections().map(s => (s.id === id ? { ...s, ...change } : s)));
  }

  canMove(s: PromptSection, by: 1 | -1) {
    const to = this.sections().findIndex(x => x.id === s.id) + by;
    // El texto sin título solo puede ir al principio.
    return to >= 0 && to < this.sections().length && !!this.sections()[to].mark;
  }

  move(s: PromptSection, by: 1 | -1) {
    if (!this.canMove(s, by)) return;
    const list = [...this.sections()];
    const at = list.findIndex(x => x.id === s.id);
    [list[at], list[at + by]] = [list[at + by], list[at]];
    this.commit(list);
    this.announcement.set(`${this.label(s)}: ahora es la sección ${at + by + 1} de ${list.length}`);
    // Al reordenar, el navegador puede soltar el foco del botón.
    this.focus(`pe-${by < 0 ? 'up' : 'down'}-${s.id}`);
  }

  add() {
    const title = this.newTitle().trim();
    if (!title) return;
    const s = newSection(this.sections(), title);
    this.search('');
    // El texto vacío de un agente sin instrucciones no se queda como sección.
    this.commit([...this.sections().filter(x => x.mark || x.body), s]);
    this.open.update(set => new Set([...set, s.id]));
    this.newTitle.set('');
    this.focus(`pe-body-${s.id}`);
  }

  async remove(s: PromptSection) {
    const ok = await this.confirmSvc.confirm({
      title: 'Eliminar sección',
      message: `Se quitará «${this.label(s)}» de las instrucciones. El cambio se aplica al guardar el agente.`,
      confirmText: 'Eliminar',
      danger: true,
    });
    if (!ok) return;
    const at = this.visible().findIndex(x => x.id === s.id);
    this.commit(this.sections().filter(x => x.id !== s.id));
    this.announcement.set(`Sección ${this.label(s)} eliminada`);
    const left = this.visible();
    const next = left[Math.min(at, left.length - 1)];
    this.focus(next ? `pe-toggle-${next.id}` : 'pe-new');
  }

  insertFile(id: number, select: HTMLSelectElement) {
    if (select.value) this.insert(id, `{{SEND_FILE:${select.value}}}`);
    select.value = '';
  }

  /** Inserta donde está el cursor de la sección y lo deja detrás. */
  insert(id: number, token: string) {
    const s = this.sections().find(x => x.id === id);
    const ta = this.host.nativeElement.querySelector<HTMLTextAreaElement>(`#pe-body-${id}`);
    if (!s || !ta) return;
    const from = ta.selectionStart ?? s.body.length;
    const to = ta.selectionEnd ?? from;
    this.patch(id, { body: s.body.slice(0, from) + token + s.body.slice(to) });
    setTimeout(() => {
      ta.focus();
      ta.setSelectionRange(from + token.length, from + token.length);
    });
  }

  private focus(id: string) {
    setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>(`#${id}`)?.focus());
  }
}
